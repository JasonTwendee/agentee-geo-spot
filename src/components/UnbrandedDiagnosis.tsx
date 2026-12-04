import { AlertTriangle, TrendingDown, Users } from 'lucide-react';
import { plainTechReason } from '../lib/techCopy';
import { calculateAnswerScore, CATEGORY_LABELS } from '../lib/scoring';
import { canonicalCompetitor, isLikelyCompetitor } from '../lib/competitors';
import type { AuditRun, QuestionCategory } from '../types/audit';

interface UnbrandedDiagnosisProps {
  audit: AuditRun;
  report?: boolean;
}

function mean(values: number[]): number {
  if (values.length === 0) return 0;
  return Math.round((values.reduce((total, value) => total + value, 0) / values.length) * 10) / 10;
}

export function UnbrandedDiagnosis({ audit, report = false }: UnbrandedDiagnosisProps) {
  const scores = audit.scores;
  if (!scores) return null;

  const questionMap = new Map(audit.questions.map((question) => [question.id, question]));
  const baseRepeat = Math.max(1, audit.config.repeat_count || 1);
  const unbrandedQuestions = audit.questions.filter(
    (question) => question.approved && !question.has_brand_name
  );
  const unbrandedQuestionCount =
    scores.sample_ledger?.unbranded_question_count ?? unbrandedQuestions.length;
  const unbrandedResponses = audit.responses.filter((response) => {
    if (response.status !== 'success' || !response.analysis) return false;
    if (response.run_index > baseRepeat) return false;
    const question = questionMap.get(response.question_id);
    return Boolean(question && !question.has_brand_name);
  });

  const mentioned = unbrandedResponses.filter(
    (response) => response.analysis?.brand_mentioned
  );
  const recommended = unbrandedResponses.filter(
    (response) =>
      (response.analysis?.recommendation_strength ?? 0) >= 2 ||
      response.analysis?.visibility_level === 'recommended'
  );
  const top3 = unbrandedResponses.filter((response) => response.analysis?.is_top3);
  const lost = unbrandedResponses.filter((response) => {
    const analysis = response.analysis;
    if (!analysis) return false;
    return analysis.visibility_level !== 'recommended' && !analysis.is_top3;
  });

  const total = scores.unbranded_count || unbrandedResponses.length;
  const mentionRate =
    scores.unbranded_mentioned_rate ?? (total > 0 ? (mentioned.length / total) * 100 : 0);
  const recommendedRate =
    scores.unbranded_recommended_rate ?? (total > 0 ? (recommended.length / total) * 100 : 0);
  const top3Rate =
    scores.unbranded_top3_rate ?? (total > 0 ? (top3.length / total) * 100 : 0);

  // Category scores are computed from unbranded answers only, so the card
  // explains the exact segment instead of mixing branded answers.
  const categoryMap = new Map<QuestionCategory, number[]>();
  for (const response of unbrandedResponses) {
    const question = questionMap.get(response.question_id);
    const analysis = response.analysis;
    if (!question || !analysis) continue;
    if (question.category === 'brand' || question.category === 'comparison') continue;
    const values = categoryMap.get(question.category) ?? [];
    values.push(calculateAnswerScore(analysis.visibility_level, question.max_level));
    categoryMap.set(question.category, values);
  }
  const categories = Array.from(categoryMap.entries())
    .map(([key, values]) => ({
      key,
      label: CATEGORY_LABELS[key],
      score: mean(values),
    }))
    .filter((category) => category.score < 75)
    .sort((a, b) => a.score - b.score)
    .slice(0, 3);

  // Competitors are counted only in answers where the brand was not selected
  // (not recommended and not Top 3), with the same canonicalisation rules as
  // the main competitor matrix.
  const competitorMap = new Map<
    string,
    { name: string; mentions: number; recommendations: number }
  >();
  for (const response of lost) {
    const seen = new Set<string>();
    for (const provider of response.analysis?.providers_listed ?? []) {
      if (
        !isLikelyCompetitor(
          provider.name,
          audit.config.brand_name,
          [...audit.config.brand_aliases, ...(audit.config.owned_products ?? [])],
          audit.config.competitors
        )
      ) {
        continue;
      }
      const canonical = canonicalCompetitor(provider.name, audit.config.competitors);
      if (!canonical.key || seen.has(canonical.key)) continue;
      seen.add(canonical.key);
      const entry = competitorMap.get(canonical.key) ?? {
        name: canonical.displayName,
        mentions: 0,
        recommendations: 0,
      };
      entry.mentions += 1;
      if (provider.recommended) entry.recommendations += 1;
      competitorMap.set(canonical.key, entry);
    }
  }
  const competitors = Array.from(competitorMap.values())
    .sort(
      (a, b) =>
        b.mentions - a.mentions || b.recommendations - a.recommendations
    )
    .slice(0, 3);
  const topCompetitor = competitors[0]?.name;
  const brand = audit.config.brand_name;

  const reasons = (audit.technical?.checks ?? [])
    .filter(
      (check) =>
        check.result !== 'pass' &&
        check.dimension !== 'D1' &&
        check.dimension !== 'D6'
    )
    .sort((a, b) => b.max_score - b.score - (a.max_score - a.score))
    .slice(0, 3);

  const negativeSignals = (scores.negative_attributes ?? [])
    .map((attribute) => attribute.text_vi ?? attribute.text)
    .filter((text) =>
      /(menu|price|giá|review|service|dịch vụ|website|directory|thông tin|inconsistent|official|bridal|booking)/i.test(
        text
      )
    )
    .slice(0, 3);
  const gapSummary =
    [...reasons.map((reason) => plainTechReason(reason)), ...negativeSignals].slice(0, 4).join('; ') ||
    'thông tin dịch vụ, giá, đánh giá và khu vực phục vụ';

  const highMention = mentionRate >= 70;
  const mediumMention = mentionRate >= 35;
  const heading = highMention
    ? 'AI biết bạn, nhưng chưa chọn bạn'
    : mediumMention
    ? 'Thương hiệu được nhắc tới ở mức trung bình'
    : 'AI chưa biết đến thương hiệu';

  const explanation = highMention
    ? `Trong nhóm người dùng chưa biết thương hiệu, AI nhắc tới ${brand} trong ${mentioned.length}/${total} câu trả lời (${mentionRate.toFixed(0)}%), nhưng chỉ ${recommended.length} câu chủ động gợi ý (${recommendedRate.toFixed(0)}%) và ${top3.length} câu nằm trong Top 3 (${top3Rate.toFixed(0)}%).`
    : `Trong nhóm người dùng chưa biết thương hiệu, AI nhắc tới ${brand} trong ${mentioned.length}/${total} câu trả lời (${mentionRate.toFixed(0)}%).`;

  const conclusion = highMention
    ? `Điểm ${scores.unbranded_score?.toFixed(1) ?? '—'}/100 thấp hơn mức độ được nhắc tới vì AI chưa có đủ bằng chứng để chọn ${brand}. Vấn đề chính không phải là thiếu hiện diện, mà là thiếu lý do để AI ưu tiên bạn thay vì ${
        topCompetitor || 'đối thủ'
      }. Thiếu sót chính: ${gapSummary}.`
    : `Khi người dùng chưa biết đến thương hiệu, AI không có đủ thông tin về ${brand} (${gapSummary}) nên chọn ${
        topCompetitor || 'đối thủ'
      } thay vì ${brand}.`;

  return (
    <section
      className={
        report
          ? 'rounded border border-[#f2b8b5] bg-[#fff8f7] p-3.5'
          : 'rounded-feature border border-[#f2b8b5] bg-[#fff8f7] p-5'
      }
      aria-label="Vì sao điểm khi người dùng chưa biết đến thương hiệu còn thấp"
      data-pdf-keep
    >
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="flex items-start gap-2.5">
          <span className="mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-[#f04438] text-white">
            <AlertTriangle className="h-3.5 w-3.5" />
          </span>
          <div>
            <div className="text-[9px] font-bold uppercase tracking-[0.1em] text-[#b42318]">
              Vì sao điểm khi người dùng chưa biết đến thương hiệu còn thấp
            </div>
            <h3 className={`${report ? 'text-[13px]' : 'text-[15px]'} mt-0.5 font-semibold text-[#7a1a12]`}>
              {heading}
            </h3>
          </div>
        </div>
        <div className="text-right">
          <div className="font-mono text-xl font-bold text-[#b42318]">
            {scores.unbranded_score !== null && scores.unbranded_score !== undefined
              ? scores.unbranded_score.toFixed(1)
              : '—'}
            <span className="text-[11px] font-medium text-[#b42318]/60">/100</span>
          </div>
          <div className="text-[9px] text-[#9f1d14]/70">
            {unbrandedQuestionCount} câu hỏi · {total} câu trả lời
          </div>
        </div>
      </div>

      <p className={`${report ? 'mt-2 text-[10px]' : 'mt-3 text-[12px]'} leading-relaxed text-[#7a1a12]`}>
        {explanation}
        {lost.length > 0 && topCompetitor ? (
          <>
            {' '}
            Trong {lost.length} câu AI không chọn bạn, <strong>{topCompetitor}</strong> xuất hiện nhiều nhất.
          </>
        ) : lost.length === 0 ? (
          <> AI đang chọn bạn trong toàn bộ câu hỏi thuộc nhóm này.</>
        ) : null}
      </p>

      <div className={`mt-3 grid gap-3 ${report ? 'grid-cols-1' : 'sm:grid-cols-2'}`}>
        <div>
          <div className="flex items-center gap-1 text-[9px] font-bold uppercase tracking-[0.08em] text-[#9f1d14]/75">
            <TrendingDown className="h-3 w-3" /> Nhóm điểm dưới 75 (chưa biết thương hiệu)
          </div>
          <div className="mt-1.5 space-y-1">
            {categories.length > 0 ? (
              categories.map((category) => (
                <div key={category.key} className="flex items-center justify-between gap-2 text-[11px]">
                  <span className="text-[#7a1a12]">{category.label}</span>
                  <span className="font-mono font-bold text-[#b42318]">
                    {category.score.toFixed(1)}/100
                  </span>
                </div>
              ))
            ) : (
              <div className="text-[11px] text-[#9f1d14]/70">Không có nhóm nào dưới 75.</div>
            )}
          </div>
        </div>

        <div>
          <div className="flex items-center gap-1 text-[9px] font-bold uppercase tracking-[0.08em] text-[#9f1d14]/75">
            <Users className="h-3 w-3" /> Đối thủ khi chưa biết thương hiệu
          </div>
          <div className="mt-1.5 space-y-1">
            {competitors.length > 0 ? (
              competitors.map((competitor) => (
                <div key={competitor.name} className="flex items-center justify-between gap-2 text-[11px]">
                  <span className="truncate text-[#7a1a12]">{competitor.name}</span>
                  <span className="shrink-0 font-mono text-[10px] text-[#9f1d14]/75">
                    {competitor.mentions} câu
                    {competitor.recommendations > 0
                      ? ` · ${competitor.recommendations} gợi ý`
                      : ''}
                  </span>
                </div>
              ))
            ) : (
              <div className="text-[11px] text-[#9f1d14]/70">
                Không có đối thủ nào xuất hiện khi bạn không được chọn.
              </div>
            )}
          </div>
        </div>
      </div>

      {reasons.length > 0 && (
        <div className="mt-3 border-t border-[#f2b8b5] pt-2.5">
          <div className="text-[9px] font-bold uppercase tracking-[0.08em] text-[#9f1d14]/75">
            Thiếu gì trên website
          </div>
          <ul className="mt-1 space-y-1">
            {reasons.map((reason) => (
              <li key={reason.id} className="flex gap-1.5 text-[10px] leading-relaxed text-[#7a1a12]">
                <span className="font-mono font-bold text-[#b42318]">•</span>
                <span>{plainTechReason(reason)}</span>
              </li>
            ))}
          </ul>
        </div>
      )}

      {negativeSignals.length > 0 && (
        <div className="mt-2 text-[10px] leading-relaxed text-[#9f1d14]/80">
          <span className="font-semibold">AI còn ghi nhận:</span>{' '}
          {negativeSignals.join(' · ')}
        </div>
      )}

      <p className={`${report ? 'mt-2 text-[9px]' : 'mt-3 text-[11px]'} leading-relaxed text-[#9f1d14]/85`}>
        {conclusion}
      </p>
    </section>
  );
}
