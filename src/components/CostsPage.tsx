import { useEffect, useMemo, useState } from 'react';
import { Download, RefreshCw, Wallet, X } from 'lucide-react';
import { formatCompactNumber, formatUsd } from '../lib/cost';
import type { AiCostEvent, CostGroup, CostReport } from '../types/cost';

interface CostsPageProps {
  open: boolean;
  onClose: () => void;
}

type RangeKey = '7' | '30' | '90' | 'all';

const RANGE_LABELS: Array<{ key: RangeKey; label: string }> = [
  { key: '7', label: '7 ngày' },
  { key: '30', label: '30 ngày' },
  { key: '90', label: '90 ngày' },
  { key: 'all', label: 'Tất cả' },
];

function formatDateTime(value: string): string {
  const date = new Date(value);
  if (!Number.isFinite(date.getTime())) return '—';
  return date.toLocaleString('vi-VN', {
    day: '2-digit',
    month: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
  });
}

function purposeLabel(value: string): string {
  const labels: Record<string, string> = {
    collect: 'Thu thập AI',
    questions: 'Sinh câu hỏi',
    classify: 'Phân loại',
    synthesize: 'Tổng hợp',
    identity: 'Nhận diện',
    blueprint: 'Blueprint',
    local_profile: 'Google Maps',
    review_profiles: 'Hồ sơ đánh giá B2B',
  };
  return labels[value] ?? value;
}

function sourceLabel(value: string): string {
  if (value === 'metered') return 'Provider báo';
  if (value === 'estimated') return 'Ước tính';
  return 'Chưa có giá';
}

function GroupTable({ title, groups }: { title: string; groups: CostGroup[] }) {
  const max = Math.max(0, ...groups.map((group) => group.cost_usd));
  return (
    <div className="rounded-card border border-hairline bg-canvas p-4">
      <div className="text-[11px] font-bold uppercase tracking-[0.12em] text-muted-ink">{title}</div>
      <div className="mt-3 space-y-2.5">
        {groups.length === 0 ? (
          <div className="text-xs text-muted-ink">Chưa có dữ liệu.</div>
        ) : (
          groups.slice(0, 8).map((group) => (
            <div key={group.key}>
              <div className="flex items-baseline justify-between gap-2 text-[11px]">
                <span className="min-w-0 truncate font-medium text-ink">{group.label}</span>
                <span className="shrink-0 font-mono font-semibold text-ink">
                  {formatUsd(group.cost_usd)}
                </span>
              </div>
              <div className="mt-1 h-1.5 overflow-hidden rounded-full bg-surface">
                <div
                  className="h-full rounded-full bg-brand"
                  style={{ width: `${max > 0 ? Math.max(2, (group.cost_usd / max) * 100) : 0}%` }}
                />
              </div>
              <div className="mt-0.5 text-[9px] text-muted-ink">{group.calls} call</div>
            </div>
          ))
        )}
      </div>
    </div>
  );
}

export function CostsPage({ open, onClose }: CostsPageProps) {
  const [range, setRange] = useState<RangeKey>('30');
  const [orgId, setOrgId] = useState('');
  const [brand, setBrand] = useState('');
  const [model, setModel] = useState('');
  const [auditId, setAuditId] = useState('');
  const [report, setReport] = useState<CostReport | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [expandedId, setExpandedId] = useState<string | null>(null);

  const query = useMemo(() => {
    const params = new URLSearchParams();
    if (range !== 'all') {
      const from = new Date();
      from.setDate(from.getDate() - Number(range));
      params.set('from', from.toISOString());
    }
    if (orgId.trim()) params.set('org_id', orgId.trim());
    if (brand.trim()) params.set('brand', brand.trim());
    if (model.trim()) params.set('model', model.trim());
    if (auditId.trim()) params.set('audit_id', auditId.trim());
    return params;
  }, [range, orgId, brand, model, auditId]);

  const load = async () => {
    if (!open) return;
    setLoading(true);
    setError(null);
    try {
      const params = new URLSearchParams(query);
      params.set('limit', '500');
      const res = await fetch(`/api/admin/costs?${params.toString()}`);
      const text = await res.text();
      const data = text ? JSON.parse(text) : {};
      if (!res.ok) throw new Error(data.error || `HTTP ${res.status}`);
      setReport(data as CostReport);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Không tải được chi phí.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, query]);

  if (!open) return null;

  const exportHref = `/api/admin/costs/export.csv?${query.toString()}`;
  const totals = report?.totals;

  return (
    <div
      className="fixed inset-0 z-50 flex items-stretch justify-center bg-ink/45 p-0 backdrop-blur-[3px] sm:items-center sm:p-5 no-print"
      role="dialog"
      aria-modal="true"
      aria-labelledby="costs-title"
      onMouseDown={(event) => {
        if (event.target === event.currentTarget) onClose();
      }}
    >
      <div className="flex max-h-[100dvh] w-full max-w-7xl flex-col overflow-hidden bg-canvas shadow-modal sm:max-h-[92vh] sm:rounded-feature">
        <header className="flex flex-wrap items-start justify-between gap-3 border-b border-hairline px-5 py-4 sm:px-7">
          <div>
            <div className="flex items-center gap-2 text-[11px] font-bold uppercase tracking-[0.14em] text-brand">
              <Wallet className="h-4 w-4" />
              Super admin
            </div>
            <h1 id="costs-title" className="mt-1 font-display text-xl font-semibold tracking-tight text-ink">
              Chi phí AI
            </h1>
            <p className="mt-1 text-xs text-slate-ink">
              Theo dõi token, cache, web search và chi phí theo model, audit và mục đích gọi.
            </p>
          </div>
          <div className="flex items-center gap-2">
            <button type="button" onClick={() => void load()} disabled={loading} className="ui-btn-secondary px-3 py-2 text-xs">
              <RefreshCw className={`h-3.5 w-3.5 ${loading ? 'animate-spin' : ''}`} />
              <span>Tải lại</span>
            </button>
            <a href={exportHref} className="ui-btn-secondary px-3 py-2 text-xs">
              <Download className="h-3.5 w-3.5" />
              <span>CSV</span>
            </a>
            <button type="button" onClick={onClose} className="ui-icon-btn" aria-label="Đóng chi phí">
              <X className="h-4 w-4" />
            </button>
          </div>
        </header>

        <div className="min-h-0 flex-1 space-y-4 overflow-y-auto px-5 py-5 sm:px-7">
          {error && (
            <div role="alert" className="rounded-card border border-coral-light bg-coral-light/35 px-4 py-3 text-sm text-[#600000]">
              {error}
            </div>
          )}

          <div className="flex flex-wrap items-end gap-2 rounded-card border border-hairline bg-surface p-3">
            <div className="flex flex-wrap gap-1">
              {RANGE_LABELS.map((item) => (
                <button
                  key={item.key}
                  type="button"
                  onClick={() => setRange(item.key)}
                  className={`rounded-pill px-3 py-1.5 text-[11px] font-semibold ${
                    range === item.key ? 'bg-brand text-white' : 'bg-canvas text-slate-ink'
                  }`}
                >
                  {item.label}
                </button>
              ))}
            </div>
            <input
              value={orgId}
              onChange={(event) => setOrgId(event.target.value)}
              placeholder="Org ID..."
              aria-label="Lọc theo tổ chức"
              className="ui-input h-9 max-w-[140px] text-xs"
            />
            <input
              value={brand}
              onChange={(event) => setBrand(event.target.value)}
              placeholder="Brand / audit..."
              aria-label="Lọc theo brand hoặc audit"
              className="ui-input h-9 max-w-[210px] text-xs"
            />
            <input
              value={model}
              onChange={(event) => setModel(event.target.value)}
              placeholder="Model / provider..."
              aria-label="Lọc theo model"
              className="ui-input h-9 max-w-[190px] text-xs"
            />
            <input
              value={auditId}
              onChange={(event) => setAuditId(event.target.value)}
              placeholder="Audit ID..."
              aria-label="Lọc theo audit ID"
              className="ui-input h-9 max-w-[210px] text-xs"
            />
          </div>

          {totals && (
            <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
              <div className="rounded-card border border-hairline bg-brand p-4 text-white">
                <div className="text-[9px] uppercase tracking-[0.12em] text-white/55">Tổng chi phí</div>
                <div className="mt-1 font-mono text-2xl font-bold">{formatUsd(totals.cost_usd)}</div>
                <div className="mt-1 text-[10px] text-white/55">{totals.calls} call</div>
              </div>
              <div className="rounded-card border border-hairline bg-canvas p-4">
                <div className="text-[9px] uppercase tracking-[0.12em] text-muted-ink">Input / Output</div>
                <div className="mt-1 font-mono text-lg font-bold text-ink">
                  {formatCompactNumber(totals.input_tokens)} / {formatCompactNumber(totals.output_tokens)}
                </div>
                <div className="mt-1 text-[10px] text-muted-ink">token</div>
              </div>
              <div className="rounded-card border border-hairline bg-canvas p-4">
                <div className="text-[9px] uppercase tracking-[0.12em] text-muted-ink">Cache read / write</div>
                <div className="mt-1 font-mono text-lg font-bold text-ink">
                  {formatCompactNumber(totals.cache_read_tokens)} / {formatCompactNumber(totals.cache_write_tokens)}
                </div>
                <div className="mt-1 text-[10px] text-muted-ink">token</div>
              </div>
              <div className="rounded-card border border-hairline bg-canvas p-4">
                <div className="text-[9px] uppercase tracking-[0.12em] text-muted-ink">Web search</div>
                <div className="mt-1 font-mono text-lg font-bold text-ink">{totals.web_search_count}</div>
                <div className="mt-1 text-[10px] text-muted-ink">
                  {totals.unknown_calls} call chưa có giá
                </div>
              </div>
            </div>
          )}

          {report && (
            <div className="grid grid-cols-1 gap-3 lg:grid-cols-2 xl:grid-cols-4">
              <GroupTable title="Theo model" groups={report.groups.by_model} />
              <GroupTable title="Theo provider" groups={report.groups.by_provider} />
              <GroupTable title="Theo mục đích" groups={report.groups.by_purpose} />
              <GroupTable title="Theo audit" groups={report.groups.by_audit} />
              <GroupTable title="Theo ngày" groups={report.groups.by_day} />
            </div>
          )}

          {report && report.events.length > 0 && (
            <div className="overflow-hidden rounded-card border border-hairline">
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-hairline bg-surface px-4 py-3">
                <div>
                  <div className="text-sm font-semibold text-ink">Chi tiết từng lần gọi</div>
                  <div className="text-[10px] text-muted-ink">
                    {report.events.length} event · bảng giá {report.pricing_version}
                  </div>
                </div>
                {totals && totals.unknown_calls > 0 && (
                  <div className="rounded-pill bg-yellow-light px-3 py-1 text-[10px] font-semibold text-[#746019]">
                    {totals.unknown_calls} call chưa có giá — cập nhật data/ai-pricing.json
                  </div>
                )}
              </div>
              <div className="overflow-x-auto">
                <table className="w-full min-w-[980px] border-collapse text-left text-[11px]">
                  <thead className="bg-canvas text-[9px] uppercase tracking-[0.08em] text-muted-ink">
                    <tr>
                      <th className="px-3 py-2 font-semibold">Thời gian</th>
                      <th className="px-3 py-2 font-semibold">Audit / brand</th>
                      <th className="px-3 py-2 font-semibold">Model</th>
                      <th className="px-3 py-2 font-semibold">Mục đích</th>
                      <th className="px-3 py-2 text-right font-semibold">Input</th>
                      <th className="px-3 py-2 text-right font-semibold">Output</th>
                      <th className="px-3 py-2 text-right font-semibold">Cache</th>
                      <th className="px-3 py-2 text-right font-semibold">Search</th>
                      <th className="px-3 py-2 text-right font-semibold">Cost</th>
                      <th className="px-3 py-2 font-semibold">Nguồn</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-hairline-soft">
                    {report.events.map((event: AiCostEvent) => {
                      const expanded = expandedId === event.id;
                      return (
                        <tr key={event.id} className="align-top">
                          <td colSpan={10} className="p-0">
                            <button
                              type="button"
                              onClick={() => setExpandedId(expanded ? null : event.id)}
                              className="grid w-full grid-cols-[105px_1.4fr_1.2fr_0.9fr_65px_65px_80px_55px_75px_95px] items-center gap-2 px-3 py-2.5 text-left hover:bg-surface/60"
                            >
                              <span className="text-muted-ink">{formatDateTime(event.timestamp)}</span>
                              <span className="min-w-0">
                                <span className="block truncate font-semibold text-ink">
                                  {event.brand_name || 'Không rõ brand'}
                                </span>
                                <span className="block truncate text-[9px] text-muted-ink">
                                  {event.audit_id || 'Không gắn audit'}
                                </span>
                              </span>
                              <span className="min-w-0 truncate text-slate-ink">
                                {event.provider} · {event.model}
                              </span>
                              <span className="truncate text-slate-ink">{purposeLabel(event.purpose)}</span>
                              <span className="text-right font-mono">{formatCompactNumber(event.usage.input_tokens)}</span>
                              <span className="text-right font-mono">{formatCompactNumber(event.usage.output_tokens)}</span>
                              <span className="text-right font-mono">
                                {formatCompactNumber((event.usage.cache_read_tokens ?? 0) + (event.usage.cache_write_tokens ?? 0))}
                              </span>
                              <span className="text-right font-mono">{event.usage.web_search_count ?? 0}</span>
                              <span className="text-right font-mono font-bold">{formatUsd(event.total_cost_usd)}</span>
                              <span className={`text-[9px] font-semibold ${event.cost_source === 'unknown' ? 'text-[#b42318]' : 'text-muted-ink'}`}>
                                {sourceLabel(event.cost_source)}
                              </span>
                            </button>
                            {expanded && (
                              <div className="border-t border-hairline-soft bg-surface/60 px-4 py-3">
                                <div className="grid gap-3 md:grid-cols-2">
                                  <div>
                                    <div className="text-[9px] font-bold uppercase tracking-[0.1em] text-muted-ink">Line items</div>
                                    <div className="mt-1 space-y-1">
                                      {event.line_items.length === 0 ? (
                                        <div className="text-[10px] text-[#b42318]">Chưa có bảng giá cho model này.</div>
                                      ) : (
                                        event.line_items.map((line, index) => (
                                          <div key={`${line.type}-${index}`} className="flex justify-between gap-3 text-[10px]">
                                            <span className="text-slate-ink">
                                              {line.type} · {line.quantity.toLocaleString('vi-VN')} {line.unit}
                                            </span>
                                            <span className="font-mono text-ink">{formatUsd(line.amount_usd, 6)}</span>
                                          </div>
                                        ))
                                      )}
                                    </div>
                                  </div>
                                  <div className="space-y-1 text-[10px] text-slate-ink">
                                    <div>Platform: <strong>{event.platform}</strong></div>
                                    <div>Status: <strong>{event.status}</strong></div>
                                    {event.question_id && <div>Question: <strong>{event.question_id}</strong></div>}
                                    {event.error_message && <div className="text-[#b42318]">Lỗi: {event.error_message}</div>}
                                    <div>Giá: <strong>{event.pricing_version}</strong></div>
                                  </div>
                                </div>
                              </div>
                            )}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {!loading && report && report.events.length === 0 && (
            <div className="rounded-card border border-hairline bg-surface px-5 py-10 text-center text-sm text-muted-ink">
              Chưa có cost event trong khoảng đã chọn. Chạy một audit mới để bắt đầu track.
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
