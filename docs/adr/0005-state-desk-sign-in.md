# ADR 0005: State desks sign in with email codes, not passwords

**Status:** Accepted, 30 Nov 2026. Confirms decision A; adds DECISIONS row M7-DESK.

## Context
M7 gives each state a desk account (for example a Punjab desk) that acts on that state's open issues
(M7-STATE). Government portals usually give officials an email and a password, so we asked whether officials
should get one here. Today sign-in is Auth0 only, with Google or a 6-digit email code (decision A), and admins of
level 4 and up must also pass MFA. Accounts reach a role through an invite that is claimed on the first sign-in
with a verified email (M6-INVITE).

## Decision
- **No passwords.** Desk accounts sign in with the email code (or Google), like everyone else. Decision A stands.
- **One shared account per state desk**, invited by a super_admin as `state_officer` with its `stateCode`.
  `INVITE_ROLES` gains `state_officer` for super_admin only; the claim, the MFA flag order and the audit rows
  stay as M6-INVITE built them.
- The desk address must be on a domain the project controls: whoever reads that mailbox receives the sign-in
  codes.

## Options considered
| Option | For | Against |
| --- | --- | --- |
| **Email code for officials (chosen)** | No new code path; no password to leak, reset or phish; the existing invite flow works unchanged apart from one role | Every desk needs a working mailbox |
| Invite-only passwords on a separate Auth0 database connection | Familiar to officials; works without a reachable inbox after set-up | A second sign-in path to configure and test; Management API scopes for creating users and password tickets; a set-password email still needs a mailbox |
| One account per officer | The audit log names a person; each officer has their own MFA device | More accounts for the super_admin to invite and remove as people change |
| **One shared account per desk (chosen)** | One invite per state; easy to hand over between shifts | The audit log names the desk, not the person; the desk shares one MFA authenticator |

## Consequences
- Accountability is per desk. If the project later needs to know which officer acted, switch to one account per
  officer: the code needs no change, only more invites.
- The desk keeps its MFA authenticator on a device it shares (level 6 needs MFA, CLAUDE.md auth rules).
- Losing the mailbox locks the desk out. Recovery is a super_admin inviting a new desk address and suspending
  the old account, both audited.
- No Auth0 tenant changes: `docs/AUTH0_SETUP.md` is unchanged.
