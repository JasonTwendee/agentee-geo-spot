export type OrgRole = 'org_admin' | 'org_member';

export interface SessionUser {
  sub: string;
  email: string;
  name: string;
  org_id: string;
  org_role: OrgRole;
  is_super_admin: boolean;
}

export interface OrganizationSummary {
  id: string;
  name: string;
  slug: string;
  created_at?: string;
}

export interface MeResponse {
  user: SessionUser;
  organization: OrganizationSummary | null;
}

export interface AdminMember {
  id: string;
  org_id: string;
  email: string;
  name: string;
  role: OrgRole;
  status: 'active' | 'disabled';
  keycloak_sub?: string;
  created_at: string;
}
