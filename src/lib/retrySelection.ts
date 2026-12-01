import type { AIResponseRecord, AuditQuestion, QuestionCategory } from '../types/audit';

const CATEGORY_PRIORITY: Record<QuestionCategory, number> = {
  brand: 5,
  comparison: 4,
  buying_advice: 3,
  category: 2,
  problem_solving: 1,
};

export interface RetrySelectionResult {
  questionId: string;
  ambiguityScore: number;
  reasons: string[];
}

export function scoreRetryCandidates(params: {
  questions: AuditQuestion[];
  responses: AIResponseRecord[];
  expectedPlatforms?: number;
}): RetrySelectionResult[] {
  const { questions, responses, expectedPlatforms = 0 } = params;
  const byQuestion = new Map<string, AIResponseRecord[]>();

  for (const response of responses) {
    if (response.status !== 'success' || response.run_index !== 1 || !response.analysis) continue;
    const items = byQuestion.get(response.question_id) ?? [];
    items.push(response);
    byQuestion.set(response.question_id, items);
  }

  return questions.map((question, index) => {
    const items = byQuestion.get(question.id) ?? [];
    const reasons: string[] = [];
    let score = 0;

    if (items.length === 0) {
      score += 4;
      reasons.push('chưa có response thành công');
    } else {
      const confidences = items.map((item) => item.analysis?.confidence ?? 1);
      const avgConfidence =
        confidences.reduce((sum, value) => sum + value, 0) / Math.max(1, confidences.length);
      if (avgConfidence < 0.7) {
        score += 3;
        reasons.push('confidence thấp');
      }

      const mentioned = new Set(items.map((item) => Boolean(item.analysis?.brand_mentioned)));
      if (mentioned.size > 1) {
        score += 2;
        reasons.push('nhắc tới không đồng nhất giữa các nền tảng');
      }

      const levels = new Set(items.map((item) => item.analysis?.visibility_level));
      if (levels.size > 1) {
        score += 2;
        reasons.push('mức hiển thị không đồng nhất');
      }

      const top3 = new Set(items.map((item) => Boolean(item.analysis?.is_top3)));
      if (top3.size > 1) {
        score += 1;
        reasons.push('Top 3 không đồng nhất');
      }

      if (expectedPlatforms > 0 && items.length < expectedPlatforms) {
        score += 2;
        reasons.push('thiếu response ở một số nền tảng');
      }
    }

    score += CATEGORY_PRIORITY[question.category] / 10;
    if (question.category === 'brand' || question.category === 'comparison') {
      reasons.push('nhóm câu hỏi trọng yếu');
    }

    return {
      questionId: question.id,
      ambiguityScore: Math.round(score * 100) / 100,
      reasons,
      order: index,
    };
  })
    .sort((a, b) => {
      if (b.ambiguityScore !== a.ambiguityScore) return b.ambiguityScore - a.ambiguityScore;
      return a.order - b.order;
    })
    .map(({ order: _order, ...rest }) => rest);
}

const MIN_RETRY_SCORE = 1.5;

export function selectRetryQuestionIds(params: {
  questions: AuditQuestion[];
  responses: AIResponseRecord[];
  limit: number;
  expectedPlatforms?: number;
}): string[] {
  const limit = Math.max(0, Math.floor(params.limit));
  if (limit === 0) return [];
  return scoreRetryCandidates(params)
    .filter((candidate) => candidate.ambiguityScore >= MIN_RETRY_SCORE)
    .slice(0, Math.min(limit, params.questions.length))
    .map((candidate) => candidate.questionId);
}
