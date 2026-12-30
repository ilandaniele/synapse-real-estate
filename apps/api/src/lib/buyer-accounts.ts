import { sql } from "drizzle-orm";
import { buyers, type Db } from "@synapse/db";
import type { BuyerAccount } from "./buyer-auth";
import type { GoogleProfile } from "./google";

export const accountColumns = { id: buyers.id, email: buyers.email, name: buyers.name };

/**
 * The account of a Google user, created on first sign-in. Anyone can register an email they do not own, so an
 * account whose email was never verified loses the password and the sessions it had before Google proved the owner.
 */
export async function googleBuyerAccount(db: Db, profile: GoogleProfile): Promise<BuyerAccount> {
  const now = new Date();
  const nowSql = sql`${now.toISOString()}::timestamptz`;
  const unverified = sql`${buyers.emailVerifiedAt} is null`;
  const [account] = await db
    .insert(buyers)
    .values({ email: profile.email, name: profile.name ?? profile.email.split("@")[0]!, emailVerifiedAt: now })
    .onConflictDoUpdate({
      target: buyers.email,
      set: {
        updatedAt: now,
        passwordHash: sql`case when ${unverified} then null else ${buyers.passwordHash} end`,
        sessionsValidAfter: sql`case when ${unverified} then ${nowSql} else ${buyers.sessionsValidAfter} end`,
        emailVerifiedAt: sql`coalesce(${buyers.emailVerifiedAt}, ${nowSql})`,
      },
    })
    .returning(accountColumns);
  return account!;
}
