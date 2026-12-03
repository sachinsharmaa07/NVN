# Nivaran

Civic issue reporting for Indian cities. A citizen enters a 6-digit pincode, drops a pin inside that pincode's
area, adds photos and details, and gets a ticket ID (`NIV-YYYY-NNNNNN`). The municipal body's staff work an
SLA-driven queue; stuck tickets escalate department head -> city admin -> state desk. Also: a moderated community
feed per pincode, an official blog, a Gemini help chat. Pilot: Punjab (see `docs/prompts/m8-punjab-pilot.md`).

**Stack:** Node 22, Express 5 (ESM), Zod 4, Mongoose on MongoDB Atlas | React 19 + Vite (JavaScript, no TypeScript),
React Router, TanStack Query, Tailwind CSS v4, shadcn/ui, Leaflet | Auth0 (Google + email code) | Cloudinary
photos. npm workspaces `client`, `server`, one `package-lock.json`. **Ports:** server 5001 (macOS AirPlay holds
5000), client 5173.

Server-only rules load from `.claude/rules/server.md`, client-only rules from `.claude/rules/client.md`, when you
touch files there. Personal notes: `CLAUDE.local.md` (not committed).

## How to work here (every session)

1. One step at a time: `/step <prompt-file> <NN>`, then `/clear`. Never start the next step on your own.
2. Plan mode before any change touching more than one file. Write the plan, wait for "go".
3. Find code with `graphify query "<question>"` before the first grep or file read. Open only what it points to.
   After code changes: `graphify update .`
4. Library and API questions (Mongoose, Express, TanStack Query, Auth0, Cloudinary, Tailwind) go to context7.
   Never answer them from memory.
5. Finish every step: `npm run check` green, then the code-simplifier agent on the files you changed, then
   `/ponytail-review` on the diff. Report in at most 15 lines with a suggested commit message.

## Write simple code (the most important rule)

This is a final-year project that Sachin must explain line by line in interviews. Simple beats clever, always.

- Plain functions and plain objects. No classes, factories, base classes, "managers" or generic helpers until
  the same code exists in 3 places.
- One file, one job, under ~200 lines. Split by responsibility, never into layers of indirection.
- Names say what a thing is: `findOpenIssuesNearby`, not `getData`; `isOverdue`, not `check`.
- Early returns instead of nested `if`s. No nested ternaries. No chained one-liners that need a second read.
- `async`/`await` with a plain `try`/`catch` only where you handle the error. Let the rest reach `errorHandler`.
- Comments explain **why**, not what. A comment that repeats the code gets deleted.
- Copy the house pattern the prompt names. Do not invent a new pattern for an old problem.
- The smallest change that solves the task. No drive-by refactors: note them in the report instead.
- No options, flags or config nobody asked for. No "for the future" code.
- Before you finish, re-read your diff and delete anything the task does not need.

## Where things live

- Decisions: `docs/DECISIONS.md` (change the row first, then the code; this file wins on conflict).
  API: `docs/API.md`. ADRs: `docs/adr/`. Conventions, enums, test rules, dependency list: `docs/CONVENTIONS.md`.
  UI: `docs/UI.md` (FE-6 spec in `docs/prompts/fe6-apple.md`; Liquid Glass reference in `docs/design/`). Auth0 tenant: `docs/AUTH0_SETUP.md`. Claude Code setup: `docs/CLAUDE_CODE_SETUP.md`.
- Milestone prompts: `docs/prompts/` (one file per milestone).
- Server: route -> controller -> service -> model (ADR 0002). Client: pages -> components -> hooks -> `lib/api`.

## Commands (repo root)

`npm run dev` (both apps; `-w server` or `-w client` for one) | `npm run check` (lint, format:check, tests, build:
what CI runs) | `npm test` | `npm run lint` | `npm run format` | `npm run test:e2e` | server scripts: see README
"Scripts" (all dry run by default; `--apply` writes).

## Tools (use these; load nothing else unless Sachin asks)

| Tool | Use it for |
|---|---|
| `graphify` (local skill) | Finding code and how files connect, before any grep |
| context7 (plugin) | Current docs for any library |
| typescript-lsp (plugin) | Go to definition, find references, errors after an edit (works on our JS) |
| `backend-design:*` skills | Start server work with `backend-design:think-before-coding` |
| code-simplifier (plugin agent) | After each step, on the changed files only |
| `/ponytail-review` | Review the diff before the report |
| security-guidance (plugin) | Warnings on risky edits (auth, uploads, queries) |
| playwright (plugin) | Open `http://localhost:5173` while `npm run dev` runs, click through a flow, take screenshots |
| mongodb (plugin) | Read-only look at the **dev** database (indexes, sample documents). Never production, never writes |
| shadcn (`.mcp.json`) | Adding or checking a shadcn/ui component |
| `frontend-design` skill | Craft on UI steps (hierarchy, spacing, states), inside the FE-6 spec, never a new style |
| `design:*` skills | `design-critique` and `accessibility-review` on screenshots after each UI step |

## Never

- Never commit, push, deploy or delete files without asking Sachin first. To "delete", move to `_to_delete/`.
- Never read, print or edit `server/.env` or `client/.env`. Secrets live only there.
- Never add a dependency not listed in `docs/CONVENTIONS.md` without asking.
- Never trust `role`, `cityId`, `departmentId`, `stateCode` from the client. Never send stack traces.
- Never add a top-level folder without asking.
- Never write to any database through an MCP tool. Never run a script with `--apply` against Atlas without asking.
- Never restyle the UI outside `docs/prompts/fe6-apple.md`. After its step 12 the design is frozen (FE-6-FREEZE);
  later changes go through a DECISIONS row.

## Done means

Tests pass and lint is clean in both apps; every bug fix has a test that failed before the fix; `docs/API.md` and
`docs/DECISIONS.md` match the code; `graphify update .` ran.
