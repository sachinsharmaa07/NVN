---
paths:
  - "server/**"
---

# Server rules (load when working in server/)

## Layers and errors
- route -> controller -> service -> model. Controllers never touch Mongoose (ADR 0002).
- Errors: `{ "error": { "code": "UPPER_SNAKE", "message": "..." } }`. Throw `AppError(code, status, message)`; the
  one `errorHandler` formats it. Never send a stack trace to the client.
- Zod `.strict()` on every route's `body`, `params` and `query`.
- Lists are cursor-paginated (`utils/cursor.js`), max 50 per page, and every query is backed by an index declared
  in its model file. Reads use `.lean()` and a projection.
- Any write that touches two collections runs in one transaction (`inTransaction` in `adminUserSupport.js`).
- Every issue write sends `version`; a stale version is `409 CONFLICT` (decision M2-2).

## Auth
- Sign-in is Auth0 only: Google (`google-oauth2`) and email code (`email`). No passwords, no JWT signing, no OTP
  of our own.
- Chain: `authenticate` (RS256) -> `loadUser` (MongoDB every request) -> `requireActive` -> `requireVerifiedEmail`
  -> `requirePermission(perm)` -> scope applied inside the service's DB query. Pure rules in `utils/permissions.js`.
- The database is the source of truth for `role`, scope (`cityId`, `departmentId`, `stateCode`) and `status`;
  never read them from the token or the body.
- Out of scope or missing `:id` is **404** with an identical body, never 403.
- Nobody grants, changes or suspends a level >= their own, and nobody changes themselves.
- Every role or status change writes an AuditLog row in the **same transaction** as the user update. Audit rows
  hold ids and enums, never free text, emails or locations.
- Admin writes call Auth0 in a fixed order: set the MFA flag first when raising to level >= 4; clear it after the
  transaction when lowering.
- `services/auth0ManagementClient.js` is mocked only in tests. M2M secrets stay server-side and are never logged.

## Logs and privacy
- pino JSON with the request id on every line. Never log tokens, emails, raw coordinates or photo GPS
  (`utils/redact.js`).
- Store UTC, show IST.

## Tests
- Pure logic in `utils/` gets Vitest unit tests. Routes get Supertest API tests in `server/tests/api/`.
- Every route: happy path, 400, 403, 404 (out of scope looks like missing), 409 where versions or duplicates
  apply, and the audit row.
- Never mock the thing you are testing. Mock only Auth0 Management, Cloudinary, Gemini and SMTP.
