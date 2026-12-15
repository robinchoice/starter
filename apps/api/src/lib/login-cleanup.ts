import type { Database } from '@app/db';
import { loginCodes, magicLinks, rateLimits, sessions } from '@app/db/schema';
import { lt, sql } from 'drizzle-orm';

// Claim one cleanup per 24 hours across workers. A rollback also releases the claim.
export async function cleanupLogins(db: Database) {
  await db.transaction(async (tx) => {
    const resetAt = sql`now() + interval '24 hours'`;
    const [claim] = await tx
      .insert(rateLimits)
      .values({ key: 'worker:cleanup-logins', count: 1, resetAt })
      .onConflictDoUpdate({
        target: rateLimits.key,
        set: { resetAt },
        setWhere: sql`${rateLimits.resetAt} <= now()`,
      })
      .returning();
    if (!claim) return;

    const cutoff = sql`now() - interval '24 hours'`;
    await tx.delete(magicLinks).where(lt(magicLinks.expiresAt, cutoff));
    await tx.delete(loginCodes).where(lt(loginCodes.expiresAt, cutoff));
    await tx.delete(sessions).where(lt(sessions.expiresAt, cutoff));
  });
}
