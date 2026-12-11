/** Organiser lookups shared by the organiser-only features. */

import { and, asc, eq, ne, sql, type SQL } from 'drizzle-orm';
import { db, events, organiserMembers, organiserProfiles } from '@boletify/db';
import { roleAllows, type OrganiserAction, type OrganiserRole } from './team-roles';

export type OrganiserAccess = { organiserId: number; role: OrganiserRole };

/** The organiser this user works for, as owner or as a team member. */
export async function getOrganiserAccess(userId: number): Promise<OrganiserAccess | null> {
  const [owned] = await db
    .select({ id: organiserProfiles.id })
    .from(organiserProfiles)
    .where(eq(organiserProfiles.userId, userId))
    .limit(1);
  if (owned) return { organiserId: owned.id, role: 'owner' };

  const [member] = await db
    .select({ organiserId: organiserMembers.organiserId, role: organiserMembers.role })
    .from(organiserMembers)
    .where(eq(organiserMembers.userId, userId))
    .orderBy(asc(organiserMembers.id))
    .limit(1);
  if (!member) return null;
  return { organiserId: member.organiserId, role: member.role === 'admin' ? 'admin' : 'door' };
}

/**
 * The organiser profile id for a user, or null if they aren't an organiser
 * or their role doesn't allow `action` (default: managing events and sales).
 */
export async function getOrganiserId(userId: number, action: OrganiserAction = 'manage'): Promise<number | null> {
  const access = await getOrganiserAccess(userId);
  return access && roleAllows(access.role, action) ? access.organiserId : null;
}

/** WHERE condition on organiser_profiles for the profile this user may act on. */
export async function organiserProfileCondition(userId: number, action: OrganiserAction = 'manage'): Promise<SQL> {
  const id = await getOrganiserId(userId, action);
  return id === null ? sql`false` : eq(organiserProfiles.id, id);
}

/** The event if it belongs to this organiser and isn't deleted. */
export async function getOrganiserEvent(organiserId: number, eventId: number) {
  const [event] = await db
    .select()
    .from(events)
    .where(and(eq(events.id, eventId), eq(events.organiserId, organiserId), ne(events.status, 'deleted')))
    .limit(1);
  return event ?? null;
}
