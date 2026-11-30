import { AlertTriangle, TrendingDown, Users } from 'lucide-react';
import { friendlyCopy } from '../lib/copy';
import type { AuditRun } from '../types/audit';

interface UnbrandedDiagnosisProps {
  audit: AuditRun;
  report?: boolean;
}

export function UnbrandedDiagnosis({ audit, report = false }: UnbrandedDiagnosisProps) {
  const scores = audit.scores;
  if (!scores) return null;

  const questionMap = new Map(audit.questions.map((question) => [question.id, question]));
  const unbrandedQuestions = audit.questions.filter(
    (question) => question.approved && !question.has_brand_name
  );
  const unbrandedResponses = audit.responses.filter((response) => {
    if (response.status !== 'success') return false;
    const question = questionMap.get(response.question_id);
    return Boolean(question && !question.has_brand_name);
  });
  const mentioned = unbrandedResponses.filter(
    (response) => response.analysis?.brand_mentioned
  );
  const mentionRate =
    unbrandedResponses.length > 0
      ? (mentioned.length / unbrandedResponses.length) * 100
      : 0;

  const categories = (scores.by_category ?? [])
    .filter((category) => category.scope_key !== 'brand' && category.scope_key !== 'comparison')
    .sort((a, b) => a.score - b.score)
    .slice(0, 3);

  const competitors = (scores.competitors ?? [])
    .filter((competitor) => !competitor.is_self)
    .sort(
      (a, b) =>
        b.recommendations - a.recommendations || b.mentions - a.mentions
    )
    .slice(0, 3);

  const reasons = (audit.technical?.checks ?? [])
    .filter(
      (check) =>
        check.result !== 'pass' &&
        check.dimension !== 'D1' &&
        check.dimension !== 'D6'
    )
    .sort((a, b) => b.max_score - b.score - (a.max_score - a.score))
    .slice(0, 3);

  const topCompetitor = competitors[0]?.name;
  const brand = audit.config.brand_name;
  const negativeSignals = (scores.negative_attributes ?? [])
    .map((attribute) => attribute.text_vi ?? attribute.text)
    .filter((text) =>
      /(menu|price|giá|review|service|dịch vụ|website|directory|thông tin|inconsistent|official|bridal|booking)/i.test(
        text
      )
    )
    .slice(0, 3);
  const gapSummary =
    [...reasons.map((reason) => reason.criterion), ...negativeSignals].slice(0, 4).join('; ') ||
    'dịch vụ, giá/menu, review, khu vực phục vụ';

  return (
    <section
      className={
        report
          ? 'rounded border border-[#f2b8b5] bg-[#fff8f7] p-3.5'
          : 'rounded-feature border border-[#f2b8b5] bg-[#fff8f7] p-5'
      }
      aria-label="Vì sao khách chưa biết tên thấp"
    >
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="flex items-start gap-2.5">
          <span className="mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-[#f04438] text-white">
            <AlertTriangle className="h-3.5 w-3.5" />
          </span>
          <div>
            <div className="text-[9px] font-bold uppercase tracking-[0.1em] text-[#b42318]">
              Vì sao khách chưa biết tên thấp
            </div>
            <h3 className={`${report ? 'text-[13px]' : 'text-[15px]'} mt-0.5 font-semibold text-[#7a1a12]`}>
              AI không chọn bạn vì thiếu dữ liệu để so sánh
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
            {unbrandedQuestions.length} câu không nêu tên
          </div>
        </div>
      </div>

      <p className={`${report ? 'mt-2 text-[10px]' : 'mt-3 text-[12px]'} leading-relaxed text-[#7a1a12]`}>
        Khi khách không nêu tên, AI chỉ nhắc <strong>{brand}</strong> trong{' '}
        <strong>
          {mentioned.length}/{unbrandedResponses.length}
        </strong>{' '}
        câu ({mentionRate.toFixed(0)}%).
        {topCompetitor ? (
          <>
            {' '}
            Ở các câu còn lại, AI chọn <strong>{topCompetitor}</strong> thay thế.
          </>
        ) : null}
      </p>

      <div className={`mt-3 grid gap-3 ${report ? 'grid-cols-1' : 'sm:grid-cols-2'}`}>
        <div>
          <div className="flex items-center gap-1 text-[9px] font-bold uppercase tracking-[0.08em] text-[#9f1d14]/75">
            <TrendingDown className="h-3 w-3" /> Nhóm yếu nhất
          </div>
          <div className="mt-1.5 space-y-1">
            {categories.length > 0 ? (
              categories.map((category) => (
                <div key={category.scope_key} className="flex items-center justify-between gap-2 text-[11px]">
                  <span className="text-[#7a1a12]">{category.label}</span>
                  <span className="font-mono font-bold text-[#b42318]">
                    {category.score.toFixed(1)}/100
                  </span>
                </div>
              ))
            ) : (
              <div className="text-[11px] text-[#9f1d14]/70">Chưa đủ dữ liệu nhóm.</div>
            )}
          </div>
        </div>

        <div>
          <div className="flex items-center gap-1 text-[9px] font-bold uppercase tracking-[0.08em] text-[#9f1d14]/75">
            <Users className="h-3 w-3" /> AI chọn thay
          </div>
          <div className="mt-1.5 space-y-1">
            {competitors.length > 0 ? (
              competitors.map((competitor) => (
                <div key={competitor.name} className="flex items-center justify-between gap-2 text-[11px]">
                  <span className="truncate text-[#7a1a12]">{competitor.name}</span>
                  <span className="shrink-0 font-mono text-[10px] text-[#9f1d14]/75">
                    {competitor.recommendations} gợi ý
                  </span>
                </div>
              ))
            ) : (
              <div className="text-[11px] text-[#9f1d14]/70">Chưa đủ dữ liệu đối thủ.</div>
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
                <span>
                  {friendlyCopy(reason.criterion)}
                  {reason.evidence_excerpt ? (
                    <span className="text-[#9f1d14]/75"> — {reason.evidence_excerpt.slice(0, 160)}</span>
                  ) : null}
                </span>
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
        Kết luận: khi khách chưa biết tên, AI không có đủ thông tin so sánh ({gapSummary}) nên chọn{' '}
        {topCompetitor ? <strong>{topCompetitor}</strong> : 'đối thủ'} thay vì{' '}
        <strong>{brand}</strong>.
      </p>
    </section>
  );
}
