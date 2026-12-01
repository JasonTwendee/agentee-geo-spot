import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import type {
  AIResponseRecord,
  AuditQuestion,
  ReportBlueprint,
  ResponseAnalysis,
} from '../src/types/audit';

const DATA_DIR = path.resolve(process.cwd(), 'data');
const CACHE_FILE = path.join(DATA_DIR, 'ai-cache.json');
const CACHE_TTL_MS = 24 * 60 * 60 * 1000; // 24 hours
// Question sets are keyed by crawl + DataForSEO snapshot; DataForSEO itself is
// cached 7 days, so a 7-day TTL skips redundant LLM generation for unchanged sites.
export const QUESTIONS_CACHE_TTL_MS = 7 * 24 * 60 * 60 * 1000;
// Raised from 500: a single High 3-AI audit holds ~210 responses +
// ~210 classifications; the old cap evicted paid results mid-week.
const MAX_ENTRIES = 2000;

interface CachePayload {
  responses: Record<string, { expiresAt: number; value: AIResponseRecord; orgId?: string }>;
  classifications: Record<string, { expiresAt: number; value: ResponseAnalysis }>;
  blueprints: Record<string, { expiresAt: number; value: ReportBlueprint }>;
  questions: Record<string, { expiresAt: number; value: AuditQuestion[] }>;
}

class AICacheStore {
  private data: CachePayload = { responses: {}, classifications: {}, blueprints: {}, questions: {} };
  private loaded = false;

  private ensureLoaded() {
    if (this.loaded) return;
    this.loaded = true;
    try {
      if (fs.existsSync(CACHE_FILE)) {
        const raw = fs.readFileSync(CACHE_FILE, 'utf-8');
        const parsed = JSON.parse(raw) as Partial<CachePayload>;
        this.data = {
          responses: parsed.responses ?? {},
          classifications: parsed.classifications ?? {},
          blueprints: parsed.blueprints ?? {},
          // Tolerates cache files written before the questions bucket existed.
          questions: parsed.questions ?? {},
        };
      }
    } catch {
      this.data = { responses: {}, classifications: {}, blueprints: {}, questions: {} };
    }
  }

  private persist() {
    try {
      if (!fs.existsSync(DATA_DIR)) {
        fs.mkdirSync(DATA_DIR, { recursive: true });
      }
      this.prune(this.data.responses);
      this.prune(this.data.classifications);
      this.prune(this.data.blueprints);
      this.prune(this.data.questions);
      fs.writeFileSync(CACHE_FILE, JSON.stringify(this.data), 'utf-8');
    } catch {
      // ignore disk errors
    }
  }

  private prune<T>(bucket: Record<string, { expiresAt: number; value: T }>) {
    const now = Date.now();
    const keys = Object.keys(bucket);
    for (const k of keys) {
      if (!bucket[k] || bucket[k].expiresAt <= now) {
        delete bucket[k];
      }
    }
    const remaining = Object.entries(bucket);
    if (remaining.length > MAX_ENTRIES) {
      remaining.sort((a, b) => a[1].expiresAt - b[1].expiresAt);
      const excess = remaining.length - MAX_ENTRIES;
      for (let i = 0; i < excess; i++) {
        delete bucket[remaining[i][0]];
      }
    }
  }

  hashKey(parts: unknown): string {
    return crypto.createHash('sha256').update(JSON.stringify(parts)).digest('hex');
  }

  getResponse(key: string): AIResponseRecord | null {
    this.ensureLoaded();
    const entry = this.data.responses[key];
    if (!entry || entry.expiresAt <= Date.now()) {
      delete this.data.responses[key];
      return null;
    }
    return entry.value;
  }

  listResponses(orgId?: string): AIResponseRecord[] {
    this.ensureLoaded();
    const now = Date.now();
    const fallbackOrg = process.env.DEFAULT_ORG_ID?.trim() || 'twendee';
    return Object.values(this.data.responses)
      .filter((entry) => entry && entry.expiresAt > now)
      .filter((entry) => !orgId || (entry.orgId ?? fallbackOrg) === orgId)
      .map((entry) => entry.value)
      .filter((value): value is AIResponseRecord => Boolean(value && value.status === 'success'));
  }

  setResponse(key: string, value: AIResponseRecord, orgId?: string) {
    this.ensureLoaded();
    if (value.status !== 'success' || !value.raw_response) return;
    this.data.responses[key] = {
      expiresAt: Date.now() + CACHE_TTL_MS,
      value,
      orgId,
    };
    this.persist();
  }

  getClassification(key: string): ResponseAnalysis | null {
    this.ensureLoaded();
    const entry = this.data.classifications[key];
    if (!entry || entry.expiresAt <= Date.now()) {
      delete this.data.classifications[key];
      return null;
    }
    return entry.value;
  }

  setClassification(key: string, value: ResponseAnalysis) {
    this.ensureLoaded();
    this.data.classifications[key] = {
      expiresAt: Date.now() + CACHE_TTL_MS,
      value,
    };
    this.persist();
  }

  getBlueprint(key: string): ReportBlueprint | null {
    this.ensureLoaded();
    const entry = this.data.blueprints[key];
    if (!entry || entry.expiresAt <= Date.now()) {
      delete this.data.blueprints[key];
      return null;
    }
    return entry.value;
  }

  setBlueprint(key: string, value: ReportBlueprint) {
    this.ensureLoaded();
    this.data.blueprints[key] = {
      expiresAt: Date.now() + CACHE_TTL_MS,
      value,
    };
    this.persist();
  }

  getQuestions(key: string): AuditQuestion[] | null {
    this.ensureLoaded();
    const entry = this.data.questions[key];
    if (!entry || entry.expiresAt <= Date.now()) {
      delete this.data.questions[key];
      return null;
    }
    return entry.value;
  }

  setQuestions(key: string, value: AuditQuestion[], ttlMs = QUESTIONS_CACHE_TTL_MS) {
    this.ensureLoaded();
    if (value.length === 0) return;
    this.data.questions[key] = {
      expiresAt: Date.now() + ttlMs,
      value,
    };
    this.persist();
  }
}

export const aiCache = new AICacheStore();
