/**
 * Organiser team (ORG-005): the owner adds people who already have a
 * Boletify account, as admin or door staff (see team-roles.ts).
 */

import { and, asc, eq } from 'drizzle-orm';
import { db, organiserMembers, organiserProfiles, users } from '@boletify/db';
import { getOrganiserAccess } from './organiser';
import { isMemberRole, roleAllows, type MemberRole, type OrganiserRole } from './team-roles';

export class TeamError extends Error {
  constructor(
    public code: 'NOT_FOUND' | 'FORBIDDEN' | 'CONFLICT' | 'BAD_REQUEST',
    message: string,
  ) {
    super(message);
    this.name = 'TeamError';
  }
}

export type TeamMember = { id: number | null; name: string | null; email: string; role: OrganiserRole };

async function requireOwner(userId: number): Promise<number> {
  const access = await getOrganiserAccess(userId);
  if (!access) throw new TeamError('NOT_FOUND', 'No tienes un perfil de organizador');
  if (!roleAllows(access.role, 'owner')) {
    throw new TeamError('FORBIDDEN', 'Solo el dueño de la cuenta administra el equipo.');
  }
  return access.organiserId;
}

/** Everyone on the team, owner first. Any team member can see it. */
export async function listTeam(userId: number): Promise<{ myRole: OrganiserRole; members: TeamMember[] }> {
  const access = await getOrganiserAccess(userId);
  if (!access) throw new TeamError('NOT_FOUND', 'No tienes un perfil de organizador');

  const [owner] = await db
    .select({ name: users.name, email: users.email })
    .from(organiserProfiles)
    .innerJoin(users, eq(users.id, organiserProfiles.userId))
    .where(eq(organiserProfiles.id, access.organiserId))
    .limit(1);

  const rows = await db
    .select({ id: organiserMembers.id, role: organiserMembers.role, name: users.name, email: users.email })
    .from(organiserMembers)
    .innerJoin(users, eq(users.id, organiserMembers.userId))
    .where(eq(organiserMembers.organiserId, access.organiserId))
    .orderBy(asc(organiserMembers.id));

  const members: TeamMember[] = [];
  if (owner) members.push({ id: null, name: owner.name, email: owner.email, role: 'owner' });
  for (const r of rows) members.push({ id: r.id, name: r.name, email: r.email, role: r.role === 'admin' ? 'admin' : 'door' });
  return { myRole: access.role, members };
}

export async function addTeamMember(userId: number, rawEmail: string, role: MemberRole | string): Promise<void> {
  const organiserId = await requireOwner(userId);
  if (!isMemberRole(role)) throw new TeamError('BAD_REQUEST', 'Elige un rol válido.');
  const email = rawEmail.trim().toLowerCase();

  const [person] = await db.select({ id: users.id }).from(users).where(eq(users.email, email)).limit(1);
  if (!person) {
    throw new TeamError('NOT_FOUND', 'Esa persona necesita crear su cuenta en Boletify primero, con ese correo.');
  }
  if (person.id === userId) throw new TeamError('CONFLICT', 'Ya eres el dueño de la cuenta.');

  // One organiser per person for now: an owner or someone already on a team can't join another.
  const existing = await getOrganiserAccess(person.id);
  if (existing?.organiserId === organiserId) throw new TeamError('CONFLICT', 'Esa persona ya está en tu equipo.');
  if (existing) throw new TeamError('CONFLICT', 'Esa persona ya trabaja con otro organizador en Boletify.');

  await db.insert(organiserMembers).values({ organiserId, userId: person.id, role });
}

export async function updateTeamMember(userId: number, memberId: number, role: MemberRole | string): Promise<void> {
  const organiserId = await requireOwner(userId);
  if (!isMemberRole(role)) throw new TeamError('BAD_REQUEST', 'Elige un rol válido.');
  const updated = await db
    .update(organiserMembers)
    .set({ role })
    .where(and(eq(organiserMembers.id, memberId), eq(organiserMembers.organiserId, organiserId)))
    .returning({ id: organiserMembers.id });
  if (updated.length === 0) throw new TeamError('NOT_FOUND', 'Esa persona no está en tu equipo.');
}

export async function removeTeamMember(userId: number, memberId: number): Promise<void> {
  const organiserId = await requireOwner(userId);
  const removed = await db
    .delete(organiserMembers)
    .where(and(eq(organiserMembers.id, memberId), eq(organiserMembers.organiserId, organiserId)))
    .returning({ id: organiserMembers.id });
  if (removed.length === 0) throw new TeamError('NOT_FOUND', 'Esa persona no está en tu equipo.');
}
