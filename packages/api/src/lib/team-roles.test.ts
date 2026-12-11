import { describe, expect, it } from 'vitest';
import { isMemberRole, roleAllows } from './team-roles';

describe('roleAllows', () => {
  it('owner can do everything', () => {
    expect(roleAllows('owner', 'owner')).toBe(true);
    expect(roleAllows('owner', 'manage')).toBe(true);
    expect(roleAllows('owner', 'door')).toBe(true);
  });

  it('admin manages events but not payouts or the team', () => {
    expect(roleAllows('admin', 'manage')).toBe(true);
    expect(roleAllows('admin', 'door')).toBe(true);
    expect(roleAllows('admin', 'owner')).toBe(false);
  });

  it('door staff only get the door', () => {
    expect(roleAllows('door', 'door')).toBe(true);
    expect(roleAllows('door', 'manage')).toBe(false);
    expect(roleAllows('door', 'owner')).toBe(false);
  });
});

describe('isMemberRole', () => {
  it('accepts only roles that can be given to a member', () => {
    expect(isMemberRole('admin')).toBe(true);
    expect(isMemberRole('door')).toBe(true);
    expect(isMemberRole('owner')).toBe(false);
    expect(isMemberRole('buyer')).toBe(false);
    expect(isMemberRole(undefined)).toBe(false);
  });
});
