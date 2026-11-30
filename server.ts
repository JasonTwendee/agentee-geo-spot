import 'dotenv/config';
import express from 'express';
import fs from 'node:fs';
import path from 'node:path';
import {
  generateReportBlueprintWithLLM,
  synthesizeActionPlanWithLLM,
  translateQuestionsToVietnamese,
} from './server/aiClients.ts';
import { buildDeterministicFallbackBlueprint } from './server/aiHelpers.ts';
import {
  auditStore,
  executeCollectAnalyzeAndReportPipeline,
  executeCrawlAndQuestionsPipeline,
  executeReanalyzeOnly,
  executeRegenerateQuestions,
  getServerCapabilities,
  recrawlTechnicalAndResynthesize,
  resumeStaleAudits,
  saveHumanQALabel,
  translateAuditContent,
} from './server/store.ts';
import { validatePublicUrl } from './server/urlSecurity.ts';
import {
  getAuditLevelConfig,
  inferAuditLevel,
  normalizeAuditLevel,
  normalizePlatformsForLevel,
} from './src/lib/auditLevels.ts';
import { deriveBrandFromUrl } from './src/lib/siteIdentity.ts';
import type {
  AIPlatform,
  AuditQuestion,
  AuditRunConfig,
  HumanReviewLabel,
  ReportBlueprint,
  VisibilityLevel,
} from './src/types/audit';

const PORT = Number(process.env.PORT) || 3000;

async function startServer() {
  const app = express();
  app.use(express.json({ limit: '2mb' }));

  app.get('/api/health', (_req, res) => {
    res.json({ ok: true, capabilities: getServerCapabilities() });
  });

  app.get('/api/audits', (_req, res) => {
    const runs = auditStore.list().map((r) => ({
      id: r.id,
      is_sample: r.is_sample,
      config: r.config,
      status: r.status,
      progress_message: r.progress_message,
      error_message: r.error_message,
      created_at: r.created_at,
      updated_at: r.updated_at,
      technical_score: r.technical?.total_score ?? null,
      geo_total: r.scores?.geo_total ?? null,
      visibility_score: r.scores?.visibility_score ?? null,
      branded_score: r.scores?.branded_score ?? null,
      unbranded_score: r.scores?.unbranded_score ?? null,
      last_measured_at: (() => {
        const successful = r.responses.filter((response) => response.status === 'success');
        if (successful.length === 0) return r.technical?.crawled_at ?? r.updated_at;
        return successful.reduce(
          (latest, response) =>
            new Date(response.timestamp).getTime() > new Date(latest).getTime() ? response.timestamp : latest,
          successful[0].timestamp
        );
      })(),
      questions_count: r.questions.length,
      responses_count: r.responses.length,
    }));
    res.json({ audits: runs });
  });

  app.get('/api/audits/:id', (req, res) => {
    const run = auditStore.get(req.params.id);
    if (!run) {
      res.status(404).json({ error: 'Không tìm thấy phiên kiểm toán.' });
      return;
    }
    res.json({ audit: run });
  });

  app.post('/api/report-blueprint', async (req, res) => {
    try {
      const body = req.body as Partial<AuditRunConfig>;
      const rawUrl = String(body.website_url ?? '').trim();
      const market = String(body.market ?? 'Việt Nam – Tiếng Việt').trim();
      if (!rawUrl) {
        res.status(400).json({ error: 'Vui lòng nhập Website URL trước.' });
        return;
      }
      const normalizedUrl = /^https?:\/\//i.test(rawUrl) ? rawUrl : `https://${rawUrl}`;
      const brandName =
        String(body.brand_name ?? '').trim() || deriveBrandFromUrl(normalizedUrl);
      const allowedPlatforms = new Set<AIPlatform>(['gemini', 'chatgpt', 'claude', 'deepseek']);
      const platforms = Array.isArray(body.platforms)
        ? body.platforms.filter((p): p is AIPlatform => allowedPlatforms.has(p))
        : (['gemini', 'chatgpt', 'claude', 'deepseek'] as AIPlatform[]);
      const blueprint = await generateReportBlueprintWithLLM({
        brandName,
        websiteUrl: normalizedUrl,
        industry: String(body.industry ?? '').trim(),
        market,
        competitors: Array.isArray(body.competitors)
          ? body.competitors.map((s) => String(s).trim()).filter(Boolean)
          : [],
        platforms: platforms.length > 0 ? platforms : ['gemini'],
      });
      res.json({ blueprint });
    } catch (err) {
      res.status(400).json({
        error: err instanceof Error ? err.message : 'Không thể gợi ý khung báo cáo.',
      });
    }
  });

  app.post('/api/audits', async (req, res) => {
    try {
      const body = req.body as Partial<AuditRunConfig> & { blueprint?: ReportBlueprint };
      const rawUrl = String(body.website_url ?? '').trim();

      if (!rawUrl) {
        res.status(400).json({ error: 'Vui lòng nhập URL website cần audit.' });
        return;
      }

      const validatedUrl = await validatePublicUrl(rawUrl);
      const brandName =
        String(body.brand_name ?? '').trim() || deriveBrandFromUrl(validatedUrl.toString());
      const market = String(body.market ?? '').trim() || 'Auto-detect';
      const auditLevel = normalizeAuditLevel(body.audit_level);
      const levelConfig = getAuditLevelConfig(auditLevel);

      const allowedPlatforms = new Set<AIPlatform>(['gemini', 'chatgpt', 'claude', 'deepseek']);
      const requestedPlatforms = Array.isArray(body.platforms)
        ? body.platforms.filter((p): p is AIPlatform => allowedPlatforms.has(p))
        : [];
      const capabilities = getServerCapabilities();
      const normalizedPlatforms = normalizePlatformsForLevel(
        requestedPlatforms,
        auditLevel,
        capabilities
      );
      const platforms =
        normalizedPlatforms.length > 0 ? normalizedPlatforms : (['claude'] as AIPlatform[]);

      const config: AuditRunConfig = {
        website_url: validatedUrl.origin + (validatedUrl.pathname === '/' ? '' : validatedUrl.pathname),
        brand_name: brandName,
        brand_aliases: Array.isArray(body.brand_aliases)
          ? body.brand_aliases.map((s) => String(s).trim()).filter(Boolean)
          : [],
        competitors: Array.isArray(body.competitors)
          ? body.competitors.map((s) => String(s).trim()).filter(Boolean)
          : [],
        market,
        industry: String(body.industry ?? '').trim(),
        question_count: levelConfig.question_count,
        repeat_count: levelConfig.repeat_count,
        platforms,
        max_crawl_pages: levelConfig.max_crawl_pages,
        selected_sections: Array.isArray(body.selected_sections)
          ? body.selected_sections.map((s) => String(s))
          : undefined,
        audit_level: auditLevel,
        retry_question_count: levelConfig.retry_question_count,
        retry_runs: levelConfig.retry_runs,
      };

      const autoBlueprint =
        body.blueprint ??
        buildDeterministicFallbackBlueprint({
          brandName: config.brand_name,
          websiteUrl: config.website_url,
          industry: config.industry,
          market: config.market,
          competitors: config.competitors,
          platforms: config.platforms,
        });

      const created = auditStore.create(config, autoBlueprint);
      // Kick off crawl + question generation in background
      void executeCrawlAndQuestionsPipeline(created.id);

      res.status(201).json({ audit: created });
    } catch (err) {
      res.status(400).json({
        error: err instanceof Error ? err.message : 'Dữ liệu đầu vào không hợp lệ.',
      });
    }
  });

  app.post('/api/audits/:id/crawl', (req, res) => {
    const run = auditStore.get(req.params.id);
    if (!run) {
      res.status(404).json({ error: 'Không tìm thấy phiên kiểm toán.' });
      return;
    }
    void executeCrawlAndQuestionsPipeline(run.id);
    res.status(202).json({ ok: true, audit: auditStore.get(run.id) });
  });

  app.post('/api/audits/:id/technical/recrawl', async (req, res) => {
    try {
      const audit = await recrawlTechnicalAndResynthesize(req.params.id);
      res.json({ audit });
    } catch (err) {
      res.status(500).json({
        error: err instanceof Error ? err.message : 'Không thể cập nhật kỹ thuật.',
      });
    }
  });

  app.post('/api/audits/:id/translate-content', async (req, res) => {
    try {
      const audit = await translateAuditContent(req.params.id);
      res.json({ audit });
    } catch (err) {
      res.status(500).json({
        error: err instanceof Error ? err.message : 'Không thể Việt hóa nội dung.',
      });
    }
  });

  app.post('/api/audits/:id/questions/generate', async (req, res) => {
    try {
      const questions = await executeRegenerateQuestions(req.params.id);
      res.json({ questions, audit: auditStore.get(req.params.id) });
    } catch (err) {
      res.status(400).json({
        error: err instanceof Error ? err.message : 'Không thể sinh lại bộ câu hỏi.',
      });
    }
  });

  app.put('/api/audits/:id/questions', (req, res) => {
    const run = auditStore.get(req.params.id);
    if (!run) {
      res.status(404).json({ error: 'Không tìm thấy phiên kiểm toán.' });
      return;
    }
    const incoming = (req.body as { questions?: AuditQuestion[] }).questions;
    if (!Array.isArray(incoming)) {
      res.status(400).json({ error: 'Danh sách câu hỏi không hợp lệ.' });
      return;
    }

    const sanitized: AuditQuestion[] = incoming
      .filter((q) => q && typeof q.text === 'string' && q.text.trim().length > 0)
      .map((q, idx) => ({
        id: q.id || `q-${Date.now()}-${idx + 1}`,
        text: q.text.trim(),
        text_vi:
          typeof q.text_vi === 'string' && q.text_vi.trim() ? q.text_vi.trim() : undefined,
        category: q.category || 'category',
        has_brand_name: q.category === 'brand' || q.category === 'comparison',
        max_level: q.max_level || 'recommended',
        approved: Boolean(q.approved),
      }));

    const resolvedLevel = inferAuditLevel(run.config);
    const maxQuestions = getAuditLevelConfig(resolvedLevel).question_count;
    if (sanitized.length > maxQuestions) {
      res.status(400).json({
        error: `Mode ${getAuditLevelConfig(resolvedLevel).label} chỉ cho phép tối đa ${maxQuestions} câu hỏi.`,
      });
      return;
    }

    const updated = auditStore.update(run.id, (r) => {
      r.questions = sanitized;
    });
    res.json({ audit: updated });
  });

  app.post('/api/audits/:id/questions/translate', async (req, res) => {
    const run = auditStore.get(req.params.id);
    if (!run) {
      res.status(404).json({ error: 'Không tìm thấy phiên kiểm toán.' });
      return;
    }
    if (run.questions.length === 0) {
      res.status(400).json({ error: 'Chưa có câu hỏi để dịch.' });
      return;
    }

    try {
      const translations = await translateQuestionsToVietnamese(
        run.questions.map((question) => ({ id: question.id, text: question.text }))
      );
      const updated = auditStore.update(run.id, (r) => {
        r.questions = r.questions.map((question) => ({
          ...question,
          text_vi: translations[question.id] ?? question.text_vi,
        }));
      });
      res.json({ audit: updated });
    } catch (err) {
      res.status(502).json({
        error: err instanceof Error ? err.message : 'Không thể dịch câu hỏi.',
      });
    }
  });

  app.post('/api/audits/:id/run', (req, res) => {
    const run = auditStore.get(req.params.id);
    if (!run) {
      res.status(404).json({ error: 'Không tìm thấy phiên kiểm toán.' });
      return;
    }
    const approvedCount = run.questions.filter((q) => q.approved).length;
    if (approvedCount === 0) {
      res.status(400).json({ error: 'Vui lòng duyệt ít nhất 1 câu hỏi trước khi chạy.' });
      return;
    }
    void executeCollectAnalyzeAndReportPipeline(run.id, { fresh: Boolean(req.body?.fresh) });
    res.status(202).json({ ok: true, audit: auditStore.get(run.id) });
  });

  app.post('/api/audits/:id/reanalyze', async (req, res) => {
    try {
      const updated = await executeReanalyzeOnly(req.params.id);
      if (!updated) {
        res.status(404).json({ error: 'Không tìm thấy phiên kiểm toán.' });
        return;
      }
      res.json({ audit: updated });
    } catch (err) {
      res.status(500).json({
        error: err instanceof Error ? err.message : 'Lỗi phân tích lại dữ liệu.',
      });
    }
  });

  app.post('/api/audits/:id/qa', (req, res) => {
    const { responseId, brand_mentioned, visibility_level, is_top3, notes } = req.body as {
      responseId?: string;
      brand_mentioned?: boolean;
      visibility_level?: VisibilityLevel;
      is_top3?: boolean;
      notes?: string;
    };

    if (!responseId || !visibility_level) {
      res.status(400).json({ error: 'Thiếu responseId hoặc visibility_level.' });
      return;
    }

    const humanLabel: HumanReviewLabel = {
      brand_mentioned: Boolean(brand_mentioned),
      visibility_level,
      is_top3: Boolean(is_top3),
      reviewed_at: new Date().toISOString(),
      notes: notes ? String(notes).trim() : undefined,
    };

    const updated = saveHumanQALabel({
      auditId: req.params.id,
      responseId,
      humanLabel,
    });
    if (!updated) {
      res.status(404).json({ error: 'Không tìm thấy câu trả lời cần rà soát.' });
      return;
    }
    res.json({ audit: updated });
  });

  app.post('/api/audits/:id/synthesize', async (req, res) => {
    const run = auditStore.get(req.params.id);
    if (!run || !run.scores) {
      res.status(400).json({ error: 'Chưa có số liệu điểm để tổng hợp Action Plan.' });
      return;
    }
    try {
      const failedChecks = (run.technical?.checks ?? []).filter(
        (c) => c.result === 'fail' || c.result === 'partial'
      );
      const synthesis = await synthesizeActionPlanWithLLM({
        config: run.config,
        scores: run.scores,
        failedTechChecks: failedChecks,
        businessType: run.config.business_type || run.technical?.business_type,
        localBusiness: run.technical?.local_business,
      });
      const updated = auditStore.update(run.id, (r) => {
        r.synthesis = synthesis;
      });
      res.json({ audit: updated });
    } catch (err) {
      res.status(500).json({
        error: err instanceof Error ? err.message : 'Lỗi tổng hợp Action Plan.',
      });
    }
  });

  app.delete('/api/audits/:id', (req, res) => {
    const ok = auditStore.delete(req.params.id);
    if (!ok) {
      res.status(404).json({ error: 'Không tìm thấy phiên kiểm toán.' });
      return;
    }
    res.json({ ok: true });
  });

  // Ensure unknown /api/* routes and /api/* errors always return JSON, never HTML
  app.use('/api', (_req, res) => {
    res.status(404).json({ error: 'API endpoint không tồn tại.' });
  });
  app.use(
    (
      err: unknown,
      req: express.Request,
      res: express.Response,
      next: express.NextFunction
    ) => {
      if (req.path.startsWith('/api')) {
        res.status(500).json({
          error: err instanceof Error ? err.message : 'Lỗi máy chủ nội bộ.',
        });
        return;
      }
      next(err);
    }
  );

  // Vite middleware in dev, static dist in prod
  const isProd = process.env.NODE_ENV === 'production' && fs.existsSync(path.resolve('dist'));
  if (!isProd) {
    // Loaded only in development, so the production image does not need Vite.
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve('dist');
    app.use(
      express.static(distDir, {
        index: false,
        setHeaders: (res, filePath) => {
          if (filePath.includes(`${path.sep}assets${path.sep}`)) {
            res.setHeader('Cache-Control', 'public, max-age=31536000, immutable');
          }
        },
      })
    );
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Agentee GEOSpot server listening on http://0.0.0.0:${PORT}`);
    resumeStaleAudits();
  });
}

startServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
