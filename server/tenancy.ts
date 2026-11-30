export function auditOrgId(run: { org_id?: string }): string {
  return run.org_id ?? process.env.DEFAULT_ORG_ID?.trim() ?? 'twendee';
}

export function canAccessAudit(
  run: { org_id?: string } | null | undefined,
  orgId: string | null | undefined
): boolean {
  if (!run || !orgId) return false;
  return auditOrgId(run) === orgId;
}
