import type { AuditRun } from '../src/types/audit';
import type { CompetitorEvidenceItem } from '../src/types/competitor';
import { canonicalCompetitor, isLikelyCompetitor } from '../src/lib/competitors.ts';

/**
 * Compact, evidence-grounded view of the questions where AI did not choose the
 * audited brand. The report model uses this to explain competitor wins without
 * inventing reasons.
 */
export function buildCompetitorEvidence(
  run: AuditRun,
  limit = 12
): CompetitorEvidenceItem[] {
  const questionMap = new Map(run.questions.map((question) => [question.id, question]));
  const byQuestion = new Map<string, CompetitorEvidenceItem & { score: number }>();

  for (const response of run.responses) {
    if (response.status !== 'success' || !response.analysis) continue;
    const analysis = response.analysis;
    const brandPreferred =
      analysis.visibility_level === 'recommended' || analysis.is_top3;
    if (brandPreferred) continue;

    const question = questionMap.get(response.question_id);
    if (!question) continue;

    const seen = new Set<string>();
    const competitors = analysis.providers_listed
      .filter((provider) =>
        isLikelyCompetitor(
          provider.name,
          run.config.brand_name,
          run.config.brand_aliases,
          run.config.competitors
        )
      )
      .map((provider) => {
        const canonical = canonicalCompetitor(provider.name, run.config.competitors);
        return {
          name: canonical.displayName,
          key: canonical.key,
          recommended: provider.recommended,
          position:
            typeof provider.position === 'number' && provider.position > 0
              ? provider.position
              : null,
        };
      })
      .filter((provider) => {
        if (!provider.key || seen.has(provider.key)) return false;
        seen.add(provider.key);
        return true;
      })
      .sort(
        (a, b) =>
          Number(b.recommended) - Number(a.recommended) ||
          (a.position ?? 99) - (b.position ?? 99)
      )
      .slice(0, 5);

    if (competitors.length === 0) continue;

    const score = competitors.reduce(
      (total, competitor) =>
        total +
        (competitor.recommended ? 3 : 1) +
        (competitor.position !== null && competitor.position <= 3 ? 2 : 0),
      0
    );
    const previous = byQuestion.get(response.question_id);
    if (previous && previous.score >= score) continue;

    byQuestion.set(response.question_id, {
      question: question.text_vi || question.text,
      answer_type: analysis.answer_type || 'other',
      brand_visibility: analysis.visibility_level,
      brand_mentioned: analysis.brand_mentioned,
      competitors: competitors.map(({ name, recommended, position }) => ({
        name,
        recommended,
        position,
      })),
      evidence_quote:
        analysis.evidence_quote?.trim() || response.raw_response.trim().slice(0, 240),
      score,
    });
  }

  return Array.from(byQuestion.values())
    .sort((a, b) => b.score - a.score)
    .slice(0, limit)
    .map(({ score: _score, ...item }) => item);
}
