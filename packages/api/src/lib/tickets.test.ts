import { beforeEach, describe, expect, it, vi } from 'vitest';

/**
 * A stand-in for the Drizzle client: every query, whatever its shape,
 * resolves to the next queued result, and we count how many ran.
 */
const fake = vi.hoisted(() => {
  const results: unknown[][] = [];
  const calls: string[] = [];
  const chain = (): unknown =>
    new Proxy(() => {}, {
      get(_target, prop) {
        if (prop === 'then') {
          const result = results.shift() ?? [];
          return (resolve: (v: unknown) => void, reject: (e: unknown) => void) =>
            Promise.resolve(result).then(resolve, reject);
        }
        return () => chain();
      },
    });
  const db = new Proxy(
    {},
    {
      get(_target, prop) {
        return () => {
          calls.push(String(prop));
          return chain();
        };
      },
    },
  );
  return { db, results, calls };
});

vi.mock('@boletify/db', async () => ({ ...(await import('@boletify/db/schema')), db: fake.db }));

const { listOrdersForAccount, consumeEmailVerificationToken, consumeTicketAccessToken } = await import('./tickets');

beforeEach(() => {
  fake.results.length = 0;
  fake.calls.length = 0;
});

describe('listOrdersForAccount (native GET /api/tickets)', () => {
  it('returns no orders, and never looks them up, while the email is unverified', async () => {
    fake.results.push([{ email: 'buyer@example.com', emailVerified: null }]);
    expect(await listOrdersForAccount(7)).toEqual({ email: 'buyer@example.com', emailVerified: false, orders: [] });
    expect(fake.calls).toEqual(['select']); // only the user lookup
  });

  it('looks up orders by email once the account is verified', async () => {
    fake.results.push([{ email: 'buyer@example.com', emailVerified: new Date() }], []);
    expect(await listOrdersForAccount(7)).toEqual({ email: 'buyer@example.com', emailVerified: true, orders: [] });
    expect(fake.calls).toEqual(['select', 'select']);
  });

  it('returns null for an unknown user or a bad id', async () => {
    fake.results.push([]);
    expect(await listOrdersForAccount(7)).toBeNull();
    expect(await listOrdersForAccount(0)).toBeNull();
    expect(fake.calls).toEqual(['select']);
  });
});

describe('one-time links', () => {
  const future = new Date(Date.now() + 60_000);
  const past = new Date(Date.now() - 60_000);

  it('verifies the account a verification link was issued for', async () => {
    fake.results.push([{ identifier: 'verify-email:7:buyer@example.com', expires: future }], [{ id: 7 }]);
    expect(await consumeEmailVerificationToken('secret')).toBe(true);
    expect(fake.calls).toEqual(['delete', 'update']);
  });

  it('does not verify when the account no longer has that email', async () => {
    fake.results.push([{ identifier: 'verify-email:7:buyer@example.com', expires: future }], []);
    expect(await consumeEmailVerificationToken('secret')).toBe(false);
  });

  it('rejects expired, unknown and wrong-purpose verification links without touching users', async () => {
    fake.results.push([{ identifier: 'verify-email:7:buyer@example.com', expires: past }]);
    expect(await consumeEmailVerificationToken('secret')).toBe(false);
    fake.results.push([]);
    expect(await consumeEmailVerificationToken('secret')).toBe(false);
    fake.results.push([{ identifier: 'tickets:buyer@example.com', expires: future }]);
    expect(await consumeEmailVerificationToken('secret')).toBe(false);
    expect(await consumeEmailVerificationToken('')).toBe(false);
    expect(fake.calls).toEqual(['delete', 'delete', 'delete']);
  });

  it('still redeems guest magic links, and only as guest links', async () => {
    fake.results.push([{ identifier: 'tickets:guest@example.com', expires: future }]);
    expect(await consumeTicketAccessToken('secret')).toBe('guest@example.com');
    fake.results.push([{ identifier: 'verify-email:7:buyer@example.com', expires: future }]);
    expect(await consumeTicketAccessToken('secret')).toBeNull();
  });
});
