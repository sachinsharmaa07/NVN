import { useCallback } from "react";
import { useAuth } from "@/hooks/useAuth";
import { hasPermission } from "@/lib/roles";

// can("user:read_scope") -> true/false. Cosmetic only: it hides things the user would be refused
// anyway. The server checks the real permission on every request.
export function useCan() {
  const { user } = useAuth();
  return useCallback((permission) => hasPermission(user, permission), [user]);
}

/**
 * Who is offered reporting and My issues: visitors (the button leads to sign-in) and signed-in people who can
 * report. State officers and super admins can't (issue:create / issue:read_own), so they never see them.
 */
export function useCanReport() {
  const { status } = useAuth();
  const can = useCan();
  return status !== "signedIn" || can("issue:create");
}
