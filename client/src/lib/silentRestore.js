/*
 * Keeps you signed in across a reload when the browser blocks Auth0's cookie inside an iframe (Chrome on
 * localhost, Safari everywhere): tokens live in memory only, so a reload loses them and the SDK's hidden
 * iframe check fails. If this browser was signed in (markSignedIn), we send the tab to
 * Auth0 once with prompt=none (a full-page visit, so Auth0's cookie is sent) and come straight back signed in.
 * Stored: a timestamp in sessionStorage (this tab) and a "1" in localStorage; never a token.
 */
const KEY = "nivaran.restoreAt";
export const RESTORE_WINDOW_MS = 2 * 60_000;

// Auth0's answers to prompt=none when it can't sign you in without asking: you are simply signed out.
const SILENT_FAILURES = ["login_required", "consent_required", "interaction_required"];
export const isSilentFailure = (error) => SILENT_FAILURES.includes(error?.error);

// Our own "this browser was signed in" flag (just "1", never a token). The SDK's is.authenticated cookie can't be
// the signal: when its hidden-iframe check fails with login_required it signs out locally and deletes that cookie
// before the app looks. localStorage so a new tab can restore too.
const SIGNED_IN = "nivaran.signedIn";

export function markSignedIn() {
  try {
    window.localStorage.setItem(SIGNED_IN, "1");
  } catch {
    /* storage blocked: no restore, you just sign in again */
  }
}

/** On sign-out and when Auth0 says the session is over, so nothing tries to restore it. */
export function forgetSignedIn() {
  try {
    window.localStorage.removeItem(SIGNED_IN);
  } catch {
    /* nothing to clean up */
  }
}

/** Our flag, or the SDK's cookie (present when its own check hasn't run or failed yet). */
export function hadSession(clientId, cookie = document.cookie) {
  try {
    if (window.localStorage.getItem(SIGNED_IN) === "1") return true;
  } catch {
    /* fall through to the cookie */
  }
  return cookie.split("; ").includes(`auth0.${clientId}.is.authenticated=true`);
}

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
