import { afterAll, beforeAll, expect, test } from 'bun:test';
import { createDb, migrateDb } from '@app/db';

const db = createDb(process.env.DATABASE_URL);

beforeAll(() => migrateDb(process.env.DATABASE_URL));
afterAll(() => db.$client.end());

// The filters of lookups that run per login, per mail or per worker round.
// Without an index Postgres reads the whole table each time, and the table
// grows with every login, delivery and invoice.
const lookups = {
  'login code by address (routes/auth.ts)': `select id from login_codes where email = 'a@example.org'
    and used_at is null and expires_at > now() and attempts < 5`,
  'pace of update mails (lib/updates.ts)': `select id from update_deliveries
    where attempted_at > now() - make_interval(secs => 6) limit 1`,
  'next update mail (lib/updates.ts)': `select id from update_deliveries where status = 'pending'
    and (attempted_at is null or attempted_at < now() - make_interval(secs => 60))
    order by created_at asc limit 1 for update skip locked`,
  'pending payments (lib/payments.ts)': `select id from payments where status = 'pending'
    order by created_at desc limit 100`,
  'payments of an account (routes/payments.ts)': `select id from payments
    where user_id = '00000000-0000-0000-0000-000000000000' order by created_at desc limit 50`,
  'paid products of an account (routes/payments.ts)': `select distinct product from payments
    where user_id = '00000000-0000-0000-0000-000000000000' and status = 'paid'`,
  'passkeys of an account (routes/passkeys.ts)': `select id from passkeys
    where user_id = '00000000-0000-0000-0000-000000000000' order by created_at`,
};

for (const [name, query] of Object.entries(lookups)) {
  test(`regression: ${name} reads an index, not the whole table`, async () => {
    // With sequential scans priced out, the planner only falls back to one when no index fits
    const plan = await db.$client.begin(async (tx) => {
      await tx`set local enable_seqscan = off`;
      return tx.unsafe(`explain ${query}`);
    });
    const text = plan.map((row) => String(row['QUERY PLAN'])).join('\n');
    expect(text).not.toContain('Seq Scan');
  });
}
