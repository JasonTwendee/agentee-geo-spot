import type { AuditRun, VisibilityLevel } from '../types/audit';
import type { BrandGroup } from './brands';

export interface IabAuditInput {
  questions: AuditRun['questions'];
  config: AuditRun['config'];
  responses: AuditRun['responses'];
  scores?: AuditRun['scores'];
}

export interface IabPresence {
  mentionRate: number;
  citationRate: number;
  shareOfVoice: number;
  momentum: number | null;
}

export interface IabProminence {
  avgPosition: number | null;
  top3Rate: number;
  top5Rate: number;
  top10Rate: number;
  buckets: Array<{ label: string; count: number }>;
}

export interface IabPortrayal {
  positive: number;
  neutral: number;
  negative: number;
  mixed: number;
  sentimentScore: number;
  negativeRate: number;
  officialSourceRate: number;
  positiveAttributes: Array<{ text: string; text_vi?: string; count: number }>;
  negativeAttributes: Array<{ text: string; text_vi?: string; count: number }>;
  hallucinationRate: null;
  factualInaccuracyRate: null;
}

export interface IabPersuasion {
  recommendationStrength: number;
  recommendedRate: number;
  postCitationCtr: null;
}

export interface IabMetrics {
  presence: IabPresence;
  prominence: IabProminence;
  portrayal: IabPortrayal;
  persuasion: IabPersuasion;
  mentionedResponses: number;
  sampleResponses: number;
}

export interface IabMeasurementGrade {
  level: 'Exploratory' | 'Directional';
  uniqueQueries: number;
  measuredQueries: number;
  repeats: number;
  intents: number;
  platforms: number;
  selectiveRetry?: { questions: number; runs: number };
  reasons: string[];
}

const LEVEL_WEIGHT: Record<VisibilityLevel, number> = {
  recommended: 1,
  evaluated: 0.75,
  positioned: 0.5,
  linked: 0.3,
  mentioned: 0.25,
  source_only: 0.1,
  absent: 0,
};

function percent(part: number, total: number): number {
  if (total <= 0) return 0;
  return Number(((part / total) * 100).toFixed(1));
}

function positionBucket(position: number | null): string {
  if (position === null) return 'Không có vị trí';
  if (position <= 1) return 'Top 1';
  if (position <= 3) return 'Top 2–3';
  if (position <= 5) return 'Top 4–5';
  if (position <= 10) return 'Top 6–10';
  return 'Ngoài Top 10';
}

export function buildIabMetrics(audit: IabAuditInput, brand?: Pick<BrandGroup, 'delta'>): IabMetrics | null {
  const scores = audit.scores;
  if (!scores) return null;

  const baseRepeat = Math.max(1, audit.config.repeat_count || 1);
  const hasRetrySamples = audit.responses.some((response) => response.run_index > baseRepeat);
  const responses = hasRetrySamples
    ? audit.responses.filter((response) => response.run_index <= baseRepeat)
    : audit.responses;
  const successful = responses.filter(
    (response) => response.status === 'success' && response.analysis
  );
  const mentioned = successful.filter((response) => response.analysis?.brand_mentioned);
  const self = scores.competitors.find((competitor) => competitor.is_self);

  const buckets = new Map<string, number>();
  let recommendationWeight = 0;
  let positive = 0;
  let neutral = 0;
  let negative = 0;
  let mixed = 0;
  let officialSourceCount = 0;

  for (const response of mentioned) {
    const analysis = response.analysis;
    if (!analysis) continue;

    const bucket = positionBucket(analysis.brand_position);
    buckets.set(bucket, (buckets.get(bucket) ?? 0) + 1);
    recommendationWeight += LEVEL_WEIGHT[analysis.visibility_level] ?? 0;
    if (analysis.brand_url_cited) officialSourceCount += 1;

    const hasPositive = analysis.brand_attributes.positive.length > 0;
    const hasNegative = analysis.brand_attributes.negative.length > 0;
    if (hasPositive && hasNegative) mixed += 1;
    else if (hasPositive) positive += 1;
    else if (hasNegative) negative += 1;
    else neutral += 1;
  }

  const sentimentScore =
    mentioned.length > 0
      ? Number((50 + (50 * (positive - negative)) / mentioned.length).toFixed(1))
      : 0;

  return {
    presence: {
      mentionRate: scores.mentioned_rate,
      citationRate: scores.cited_rate,
      shareOfVoice: self?.share_of_mentions ?? 0,
      momentum: brand?.delta ?? null,
    },
    prominence: {
      avgPosition: self?.avg_position ?? null,
      top3Rate: scores.top3_rate,
      top5Rate: scores.top5_rate,
      top10Rate: scores.top10_rate,
      buckets: [...buckets.entries()]
        .sort(([a], [b]) => {
          const order = ['Top 1', 'Top 2–3', 'Top 4–5', 'Top 6–10', 'Ngoài Top 10', 'Không có vị trí'];
          return order.indexOf(a) - order.indexOf(b);
        })
        .map(([label, count]) => ({ label, count })),
    },
    portrayal: {
      positive,
      neutral,
      negative,
      mixed,
      sentimentScore,
      negativeRate: percent(negative + mixed, mentioned.length),
      officialSourceRate: percent(officialSourceCount, mentioned.length),
      positiveAttributes: scores.positive_attributes,
      negativeAttributes: scores.negative_attributes,
      hallucinationRate: null,
      factualInaccuracyRate: null,
    },
    persuasion: {
      recommendationStrength:
        mentioned.length > 0
          ? Number(((recommendationWeight / mentioned.length) * 100).toFixed(1))
          : 0,
      recommendedRate: scores.recommended_rate,
      postCitationCtr: null,
    },
    mentionedResponses: mentioned.length,
    sampleResponses: successful.length,
  };
}

export function iabMeasurementGrade(audit: IabAuditInput): IabMeasurementGrade {
  const approved = audit.questions.filter((question) => question.approved);
  const respondedQuestionIds = new Set(audit.responses.map((response) => response.question_id));
  const measuredQueries = approved.filter((question) =>
    respondedQuestionIds.has(question.id)
  ).length;
  const uniqueQueries = approved.length;
  const repeats = audit.config.repeat_count;
  const baseRepeat = Math.max(1, repeats || 1);
  const retryResponses = audit.responses.filter(
    (response) => response.status === 'success' && response.run_index > baseRepeat
  );
  const retryQuestionCount = new Set(retryResponses.map((response) => response.question_id)).size;
  const retryRunCount =
    retryResponses.length > 0
      ? Math.max(...retryResponses.map((response) => response.run_index)) - baseRepeat
      : 0;
  const selectiveRetry =
    retryQuestionCount > 0 && retryRunCount > 0
      ? { questions: retryQuestionCount, runs: retryRunCount }
      : undefined;
  const intents = new Set(approved.map((question) => question.category)).size;
  const platforms = audit.config.platforms.length;
  const level: IabMeasurementGrade['level'] =
    uniqueQueries >= 50 && (repeats >= 2 || Boolean(selectiveRetry)) && intents >= 5
      ? 'Directional'
      : 'Exploratory';

  const reasons: string[] = [];
  if (uniqueQueries < 50) {
    reasons.push(`${uniqueQueries} câu hỏi < 50: IAB xếp mức khám phá, chưa đạt mức định hướng.`);
  }
  if (repeats < 2 && !selectiveRetry) {
    reasons.push('Chưa lặp đủ 2 lần/câu hỏi để đo dao động giữa các lần chạy.');
  }
  if (selectiveRetry) {
    reasons.push(
      `${selectiveRetry.questions} câu trọng yếu được chạy thêm ${selectiveRetry.runs} lần để xác minh dao động.`
    );
  }
  if (intents < 5) {
    reasons.push(`Chỉ phủ ${intents}/5 nhóm nhu cầu (thông tin, so sánh, đề xuất, giao dịch, xử lý vấn đề).`);
  }
  if (platforms < 2) {
    reasons.push('Chỉ có 1 nền tảng AI; IAB gợi ý báo cáo riêng và cân nhắc trọng số nền tảng.');
  }
  reasons.push(
    'Chưa đạt mức đủ tin cậy để ra quyết định: cần đo hàng tuần, đa nền tảng, kiểm chứng ngoài và theo dõi thay đổi của mô hình.'
  );

  return {
    level,
    uniqueQueries,
    measuredQueries,
    repeats,
    intents,
    platforms,
    selectiveRetry,
    reasons,
  };
}
