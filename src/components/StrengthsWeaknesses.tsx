import { AlertTriangle, CheckCircle2, ChevronDown, ChevronUp } from 'lucide-react';
import { useState } from 'react';
import { friendlyCopy } from '../lib/copy';

interface StrengthsWeaknessesProps {
  strengths: string[];
  weaknesses: string[];
  variant?: 'overview' | 'report';
}

function uniqueItems(items: string[], limit: number): string[] {
  const seen = new Set<string>();
  const result: string[] = [];
  for (const item of items) {
    const text = friendlyCopy(item).trim();
    if (!text || seen.has(text)) continue;
    seen.add(text);
    result.push(text);
    if (result.length >= limit) break;
  }
  return result;
}

function ListBlock({
  title,
  subtitle,
  items,
  tone,
  limit,
}: {
  title: string;
  subtitle: string;
  items: string[];
  tone: 'positive' | 'negative';
  limit: number;
}) {
  const [expanded, setExpanded] = useState(false);
  const visible = expanded ? items : items.slice(0, limit);
  const isNegative = tone === 'negative';

  return (
    <div
      className={`rounded-feature border p-5 ${
        isNegative
          ? 'border-[#f04438] bg-[#fff1f0]'
          : 'border-hairline-soft bg-teal-light/45'
      }`}
    >
      <div className="flex items-start justify-between gap-3">
        <div>
          <div
            className={`inline-flex items-center gap-1.5 text-[10px] font-bold uppercase tracking-[0.14em] ${
              isNegative ? 'text-[#b42318]' : 'text-brand-dark'
            }`}
          >
            {isNegative ? <AlertTriangle className="h-3.5 w-3.5" /> : <CheckCircle2 className="h-3.5 w-3.5" />}
            {title}
          </div>
          <p className={`mt-1 text-[11px] leading-relaxed ${isNegative ? 'text-[#b42318]/80' : 'text-slate-ink'}`}>
            {subtitle}
          </p>
        </div>
        <span
          className={`rounded-pill px-2 py-0.5 font-mono text-[10px] font-bold ${
            isNegative ? 'bg-[#f04438] text-white' : 'bg-canvas/70 text-brand-dark'
          }`}
        >
          {items.length}
        </span>
      </div>

      <ol className="mt-4 space-y-2.5">
        {visible.map((item, index) => (
          <li key={`${item}-${index}`} className="flex gap-2.5">
            <span
              className={`mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-full font-mono text-[9px] font-bold ${
                isNegative ? 'bg-[#f04438] text-white' : 'bg-brand text-white'
              }`}
            >
              {String(index + 1).padStart(2, '0')}
            </span>
            <span
              className={`text-[12px] leading-relaxed ${
                isNegative ? 'font-medium text-[#9f1d14]' : 'text-ink'
              }`}
            >
              {item}
            </span>
          </li>
        ))}
      </ol>

      {items.length > limit && (
        <button
          type="button"
          onClick={() => setExpanded((value) => !value)}
          className={`mt-3 inline-flex items-center gap-1 text-[10px] font-semibold ${
            isNegative ? 'text-[#b42318]' : 'text-brand-dark'
          }`}
        >
          {expanded ? 'Thu gọn' : `Xem thêm ${items.length - limit}`}
          {expanded ? <ChevronUp className="h-3 w-3" /> : <ChevronDown className="h-3 w-3" />}
        </button>
      )}
    </div>
  );
}

export function StrengthsWeaknesses({ strengths, weaknesses, variant = 'overview' }: StrengthsWeaknessesProps) {
  const limit = variant === 'overview' ? 3 : 10;
  const strongItems = uniqueItems(strengths, limit);
  const weakItems = uniqueItems(weaknesses, limit);

  if (strongItems.length === 0 && weakItems.length === 0) return null;

  return (
    <section className="grid grid-cols-1 gap-4 print-avoid-break lg:grid-cols-12" aria-label="Điểm mạnh và điểm yếu">
      <div className="lg:col-span-7">
        <ListBlock
          title="Điểm yếu cần xử lý"
          subtitle="Ưu tiên xử lý các điểm này trước để AI dễ nhắc và gợi ý thương hiệu hơn."
          items={weakItems}
          tone="negative"
          limit={limit}
        />
      </div>
      <div className="lg:col-span-5">
        <ListBlock
          title="Điểm mạnh cần giữ"
          subtitle="Các tín hiệu đang tốt, nên duy trì trong các lần audit tiếp theo."
          items={strongItems}
          tone="positive"
          limit={limit}
        />
      </div>
    </section>
  );
}
