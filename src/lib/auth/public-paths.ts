/**
 * Pages that anyone can open without logging in. AuthGuard renders them for
 * logged-out visitors instead of redirecting to /login, and the axios 401
 * handler leaves them alone instead of signing out and redirecting.
 */
const PUBLIC_PATH_PREFIXES = [
  // Reviewers open /reviews/?id={reviewID} from their invite link and unlock
  // it with a PIN, so they don't have an account.
  "/reviews",
];

function matchesPrefix(pathname: string, prefix: string) {
  return pathname === prefix || pathname.startsWith(`${prefix}/`);
}

export function isLoginPath(pathname: string | null | undefined) {
  return pathname != null && matchesPrefix(pathname, "/login");
}

export function isPublicPath(pathname: string | null | undefined) {
  if (pathname == null) return false;
  return PUBLIC_PATH_PREFIXES.some((prefix) => matchesPrefix(pathname, prefix));
}
