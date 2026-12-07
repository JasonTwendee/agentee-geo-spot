import { useEffect, useMemo, useState } from 'react';
import { Download, RefreshCw, Wallet, X } from 'lucide-react';
import { formatUsd } from '../lib/cost';
import type { OrgCostOverview as OrgCostOverviewData } from '../types/cost';

interface OrgCostOverviewProps {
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

function formatDateTime(value: string | null): string {
  if (!value) return '—';
  const date = new Date(value);
  if (!Number.isFinite(date.getTime())) return '—';
  return date.toLocaleString('vi-VN', {
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}

function levelLabel(value?: string): string {
  if (value === 'low') return 'Low';
  if (value === 'medium') return 'Medium';
  if (value === 'high') return 'High';
  return '—';
}

export function OrgCostOverview({ open, onClose }: OrgCostOverviewProps) {
  const [range, setRange] = useState<RangeKey>('30');
  const [report, setReport] = useState<OrgCostOverviewData | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const query = useMemo(() => {
    const params = new URLSearchParams();
    if (range !== 'all') {
      const from = new Date();
      from.setDate(from.getDate() - Number(range));
      params.set('from', from.toISOString());
    }
    return params;
  }, [range]);

  const load = async () => {
    if (!open) return;
    setLoading(true);
    setError(null);
    try {
      const res = await fetch(`/api/costs/overview?${query.toString()}`);
      const text = await res.text();
      const data = text ? JSON.parse(text) : {};
      if (!res.ok) throw new Error(data.error || `HTTP ${res.status}`);
      setReport(data as OrgCostOverviewData);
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

  const totals = report?.totals;
  const exportHref = `/api/costs/overview/export.csv?${query.toString()}`;

  return (
    <div
      className="fixed inset-0 z-50 flex items-stretch justify-center bg-ink/45 p-0 backdrop-blur-[3px] sm:items-center sm:p-5 no-print"
      role="dialog"
      aria-modal="true"
      aria-labelledby="org-costs-title"
      onMouseDown={(event) => {
        if (event.target === event.currentTarget) onClose();
      }}
    >
      <div className="flex max-h-[100dvh] w-full max-w-4xl flex-col overflow-hidden bg-canvas shadow-modal sm:max-h-[90vh] sm:rounded-feature">
        <header className="flex flex-wrap items-start justify-between gap-3 border-b border-hairline px-5 py-4 sm:px-7">
          <div>
            <div className="flex items-center gap-2 text-[11px] font-bold uppercase tracking-[0.14em] text-brand">
              <Wallet className="h-4 w-4" />
              Quản trị tổ chức
            </div>
            <h1
              id="org-costs-title"
              className="mt-1 font-display text-xl font-semibold tracking-tight text-ink"
            >
              Chi phí & đối soát
            </h1>
            <p className="mt-1 max-w-xl text-xs leading-relaxed text-slate-ink">
              Tổng chi phí theo từng lần chạy của tổ chức. Chỉ cần nhìn số tiền mỗi lần chạy,
              không cần token hay model.
            </p>
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => void load()}
              disabled={loading}
              className="ui-btn-secondary px-3 py-2 text-xs"
            >
              <RefreshCw className={`h-3.5 w-3.5 ${loading ? 'animate-spin' : ''}`} />
              <span>Tải lại</span>
            </button>
            <a href={exportHref} className="ui-btn-secondary px-3 py-2 text-xs">
              <Download className="h-3.5 w-3.5" />
              <span>CSV</span>
            </a>
            <button
              type="button"
              onClick={onClose}
              className="ui-icon-btn"
              aria-label="Đóng chi phí"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        </header>

        <div className="min-h-0 flex-1 space-y-4 overflow-y-auto px-5 py-5 sm:px-7">
          {error && (
            <div
              role="alert"
              className="rounded-card border border-coral-light bg-coral-light/35 px-4 py-3 text-sm text-[#600000]"
            >
              {error}
            </div>
          )}

          <div className="flex flex-wrap items-center gap-1 rounded-card border border-hairline bg-surface p-2">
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

          {totals && (
            <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
              <div className="rounded-card border border-hairline bg-brand p-4 text-white">
                <div className="text-[9px] uppercase tracking-[0.12em] text-white/55">
                  Tổng chi phí
                </div>
                <div className="mt-1 font-mono text-2xl font-bold">
                  {formatUsd(totals.cost_usd, 4)}
                </div>
                <div className="mt-1 text-[10px] text-white/55">{totals.calls} call</div>
              </div>
              <div className="rounded-card border border-hairline bg-canvas p-4">
                <div className="text-[9px] uppercase tracking-[0.12em] text-muted-ink">
                  Số lần chạy
                </div>
                <div className="mt-1 font-mono text-2xl font-bold text-ink">{totals.runs}</div>
                <div className="mt-1 text-[10px] text-muted-ink">audit có phát sinh chi phí</div>
              </div>
              <div className="rounded-card border border-hairline bg-canvas p-4">
                <div className="text-[9px] uppercase tracking-[0.12em] text-muted-ink">
                  Trung bình mỗi lần
                </div>
                <div className="mt-1 font-mono text-2xl font-bold text-ink">
                  {formatUsd(totals.average_per_run, 4)}
                </div>
                <div className="mt-1 text-[10px] text-muted-ink">chi phí / lần chạy</div>
              </div>
              <div className="rounded-card border border-hairline bg-canvas p-4">
                <div className="text-[9px] uppercase tracking-[0.12em] text-muted-ink">
                  Lần gần nhất
                </div>
                <div className="mt-1 font-mono text-2xl font-bold text-ink">
                  {formatUsd(totals.last_run_cost, 4)}
                </div>
                <div className="mt-1 text-[10px] text-muted-ink">
                  {formatDateTime(totals.last_run_at)}
                </div>
              </div>
            </div>
          )}

          {report && report.runs.length > 0 && (
            <div className="overflow-hidden rounded-card border border-hairline">
              <div className="border-b border-hairline bg-surface px-4 py-3">
                <div className="text-sm font-semibold text-ink">Chi phí từng lần chạy</div>
                <div className="mt-0.5 text-[10px] text-muted-ink">
                  Dùng để đối soát với từng audit đã tạo.
                </div>
              </div>
              <div className="overflow-x-auto">
                <table className="w-full min-w-[640px] border-collapse text-left text-[11px]">
                  <thead className="bg-canvas text-[9px] uppercase tracking-[0.08em] text-muted-ink">
                    <tr>
                      <th className="px-4 py-2 font-semibold">Lần chạy</th>
                      <th className="px-3 py-2 font-semibold">Mức</th>
                      <th className="px-3 py-2 text-right font-semibold">Số call</th>
                      <th className="px-4 py-2 text-right font-semibold">Chi phí</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-hairline-soft">
                    {report.runs.map((run) => (
                      <tr key={run.audit_id}>
                        <td className="px-4 py-3">
                          <div className="font-semibold text-ink">
                            {run.brand_name || 'Không gắn audit'}
                          </div>
                          <div className="mt-0.5 font-mono text-[9px] text-muted-ink">
                            {formatDateTime(run.last_at)}
                            {run.audit_id !== 'no-audit' ? ` · ${run.audit_id}` : ''}
                          </div>
                        </td>
                        <td className="px-3 py-3 text-slate-ink">{levelLabel(run.audit_level)}</td>
                        <td className="px-3 py-3 text-right font-mono text-slate-ink">
                          {run.calls}
                        </td>
                        <td className="px-4 py-3 text-right font-mono font-bold text-ink">
                          {formatUsd(run.cost_usd, 4)}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {!loading && report && report.runs.length === 0 && (
            <div className="rounded-card border border-hairline bg-surface px-5 py-10 text-center text-sm text-muted-ink">
              Chưa có chi phí trong khoảng đã chọn.
            </div>
          )}

          <p className="text-[10px] leading-relaxed text-muted-ink">
            Màn hình này chỉ hiển thị tổng quan để đối soát. Super admin xem được chi tiết
            model, token, cache và web search trong cùng khoảng thời gian. Số liệu gồm các
            call có báo giá từ provider; không gồm gói OpenCode Go trả theo gói hoặc chi phí
            hạ tầng.
          </p>
        </div>
      </div>
    </div>
  );
}
