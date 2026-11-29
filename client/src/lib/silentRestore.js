/*
 * Keeps you signed in across a reload when the browser blocks Auth0's cookie inside an iframe (Chrome on
 * localhost, Safari everywhere): tokens live in memory only, so a reload loses them and the SDK's hidden
 * iframe check fails. If the SDK's own "this browser has a session" cookie is there, we send the tab to
 * Auth0 once with prompt=none (a full-page visit, so Auth0's cookie is sent) and come straight back signed in.
 * Like mfaGuard, the only thing stored is a timestamp in sessionStorage (this tab), never a token.
 */
const KEY = "nivaran.restoreAt";
export const RESTORE_WINDOW_MS = 2 * 60_000;

// Auth0's answers to prompt=none when it can't sign you in without asking: you are simply signed out.
const SILENT_FAILURES = ["login_required", "consent_required", "interaction_required"];
export const isSilentFailure = (error) => SILENT_FAILURES.includes(error?.error);

/** The SDK sets this cookie at sign-in and removes it at sign-out (auth0-spa-js 2.x). */
export const hadSession = (clientId, cookie = document.cookie) =>
  cookie.split("; ").includes(`auth0.${clientId}.is.authenticated=true`);

function read() {
  try {
    const value = Number(window.sessionStorage.getItem(KEY));
    return Number.isFinite(value) && value > 0 ? value : 0;
  } catch {
    return 0;
  }
}

export function restoreAttempted(now = Date.now()) {
  const at = read();
  return at > 0 && now - at < RESTORE_WINDOW_MS;
}

/** True if we may redirect now; records the attempt first, so a second call says false (no loops). */
export function claimRestore(now = Date.now()) {
  if (restoreAttempted(now)) return false;
  try {
    window.sessionStorage.setItem(KEY, String(now));
  } catch {
    return false; // cannot remember the attempt, so do not risk a loop
  }
  return true;
}
