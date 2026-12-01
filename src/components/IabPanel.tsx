import { AlertTriangle, Gauge, Info, ShieldCheck, TrendingUp, Users } from 'lucide-react';
import type { BrandGroup } from '../lib/brands';
import { friendlyCopy, marketLabel } from '../lib/copy';
import { buildIabMetrics, iabMeasurementGrade, type IabAuditInput } from '../lib/iab';

interface IabPanelProps {
  audit: IabAuditInput;
  brand?: Pick<BrandGroup, 'delta'>;
  variant?: 'overview' | 'report';
}

function fmt(value: number | null | undefined, suffix = '%'): string {
  if (value === null || value === undefined) return '—';
  return `${value.toFixed(1)}${suffix}`;
}

function signed(value: number | null): string {
  if (value === null) return '—';
  return `${value > 0 ? '+' : ''}${value.toFixed(1)}`;
}

function GradePill({ level }: { level: 'Exploratory' | 'Directional' }) {
  const directional = level === 'Directional';
  const label = directional ? 'Định hướng' : 'Khám phá';
  return (
    <span
      className={`inline-flex items-center gap-1 rounded-pill px-2.5 py-1 text-[10px] font-bold uppercase tracking-[0.08em] ${
        directional ? 'bg-teal-light text-brand-dark' : 'bg-yellow-light text-[#746019]'
      }`}
      title={`IAB ${level}`}
    >
      <ShieldCheck className="h-3 w-3" />
      IAB {label}
    </span>
  );
}

function Metric({
  label,
  value,
  note,
  danger = false,
}: {
  label: string;
  value: string;
  note?: string;
  danger?: boolean;
}) {
  return (
    <div>
      <div className="text-[10px] font-semibold uppercase tracking-[0.1em] text-muted-ink">{label}</div>
      <div
        className={`mt-0.5 font-mono text-sm font-semibold tabular-nums ${
          danger ? 'text-[#b42318]' : 'text-ink'
        }`}
      >
        {value}
      </div>
      {note && <div className="mt-0.5 text-[10px] leading-relaxed text-muted-ink">{note}</div>}
    </div>
  );
}

function OverviewCard({
  icon,
  title,
  children,
  tone,
}: {
  icon: React.ReactNode;
  title: string;
  children: React.ReactNode;
  tone: string;
}) {
  return (
    <div className={`rounded-card border border-hairline-soft p-4 ${tone}`}>
      <div className="flex items-center gap-2 text-[10px] font-bold uppercase tracking-[0.12em] text-slate-ink">
        <span className="flex h-6 w-6 items-center justify-center rounded-full bg-canvas/70">{icon}</span>
        {title}
      </div>
      <div className="mt-3 grid grid-cols-2 gap-3">{children}</div>
    </div>
  );
}

export function IabPanel({ audit, brand, variant = 'overview' }: IabPanelProps) {
  const metrics = buildIabMetrics(audit, brand);
  if (!metrics) return null;
  const grade = iabMeasurementGrade(audit);
  const { presence, prominence, portrayal, persuasion } = metrics;
  const topNegativeAttribute = portrayal.negativeAttributes[0];
  const topNegative = topNegativeAttribute
    ? friendlyCopy(topNegativeAttribute.text_vi ?? topNegativeAttribute.text)
    : undefined;

  if (variant === 'overview') {
    return (
      <section className="ui-feature-card" aria-label="IAB AI Visibility 4P">
        <div className="flex flex-wrap items-end justify-between gap-3 border-b border-hairline-soft pb-4">
          <div>
            <span className="ui-label">IAB 4P</span>
            <h2 className="mt-1 font-display text-lg font-semibold tracking-tight text-ink">
              AI Visibility theo chuẩn IAB
            </h2>
            <p className="mt-1 text-xs leading-relaxed text-slate-ink">
              4 lớp: Presence → Prominence → Portrayal → Persuasion. Điểm GEO chỉ là lớp trình bày.
            </p>
          </div>
          <GradePill level={grade.level} />
        </div>

        <div className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-4">
          <OverviewCard icon={<Users className="h-3.5 w-3.5" />} title="Hiện diện (Presence)" tone="bg-teal-light/45">
            <Metric label="Được nhắc tới" value={fmt(presence.mentionRate)} danger={presence.mentionRate < 50} />
            <Metric label="Trích dẫn website" value={fmt(presence.citationRate)} danger={presence.citationRate < 30} />
            <Metric label="Thị phần nhắc" value={fmt(presence.shareOfVoice)} danger={presence.shareOfVoice < 30} />
            <Metric
              label="Đà thay đổi"
              value={signed(presence.momentum)}
              note="so với lần trước"
              danger={presence.momentum !== null && presence.momentum < 0}
            />
          </OverviewCard>

          <OverviewCard icon={<TrendingUp className="h-3.5 w-3.5" />} title="Nổi bật (Prominence)" tone="bg-yellow-light/45">
            <Metric
              label="Vị trí TB"
              value={prominence.avgPosition !== null ? `#${prominence.avgPosition.toFixed(1)}` : '—'}
              danger={prominence.avgPosition !== null && prominence.avgPosition > 5}
            />
            <Metric label="Top 3" value={fmt(prominence.top3Rate)} danger={prominence.top3Rate < 30} />
            <Metric label="Top 5" value={fmt(prominence.top5Rate)} danger={prominence.top5Rate < 40} />
            <Metric label="Top 10" value={fmt(prominence.top10Rate)} danger={prominence.top10Rate < 50} />
          </OverviewCard>

          <OverviewCard icon={<Gauge className="h-3.5 w-3.5" />} title="Mô tả (Portrayal)" tone="bg-rose-light/45">
            <Metric label="Sắc thái" value={fmt(portrayal.sentimentScore, '/100')} danger={portrayal.sentimentScore < 40} />
            <Metric label="Tín hiệu tiêu cực" value={fmt(portrayal.negativeRate)} danger={portrayal.negativeRate > 50} />
            <Metric
              label="Tích cực / tiêu cực"
              value={`${portrayal.positive} / ${portrayal.negative}`}
              danger={portrayal.negative > portrayal.positive}
            />
            <Metric label="Rủi ro nêu sai" value="Chưa đo" note="cần QA thủ công" />
          </OverviewCard>

          <OverviewCard icon={<AlertTriangle className="h-3.5 w-3.5" />} title="Thuyết phục (Persuasion)" tone="bg-coral-light/45">
            <Metric
              label="Mức độ gợi ý"
              value={fmt(persuasion.recommendationStrength, '/100')}
              danger={persuasion.recommendationStrength < 40}
            />
            <Metric label="Được gợi ý" value={fmt(persuasion.recommendedRate)} danger={persuasion.recommendedRate < 30} />
            <Metric label="Post-Citation CTR" value="Chưa đo" note="cần analytics" />
            <Metric label="Mẫu" value={`${metrics.mentionedResponses}/${metrics.sampleResponses}`} note="có nhắc tới / hợp lệ" />
          </OverviewCard>
        </div>

        {topNegative && (
          <div className="mt-4 rounded-card border border-[#f04438]/40 bg-[#fff1f0] px-4 py-3 text-[11px] leading-relaxed text-[#9f1d14]">
            <span className="font-bold">Điểm yếu được AI nêu nhiều nhất: </span>
            {topNegative}
          </div>
        )}
      </section>
    );
  }

  const disclosureRows: Array<{
    layer: string;
    rows: Array<[string, string, string, boolean?]>;
  }> = [
    {
      layer: 'Hiện diện (Presence)',
      rows: [
        ['Tỷ lệ được nhắc tới (Mention Rate)', fmt(presence.mentionRate), 'Tỷ lệ câu trả lời có nhắc tới thương hiệu', presence.mentionRate < 50],
        ['Tỷ lệ trích dẫn website (Website Citation)', fmt(presence.citationRate), 'Tỷ lệ câu trả lời dẫn link website chính thức; IAB Citation đầy đủ còn gồm nêu tên nguồn', presence.citationRate < 30],
        ['Thị phần nhắc (Share of Voice)', fmt(presence.shareOfVoice), 'Tỷ lệ nhắc thương hiệu trên tổng nhắc mọi thương hiệu', presence.shareOfVoice < 30],
        ['Đà thay đổi (Momentum)', signed(presence.momentum), 'Thay đổi so với lần audit trước', presence.momentum !== null && presence.momentum < 0],
      ],
    },
    {
      layer: 'Nổi bật (Prominence)',
      rows: [
        ['Vị trí trung bình', prominence.avgPosition !== null ? `#${prominence.avgPosition.toFixed(1)}` : '—', 'Vị trí trung bình trong câu trả lời', prominence.avgPosition !== null && prominence.avgPosition > 5],
        ['Top 3 / Top 5 / Top 10', `${fmt(prominence.top3Rate)} / ${fmt(prominence.top5Rate)} / ${fmt(prominence.top10Rate)}`, 'Tỷ lệ nằm trong nhóm gợi ý đầu', prominence.top3Rate < 30],
      ],
    },
    {
      layer: 'Mô tả (Portrayal)',
      rows: [
        ['Sắc thái (Sentiment)', fmt(portrayal.sentimentScore, '/100'), `Tích cực ${portrayal.positive} · trung tính ${portrayal.neutral} · tiêu cực ${portrayal.negative} · mixed ${portrayal.mixed}`, portrayal.sentimentScore < 40],
        ['Tỷ lệ tín hiệu tiêu cực', fmt(portrayal.negativeRate), 'Tỷ lệ câu trả lời có ít nhất một tín hiệu tiêu cực', portrayal.negativeRate > 50],
        ['Tỷ lệ ảo giác (Hallucination)', 'Chưa đo', 'Cần QA thủ công; không gộp chung với factual inaccuracy'],
        ['Tỷ lệ sai thông tin (Factual Inaccuracy)', 'Chưa đo', 'Cần đối chiếu với dữ liệu chuẩn do thương hiệu cung cấp'],
      ],
    },
    {
      layer: 'Thuyết phục (Persuasion)',
      rows: [
        ['Mức độ gợi ý (Recommendation Strength)', fmt(persuasion.recommendationStrength, '/100'), 'Điểm theo mức độ AI chủ động đề xuất', persuasion.recommendationStrength < 40],
        ['Tỷ lệ được gợi ý (Recommended Rate)', fmt(persuasion.recommendedRate), 'Tỷ lệ câu trả lời AI chủ động gợi ý', persuasion.recommendedRate < 30],
        ['Post-Citation CTR', 'Chưa đo', 'Cần dữ liệu click từ analytics/website'],
      ],
    },
  ];

  return (
    <section className="space-y-4">
      <h2 className="border-b border-slate-200 pb-2 font-display text-lg font-bold text-slate-900">
        1.2. IAB AI Visibility 4P & Phương pháp đo
      </h2>

      <div className="flex flex-wrap items-center gap-2">
        <GradePill level={grade.level} />
        <span className="text-[11px] text-slate-600">
          {grade.uniqueQueries} câu hỏi · {grade.repeats} lần lặp
          {grade.selectiveRetry ? ` + retry ${grade.selectiveRetry.questions} câu ×${grade.selectiveRetry.runs}` : ''} ·{' '}
          {grade.intents} nhóm nhu cầu · {grade.platforms} nền tảng
        </span>
      </div>

      <div className="rounded border border-amber-200 bg-amber-50 px-3 py-2 text-[11px] leading-relaxed text-amber-900">
        <strong>Mức đo:</strong> {grade.level === 'Directional' ? 'Directional (định hướng)' : 'Exploratory (khám phá)'}. {grade.reasons.join(' ')}
      </div>

      <table className="w-full border-collapse text-left text-[11px]">
        <thead>
          <tr className="border-b border-slate-200 text-[10px] uppercase tracking-[0.08em] text-slate-500">
            <th className="px-2 py-1.5">Lớp</th>
            <th className="px-2 py-1.5">Chỉ số</th>
            <th className="px-2 py-1.5 text-right">Giá trị</th>
            <th className="px-2 py-1.5">Ghi chú</th>
          </tr>
        </thead>
        <tbody>
          {disclosureRows.map((group) =>
            group.rows.map(([metric, value, note, danger], index) => (
              <tr key={`${group.layer}-${metric}`} className="border-b border-slate-100 last:border-b-0">
                <td className="px-2 py-1.5 align-top font-semibold text-slate-700">
                  {index === 0 ? group.layer : ''}
                </td>
                <td className="px-2 py-1.5 align-top text-slate-800">{metric}</td>
                <td
                  className={`px-2 py-1.5 align-top text-right font-mono font-semibold ${
                    danger ? 'text-[#b42318]' : 'text-slate-900'
                  }`}
                >
                  {value}
                </td>
                <td className="px-2 py-1.5 align-top text-slate-600">{note}</td>
              </tr>
            ))
          )}
        </tbody>
      </table>

      <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
        <div className="rounded border border-slate-200 bg-slate-50/60 p-3 text-[10px] leading-relaxed text-slate-700 print-avoid-break">
          <div className="mb-1 flex items-center gap-1 font-bold text-slate-900">
            <Info className="h-3 w-3" />
            Phương pháp & nguồn dữ liệu
          </div>
          <p>
            Mô phỏng truy vấn chủ động (active query simulation): gửi bộ câu hỏi tới nền tảng AI có web search, lưu nguyên văn,
            nguồn trích dẫn và thời điểm đo. Bộ câu hỏi phủ {grade.intents}/5 nhóm nhu cầu;
            mỗi câu lặp {grade.repeats} lần
            {grade.selectiveRetry ? `, riêng ${grade.selectiveRetry.questions} câu trọng yếu lặp thêm ${grade.selectiveRetry.runs} lần` : ''}.
            Báo cáo tách theo từng nền tảng.
          </p>
          <p className="mt-1">
            Nền tảng: {audit.config.platforms.join(', ') || '—'} · Thị trường: {marketLabel(audit.config.market)} ·
            Mẫu hợp lệ: {metrics.sampleResponses} câu trả lời.
          </p>
          <p className="mt-1">
            Sentiment và Recommendation Strength là heuristic từ attributes/visibility level; cần QA
            để phân biệt đề xuất có điều kiện và đề xuất tuyệt đối.
          </p>
        </div>
        <div className="rounded border border-red-200 bg-red-50 p-3 text-[10px] leading-relaxed text-red-900 print-avoid-break">
          <div className="mb-1 flex items-center gap-1 font-bold">
            <AlertTriangle className="h-3 w-3" />
            Giới hạn đo lường
          </div>
          <p>
            Kết quả có tính xác suất, kèm khoảng ±CI. Chưa đo Hallucination Rate, Factual Inaccuracy Rate
            và Post-Citation CTR; cần QA thủ công và analytics để đạt decision-grade.
          </p>
        </div>
      </div>
    </section>
  );
}
