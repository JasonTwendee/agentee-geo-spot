import { Medal, ShieldCheck, Swords, Target } from 'lucide-react';
import type { AuditScores } from '../types/audit';
import type { CompetitorAnalysis } from '../types/competitor';
import { buildFallbackCompetitorAnalysis } from '../lib/competitors';
import { friendlyCopy } from '../lib/copy';

interface CompetitorAnalysisCardProps {
  scores: AuditScores;
  analysis?: CompetitorAnalysis;
  variant?: 'default' | 'report';
  compact?: boolean;
}

function BulletList({
  items,
  tone,
  dense = false,
}: {
  items: string[];
  tone: 'danger' | 'success' | 'neutral';
  dense?: boolean;
}) {
  const dot =
    tone === 'danger' ? 'bg-[#c71515]' : tone === 'success' ? 'bg-success' : 'bg-brand';
  return (
    <ul
      className={`${
        dense ? 'mt-1.5 space-y-1.5 text-[11.5px]' : 'mt-2 space-y-2 text-[12.5px]'
      } leading-relaxed text-slate-700`}
    >
      {items.map((item, index) => (
        <li key={index} className="flex gap-2">
          <span className={`mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full ${dot}`} />
          <span>{friendlyCopy(item)}</span>
        </li>
      ))}
    </ul>
  );
}

export function CompetitorAnalysisCard({
  scores,
  analysis,
  variant = 'default',
  compact = false,
}: CompetitorAnalysisCardProps) {
  const value = analysis ?? buildFallbackCompetitorAnalysis(scores);
  const isReport = variant === 'report';
  const confidence = Math.round(Math.max(0, Math.min(1, value.confidence || 0)) * 100);

  return (
    <section
      className={
        isReport
          ? 'rounded border border-slate-200 bg-slate-50/60 p-3'
          : 'ui-feature-card'
      }
      data-pdf-keep
    >
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="flex items-start gap-3">
          <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-brand/10 text-brand">
            <Swords className="h-4 w-4" />
          </span>
          <div>
            <div className="text-[10px] font-bold uppercase tracking-[0.12em] text-muted-ink">
              Phân tích đối thủ
            </div>
            <h3 className="mt-1 font-display text-[17px] font-semibold tracking-tight text-ink">
              {friendlyCopy(value.headline)}
            </h3>
          </div>
        </div>
        <span className="rounded-pill border border-hairline bg-canvas px-2.5 py-1 text-[10px] font-semibold text-slate-ink">
          Độ tin cậy {confidence}%
        </span>
      </div>

      <div className="mt-4 grid grid-cols-1 gap-2.5 sm:grid-cols-2">
        <div className={`rounded-card border border-hairline bg-canvas ${isReport ? 'px-3 py-2.5' : 'px-3.5 py-3'}`}>
          <div className="flex items-center gap-1.5 text-[10px] font-bold uppercase tracking-[0.1em] text-muted-ink">
            <Medal className="h-3.5 w-3.5 text-[#a77700]" />
            Đối thủ dẫn đầu
          </div>
          <div className="mt-1.5 text-[14px] font-bold text-ink">{value.leader}</div>
        </div>
        <div className={`rounded-card border border-hairline bg-canvas ${isReport ? 'px-3 py-2.5' : 'px-3.5 py-3'}`}>
          <div className="flex items-center gap-1.5 text-[10px] font-bold uppercase tracking-[0.1em] text-muted-ink">
            <Target className="h-3.5 w-3.5 text-brand" />
            Đối thủ gần nhất
          </div>
          <div className="mt-1.5 text-[14px] font-bold text-ink">{value.closest_rival}</div>
        </div>
      </div>

      <div className={`mt-4 grid grid-cols-1 gap-4 ${isReport || compact ? '' : 'lg:grid-cols-2'}`}>
        <div>
          <div className="flex items-center gap-1.5 text-[10px] font-bold uppercase tracking-[0.1em] text-[#8a1c1c]">
            <span className="h-1.5 w-1.5 rounded-full bg-[#c71515]" />
            Vì sao đối thủ được chọn
          </div>
          <BulletList
            items={compact ? value.why_they_win.slice(0, 2) : value.why_they_win}
            tone="danger"
            dense={isReport}
          />
        </div>
        {!compact && (
          <div>
            <div className="flex items-center gap-1.5 text-[10px] font-bold uppercase tracking-[0.1em] text-success">
              <ShieldCheck className="h-3.5 w-3.5" />
              Bạn đang có lợi thế ở đâu
            </div>
            <BulletList items={value.where_you_win} tone="success" dense={isReport} />
          </div>
        )}
      </div>

      {!compact && value.actions.length > 0 && (
        <div className="mt-4 rounded-card border border-hairline bg-canvas px-3.5 py-3">
          <div className="text-[10px] font-bold uppercase tracking-[0.1em] text-brand">
            Việc cần làm để cạnh tranh tốt hơn
          </div>
          <BulletList items={value.actions} tone="neutral" dense={isReport} />
        </div>
      )}
    </section>
  );
}
