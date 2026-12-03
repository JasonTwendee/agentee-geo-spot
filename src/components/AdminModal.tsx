import { useEffect, useState, type FormEvent } from 'react';
import {
  ArrowRightLeft,
  Building2,
  KeyRound,
  Loader2,
  Plus,
  RefreshCw,
  Shield,
  UserPlus,
  Users,
  X,
} from 'lucide-react';
import { BrandMark } from './BrandMark';
import { appPath } from '../lib/api';
import type { AdminMember, MeResponse, OrganizationSummary } from '../types/auth';

interface AdminModalProps {
  open: boolean;
  me: MeResponse;
  onClose: () => void;
}

interface OrgFormState {
  name: string;
  slug: string;
  admin_email: string;
  admin_name: string;
  temp_password: string;
}

interface UserFormState {
  email: string;
  name: string;
  role: 'org_admin' | 'org_member';
  temp_password: string;
}

const EMPTY_ORG_FORM: OrgFormState = {
  name: '',
  slug: '',
  admin_email: '',
  admin_name: '',
  temp_password: '',
};

const EMPTY_USER_FORM: UserFormState = {
  email: '',
  name: '',
  role: 'org_member',
  temp_password: '',
};

async function adminApi<T>(url: string, init?: RequestInit): Promise<T> {
  const res = await fetch(url, {
    ...init,
    headers: {
      'Content-Type': 'application/json',
      ...(init?.headers ?? {}),
    },
  });
  const text = await res.text();
  let data: unknown = {};
  try {
    data = text ? JSON.parse(text) : {};
  } catch {
    data = {};
  }
  if (!res.ok) {
    const message =
      data && typeof data === 'object' && 'error' in data
        ? String((data as { error?: unknown }).error)
        : `Yêu cầu thất bại (HTTP ${res.status}).`;
    throw new Error(message);
  }
  return data as T;
}

function roleLabel(role: AdminMember['role']): string {
  return role === 'org_admin' ? 'Quản trị tổ chức' : 'Thành viên';
}

export function AdminModal({ open, me, onClose }: AdminModalProps) {
  const [orgs, setOrgs] = useState<OrganizationSummary[]>([]);
  const [selectedOrgId, setSelectedOrgId] = useState(me.user.org_id);
  const [members, setMembers] = useState<AdminMember[]>([]);
  const [loading, setLoading] = useState(false);
  const [busy, setBusy] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [showOrgForm, setShowOrgForm] = useState(false);
  const [orgForm, setOrgForm] = useState<OrgFormState>(EMPTY_ORG_FORM);
  const [userForm, setUserForm] = useState<UserFormState>(EMPTY_USER_FORM);

  const isSuper = me.user.is_super_admin;
  const selectedOrg = orgs.find((org) => org.id === selectedOrgId) ?? null;

  useEffect(() => {
    if (!open) return;
    setSelectedOrgId(me.user.org_id);
    setError(null);
    setNotice(null);
    setOrgForm(EMPTY_ORG_FORM);
    setUserForm(EMPTY_USER_FORM);
    setShowOrgForm(false);
  }, [open, me.user.org_id]);

  useEffect(() => {
    if (!open || !isSuper) return;
    let cancelled = false;
    void (async () => {
      try {
        const data = await adminApi<{ organizations: OrganizationSummary[] }>('/api/admin/orgs');
        if (cancelled) return;
        setOrgs(data.organizations ?? []);
      } catch (err) {
        if (!cancelled) setError(err instanceof Error ? err.message : 'Không tải được tổ chức.');
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [open, isSuper]);

  useEffect(() => {
    if (!open) return;
    let cancelled = false;
    setLoading(true);
    setError(null);
    void (async () => {
      try {
        const query = isSuper ? `?org_id=${encodeURIComponent(selectedOrgId)}` : '';
        const data = await adminApi<{ organization: OrganizationSummary; members: AdminMember[] }>(
          `/api/admin/users${query}`
        );
        if (cancelled) return;
        setMembers(data.members ?? []);
        if (!isSuper) {
          setOrgs([data.organization]);
        }
      } catch (err) {
        if (!cancelled) setError(err instanceof Error ? err.message : 'Không tải được thành viên.');
      } finally {
        if (!cancelled) setLoading(false);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [open, isSuper, selectedOrgId]);

  if (!open) return null;

  const refreshMembers = async () => {
    const query = isSuper ? `?org_id=${encodeURIComponent(selectedOrgId)}` : '';
    const data = await adminApi<{ organization: OrganizationSummary; members: AdminMember[] }>(
      `/api/admin/users${query}`
    );
    setMembers(data.members ?? []);
  };

  const refreshOrgs = async () => {
    const data = await adminApi<{ organizations: OrganizationSummary[] }>('/api/admin/orgs');
    setOrgs(data.organizations ?? []);
  };

  const handleCreateOrg = async (event: FormEvent) => {
    event.preventDefault();
    setBusy('org');
    setError(null);
    setNotice(null);
    try {
      const data = await adminApi<{ organization: OrganizationSummary }>('/api/admin/orgs', {
        method: 'POST',
        body: JSON.stringify(orgForm),
      });
      setOrgForm(EMPTY_ORG_FORM);
      setShowOrgForm(false);
      await refreshOrgs();
      setSelectedOrgId(data.organization.id);
      setNotice(`Đã tạo tổ chức ${data.organization.name}.`);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Không tạo được tổ chức.');
    } finally {
      setBusy(null);
    }
  };

  const handleCreateUser = async (event: FormEvent) => {
    event.preventDefault();
    setBusy('user');
    setError(null);
    setNotice(null);
    try {
      await adminApi('/api/admin/users', {
        method: 'POST',
        body: JSON.stringify({ ...userForm, org_id: selectedOrgId }),
      });
      setUserForm(EMPTY_USER_FORM);
      await refreshMembers();
      setNotice('Đã tạo tài khoản. Người dùng sẽ phải đổi mật khẩu ở lần đăng nhập đầu.');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Không tạo được tài khoản.');
    } finally {
      setBusy(null);
    }
  };

  const handleToggleStatus = async (member: AdminMember) => {
    setBusy(member.id);
    setError(null);
    setNotice(null);
    try {
      await adminApi(`/api/admin/users/${encodeURIComponent(member.id)}`, {
        method: 'PATCH',
        body: JSON.stringify({ status: member.status === 'active' ? 'disabled' : 'active' }),
      });
      await refreshMembers();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Không cập nhật được trạng thái.');
    } finally {
      setBusy(null);
    }
  };

  const handleResetPassword = async (member: AdminMember) => {
    const password = window.prompt(
      `Mật khẩu tạm mới cho ${member.email} (tối thiểu 8 ký tự):`
    );
    if (!password) return;
    setBusy(`pw-${member.id}`);
    setError(null);
    setNotice(null);
    try {
      await adminApi(`/api/admin/users/${encodeURIComponent(member.id)}/reset-password`, {
        method: 'POST',
        body: JSON.stringify({ password }),
      });
      setNotice('Đã đặt lại mật khẩu tạm. Người dùng phải đổi ở lần đăng nhập tiếp theo.');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Không đặt lại được mật khẩu.');
    } finally {
      setBusy(null);
    }
  };

  const handleSwitchWorkspace = async () => {
    setBusy('switch');
    setError(null);
    try {
      await adminApi('/api/me/org', {
        method: 'POST',
        body: JSON.stringify({ org_id: selectedOrgId }),
      });
      window.location.href = appPath();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Không chuyển được workspace.');
      setBusy(null);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-stretch justify-center bg-ink/45 p-0 backdrop-blur-[3px] sm:items-center sm:p-5 no-print"
      role="dialog"
      aria-modal="true"
      aria-labelledby="admin-title"
      onMouseDown={(event) => {
        if (event.target === event.currentTarget) onClose();
      }}
    >
      <div className="flex max-h-[100dvh] w-full max-w-5xl flex-col overflow-hidden bg-canvas shadow-modal sm:max-h-[92vh] sm:rounded-feature lg:grid lg:grid-cols-[0.78fr_1.22fr]">
        <aside className="relative hidden flex-col overflow-hidden bg-brand p-7 text-white lg:flex">
          <div className="pointer-events-none absolute -right-20 -top-24 h-64 w-64 rounded-full bg-brand-yellow/20 blur-3xl" />
          <div className="relative flex items-center gap-3">
            <BrandMark size={40} />
            <div>
              <div className="font-display text-[15px] font-bold">GEOSpot</div>
              <div className="text-[9px] font-semibold uppercase tracking-[0.16em] text-white/55">
                Quản trị
              </div>
            </div>
          </div>

          <div className="relative mt-8">
            <div className="flex items-center gap-2 text-[11px] font-semibold uppercase tracking-[0.14em] text-white/55">
              <Building2 className="h-3.5 w-3.5" />
              Tổ chức
            </div>
            <div className="mt-3 space-y-1.5">
              {(isSuper ? orgs : selectedOrg ? [selectedOrg] : []).map((org) => {
                const active = org.id === selectedOrgId;
                return (
                  <button
                    key={org.id}
                    type="button"
                    onClick={() => isSuper && setSelectedOrgId(org.id)}
                    className={`flex w-full items-center justify-between gap-2 rounded-card border px-3 py-2.5 text-left transition-colors ${
                      active
                        ? 'border-brand-yellow/60 bg-white/15'
                        : 'border-white/10 bg-white/5 hover:bg-white/10'
                    } ${isSuper ? '' : 'cursor-default'}`}
                  >
                    <span className="min-w-0">
                      <span className="block truncate text-[13px] font-semibold">{org.name}</span>
                      <span className="block truncate text-[10px] text-white/50">{org.slug}</span>
                    </span>
                    {active && (
                      <span className="rounded-pill bg-brand-yellow px-2 py-0.5 text-[9px] font-bold uppercase tracking-[0.08em] text-brand-dark">
                        Đang chọn
                      </span>
                    )}
                  </button>
                );
              })}
            </div>
            {isSuper && (
              <button
                type="button"
                onClick={() => setShowOrgForm((current) => !current)}
                className="mt-3 inline-flex items-center gap-1.5 rounded-pill border border-white/20 bg-white/10 px-3 py-1.5 text-[11px] font-semibold text-white/85 hover:bg-white/15"
              >
                <Plus className="h-3.5 w-3.5" />
                Tạo tổ chức
              </button>
            )}
          </div>

          <div className="relative mt-auto space-y-2 border-t border-white/10 pt-4 text-[11px] text-white/55">
            <div className="flex items-center gap-2">
              <Shield className="h-3.5 w-3.5 text-brand-yellow" />
              {isSuper ? 'Super admin — quản lý mọi tổ chức' : 'Quản trị tổ chức của bạn'}
            </div>
            <div className="truncate">{me.user.email}</div>
          </div>
        </aside>

        <div className="flex min-h-0 flex-1 flex-col">
          <div className="flex items-start justify-between border-b border-hairline px-5 py-4 sm:px-7">
            <div>
              <div className="flex items-center gap-2 lg:hidden">
                <BrandMark size={30} />
                <span className="font-display text-sm font-bold text-ink">GEOSpot</span>
              </div>
              <h1 id="admin-title" className="mt-2 font-display text-xl font-semibold tracking-tight text-ink lg:mt-0">
                Quản trị tổ chức
              </h1>
              <p className="mt-1 text-xs text-slate-ink">
                {selectedOrg ? selectedOrg.name : 'Chọn tổ chức'} · {members.length} thành viên
              </p>
            </div>
            <button type="button" onClick={onClose} className="ui-icon-btn" aria-label="Đóng quản trị">
              <X className="h-4 w-4" />
            </button>
          </div>

          <div className="min-h-0 flex-1 space-y-5 overflow-y-auto px-5 py-5 sm:px-7">
            {error && (
              <div role="alert" className="rounded-card border border-coral-light bg-coral-light/35 px-4 py-3 text-sm text-[#600000]">
                {error}
              </div>
            )}
            {notice && (
              <div className="rounded-card border border-success/30 bg-success/10 px-4 py-3 text-sm text-success">
                {notice}
              </div>
            )}

            {isSuper && selectedOrgId !== me.user.org_id && (
              <div className="flex flex-wrap items-center justify-between gap-3 rounded-card border border-hairline bg-surface px-4 py-3 text-sm text-slate-ink">
                <span>
                  Bạn đang quản lý <strong>{selectedOrg?.name}</strong> nhưng workspace hiện tại là{' '}
                  <strong>{me.organization?.name ?? me.user.org_id}</strong>.
                </span>
                <button
                  type="button"
                  onClick={handleSwitchWorkspace}
                  disabled={busy === 'switch'}
                  className="ui-btn-secondary px-3 py-1.5 text-xs"
                >
                  <ArrowRightLeft className="h-3.5 w-3.5" />
                  Chuyển workspace
                </button>
              </div>
            )}

            {isSuper && showOrgForm && (
              <form onSubmit={handleCreateOrg} className="rounded-card border border-hairline bg-surface p-4">
                <div className="mb-3 flex items-center gap-2 text-sm font-semibold text-ink">
                  <Building2 className="h-4 w-4 text-brand" />
                  Tổ chức mới
                </div>
                <div className="grid gap-3 sm:grid-cols-2">
                  <input
                    className="ui-input"
                    placeholder="Tên tổ chức *"
                    value={orgForm.name}
                    onChange={(event) => setOrgForm({ ...orgForm, name: event.target.value })}
                    required
                  />
                  <input
                    className="ui-input"
                    placeholder="Slug (vd: acme)"
                    value={orgForm.slug}
                    onChange={(event) => setOrgForm({ ...orgForm, slug: event.target.value })}
                  />
                  <input
                    className="ui-input"
                    type="email"
                    placeholder="Email admin tổ chức *"
                    value={orgForm.admin_email}
                    onChange={(event) => setOrgForm({ ...orgForm, admin_email: event.target.value })}
                    required
                  />
                  <input
                    className="ui-input"
                    placeholder="Tên admin"
                    value={orgForm.admin_name}
                    onChange={(event) => setOrgForm({ ...orgForm, admin_name: event.target.value })}
                  />
                  <input
                    className="ui-input sm:col-span-2"
                    type="password"
                    placeholder="Mật khẩu tạm * (tối thiểu 8 ký tự)"
                    value={orgForm.temp_password}
                    onChange={(event) => setOrgForm({ ...orgForm, temp_password: event.target.value })}
                    required
                  />
                </div>
                <div className="mt-3 flex justify-end">
                  <button type="submit" disabled={busy === 'org'} className="ui-btn-primary px-3.5 py-2 text-xs">
                    {busy === 'org' ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Plus className="h-3.5 w-3.5" />}
                    Tạo tổ chức + admin
                  </button>
                </div>
              </form>
            )}

            <div className="rounded-card border border-hairline bg-surface p-4">
              <div className="mb-3 flex items-center justify-between gap-3">
                <div className="flex items-center gap-2 text-sm font-semibold text-ink">
                  <Users className="h-4 w-4 text-brand" />
                  Thành viên
                </div>
                <button
                  type="button"
                  onClick={() => void refreshMembers()}
                  disabled={loading}
                  className="ui-btn-ghost px-2.5 py-1.5 text-xs"
                >
                  <RefreshCw className={`h-3.5 w-3.5 ${loading ? 'animate-spin' : ''}`} />
                  Làm mới
                </button>
              </div>

              {loading ? (
                <div className="flex items-center gap-2 py-6 text-sm text-slate-ink">
                  <Loader2 className="h-4 w-4 animate-spin" />
                  Đang tải thành viên...
                </div>
              ) : members.length === 0 ? (
                <div className="py-6 text-sm text-slate-ink">Chưa có thành viên.</div>
              ) : (
                <div className="divide-y divide-hairline">
                  {members.map((member) => (
                    <div key={member.id} className="flex flex-wrap items-center justify-between gap-2 py-3">
                      <div className="min-w-0">
                        <div className="truncate text-[13px] font-semibold text-ink">{member.name || member.email}</div>
                        <div className="truncate text-[11px] text-muted-ink">{member.email}</div>
                        <div className="mt-1 flex flex-wrap items-center gap-1.5">
                          <span className="rounded-pill bg-teal-light px-2 py-0.5 text-[9px] font-bold uppercase tracking-[0.08em] text-brand-dark">
                            {roleLabel(member.role)}
                          </span>
                          <span
                            className={`rounded-pill px-2 py-0.5 text-[9px] font-bold uppercase tracking-[0.08em] ${
                              member.status === 'active'
                                ? 'bg-success/10 text-success'
                                : 'bg-coral-light text-[#600000]'
                            }`}
                          >
                            {member.status === 'active' ? 'Hoạt động' : 'Đã khóa'}
                          </span>
                        </div>
                      </div>
                      <div className="flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => void handleResetPassword(member)}
                          disabled={busy === `pw-${member.id}`}
                          className="ui-btn-ghost px-2 py-1.5 text-[11px]"
                        >
                          <KeyRound className="h-3.5 w-3.5" />
                          Mật khẩu
                        </button>
                        <button
                          type="button"
                          onClick={() => void handleToggleStatus(member)}
                          disabled={busy === member.id}
                          className="ui-btn-ghost px-2 py-1.5 text-[11px]"
                        >
                          {busy === member.id ? (
                            <Loader2 className="h-3.5 w-3.5 animate-spin" />
                          ) : (
                            <Shield className="h-3.5 w-3.5" />
                          )}
                          {member.status === 'active' ? 'Khóa' : 'Mở'}
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>

            <form onSubmit={handleCreateUser} className="rounded-card border border-hairline bg-canvas p-4">
              <div className="mb-3 flex items-center gap-2 text-sm font-semibold text-ink">
                <UserPlus className="h-4 w-4 text-brand" />
                Thêm tài khoản
              </div>
              <div className="grid gap-3 sm:grid-cols-2">
                <input
                  className="ui-input"
                  type="email"
                  placeholder="Email *"
                  value={userForm.email}
                  onChange={(event) => setUserForm({ ...userForm, email: event.target.value })}
                  required
                />
                <input
                  className="ui-input"
                  placeholder="Tên hiển thị"
                  value={userForm.name}
                  onChange={(event) => setUserForm({ ...userForm, name: event.target.value })}
                />
                <select
                  className="ui-input"
                  value={userForm.role}
                  onChange={(event) =>
                    setUserForm({ ...userForm, role: event.target.value as UserFormState['role'] })
                  }
                >
                  <option value="org_member">Thành viên</option>
                  {isSuper && <option value="org_admin">Quản trị tổ chức</option>}
                </select>
                <input
                  className="ui-input"
                  type="password"
                  placeholder="Mật khẩu tạm * (tối thiểu 8 ký tự)"
                  value={userForm.temp_password}
                  onChange={(event) => setUserForm({ ...userForm, temp_password: event.target.value })}
                  required
                />
              </div>
              <div className="mt-3 flex items-center justify-between gap-3">
                <p className="text-[10px] leading-relaxed text-muted-ink">
                  Người dùng bắt buộc đổi mật khẩu ở lần đăng nhập đầu.
                </p>
                <button type="submit" disabled={busy === 'user'} className="ui-btn-primary px-3.5 py-2 text-xs">
                  {busy === 'user' ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <UserPlus className="h-3.5 w-3.5" />}
                  Tạo tài khoản
                </button>
              </div>
            </form>
          </div>
        </div>
      </div>
    </div>
  );
}
