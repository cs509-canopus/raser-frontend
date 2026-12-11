import { signUp, type SignUpInput } from "aws-amplify/auth";

/**
 * The role a user picks when they sign up. It's stored in our database (not
 * Cognito) by POST /account/setup, which gives the user a row in the matching
 * table (journal_designers or rubric_designers).
 */
export const ROLES = {
  journal_designer: "Journal editor",
  rubric_designer: "Rubric designer",
} as const;

export type AccountRole = keyof typeof ROLES;

export function isAccountRole(value: unknown): value is AccountRole {
  return typeof value === "string" && value in ROLES;
}

/**
 * Names of the extra sign-up form fields. They're named like Cognito custom
 * attributes so Amplify's Authenticator passes them through to handleSignUp,
 * which strips them before calling Cognito (the pool doesn't have them).
 */
export const ROLE_FIELD = "custom:role";
export const NAME_FIELD = "custom:name";

/** What the user entered at sign-up, waiting to be sent to /account/setup. */
export interface PendingSetup {
  role: AccountRole;
  name?: string;
}

const STORAGE_PREFIX = "raser.pendingSetup.";

function storageKey(email: string) {
  return STORAGE_PREFIX + email.trim().toLowerCase();
}

/**
 * Remember the sign-up details until the user's first login. Sign-up and that
 * login are split by the email code step, so they have to be kept somewhere.
 */
export function savePendingSetup(email: string, setup: PendingSetup) {
  if (typeof window === "undefined") return;
  try {
    localStorage.setItem(storageKey(email), JSON.stringify(setup));
  } catch {
    // storage blocked/full: setup just won't happen on this browser
  }
}

export function getPendingSetup(email: string): PendingSetup | null {
  if (typeof window === "undefined") return null;
  try {
    const raw = localStorage.getItem(storageKey(email));
    if (!raw) return null;
    const parsed: unknown = JSON.parse(raw);
    if (
      typeof parsed !== "object" ||
      parsed === null ||
      !isAccountRole((parsed as PendingSetup).role)
    ) {
      return null;
    }
    const { role, name } = parsed as PendingSetup;
    return typeof name === "string" && name ? { role, name } : { role };
  } catch {
    return null;
  }
}

/** Call once /account/setup has succeeded. */
export function clearPendingSetup(email: string) {
  if (typeof window === "undefined") return;
  try {
    localStorage.removeItem(storageKey(email));
  } catch {
    // nothing to do
  }
}

/**
 * Replacement for the Authenticator's sign-up service. Takes the role and
 * name out of the Cognito attributes (the pool would reject unknown
 * attributes) and saves them locally so the first login can send them to
 * POST /account/setup.
 */
export async function signUpWithDetails(input: SignUpInput) {
  const {
    [ROLE_FIELD]: role,
    [NAME_FIELD]: rawName,
    ...userAttributes
  } = input.options?.userAttributes ?? {};

  const result = await signUp({
    ...input,
    options: { ...input.options, userAttributes },
  });

  // only after Cognito accepted the sign-up, so a failed one (e.g. email
  // already taken) doesn't overwrite the details saved for that email
  if (isAccountRole(role)) {
    const name = rawName?.trim();
    savePendingSetup(input.username, name ? { role, name } : { role });
  }

  return result;
}
