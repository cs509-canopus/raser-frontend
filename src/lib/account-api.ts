import type { AccountRole } from "./auth/role";
import { request, type Result } from "./request";

export interface Account {
  role: AccountRole;
  name: string | null;
  email: string | null;
}

// Set up account

interface SetupAccountArgs {
  role: AccountRole;
  email: string;
  name?: string;
}

/**
 * Records the signed-in user's role, name, and email in our database. Called
 * on the first login after sign-up. Safe to call again.
 */
export async function setupAccount(
  args: SetupAccountArgs,
): Promise<Result<Account>> {
  return request<Account>("POST", "/account/setup", { body: args });
}

// Get account access

/**
 * The signed-in user's role, name, and email. 404 if the account was never
 * set up.
 */
export async function getAccountAccess(): Promise<Result<Account>> {
  return request<Account>("GET", "/account/access");
}
