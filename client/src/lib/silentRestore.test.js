import { afterEach, describe, expect, it } from "vitest";
import {
  claimRestore,
  forgetSignedIn,
  hadSession,
  isSilentFailure,
  markSignedIn,
  RESTORE_WINDOW_MS,
} from "./silentRestore";

afterEach(() => {
  window.sessionStorage.clear();
  window.localStorage.clear();
});

describe("silentRestore", () => {
  it("reads the SDK's session cookie for this client only", () => {
    expect(hadSession("abc", "x=1; auth0.abc.is.authenticated=true")).toBe(true);
    expect(hadSession("abc", "auth0.other.is.authenticated=true")).toBe(false);
    expect(hadSession("abc", "")).toBe(false);
  });

  it("allows one redirect per window, then again after it", () => {
    expect(claimRestore(1_000)).toBe(true);
    expect(claimRestore(2_000)).toBe(false);
    expect(claimRestore(1_000 + RESTORE_WINDOW_MS)).toBe(true);
  });

  it("treats Auth0's can't-do-it-silently answers as signed out, not as errors", () => {
    expect(isSilentFailure({ error: "login_required" })).toBe(true);
    expect(isSilentFailure({ error: "consent_required" })).toBe(true);
    expect(isSilentFailure({ error: "access_denied" })).toBe(false);
    expect(isSilentFailure(undefined)).toBe(false);
  });

  it("our own flag counts even when the SDK has deleted its cookie, until it is forgotten", () => {
    markSignedIn();
    expect(hadSession("abc", "")).toBe(true);
    forgetSignedIn();
    expect(hadSession("abc", "")).toBe(false);
  });
});
