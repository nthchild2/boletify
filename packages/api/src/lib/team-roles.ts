/**
 * Organiser team roles (ORG-005), pure part.
 *
 * - owner: the account that created the organiser profile. Everything,
 *   including payouts and the team.
 * - admin: events, sales, promo codes, settings. Not payouts or the team.
 * - door:  check-in and the box office only.
 */

export const MEMBER_ROLES = ['admin', 'door'] as const;
export type MemberRole = (typeof MEMBER_ROLES)[number];
export type OrganiserRole = 'owner' | MemberRole;

/** What a request needs: 'owner' (payouts, team), 'manage' (everything else), 'door'. */
export type OrganiserAction = 'owner' | 'manage' | 'door';

const RANK: Record<OrganiserRole, number> = { door: 0, admin: 1, owner: 2 };
const NEEDS: Record<OrganiserAction, number> = { door: 0, manage: 1, owner: 2 };

export function roleAllows(role: OrganiserRole, action: OrganiserAction): boolean {
  return RANK[role] >= NEEDS[action];
}

export function isMemberRole(value: unknown): value is MemberRole {
  return typeof value === 'string' && (MEMBER_ROLES as readonly string[]).includes(value);
}

export const ROLE_LABEL: Record<OrganiserRole, string> = {
  owner: 'Dueño',
  admin: 'Administrador',
  door: 'Puerta y taquilla',
};
