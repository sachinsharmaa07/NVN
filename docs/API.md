# Nivaran API

Base URL locally: `http://localhost:5001`. Every error has the shape
`{ "error": { "code": "UPPER_SNAKE", "message": "...", "details"?: ... } }`.
Living document: update it with every feature (see `CLAUDE.md`, "Living docs").

## Pincodes

### GET /api/pincodes/:pin

Public, 30 requests per minute per IP. `Cache-Control: public, max-age=86400`. Report step 1.

```bash
curl -s http://localhost:5001/api/pincodes/144601
# 200 {"pin":"144601","district":"Kapurthala","state":"Punjab","stateCode":"PB","cityName":"Kapurthala",
#      "localities":["Kapurthala","Sultanpur Road"],"centroid":{"type":"Point","coordinates":[75.38,31.38]},
#      "radiusM":4000,"boundary":null,"precision":"approx","served":true}

curl -s http://localhost:5001/api/pincodes/044401
# 400 {"error":{"code":"INVALID_PINCODE","message":"A pincode is 6 digits and does not start with 0."}}
```

`precision` is `exact` when `boundary` is a polygon, else `approx` (circle `radiusM` around `centroid`).
A known pincode we do not serve yet is `200` with `served: false` (and `cityName: null`): offer the waitlist.
`served` is also `false` when the pincode's city is `onboarding` (paused), with `cityName` set. Cached for a day.

| Status | Code | When |
| --- | --- | --- |
| 400 | `INVALID_PINCODE` | Not 6 digits, or starts with 0 |
| 404 | `PINCODE_NOT_FOUND` | Not in the directory (offer the waitlist) |
| 429 | `RATE_LIMITED` | More than 30 lookups a minute from one IP |

### POST /api/pincodes/:pin/check-point

Public (no sign-in), 60 requests per minute per IP. Is a map pin inside this pincode? Decision M1-7.

Body: `{ "lat": number, "lng": number }` (WGS84 degrees, no other keys).

Response `200`: `{ "inside": boolean, "precision": "exact" | "approx" }`

| `precision` | Meaning |
| --- | --- |
| `exact` | The pincode has a polygon (`boundarySource` `manual` or `aikosh`); the pin was tested against it with MongoDB `$geoIntersects`. |
| `approx` | No polygon yet. The pin was tested against a circle around the pincode's centroid with radius `radiusM` (farthest GeoNames place + 1.5 km, 3 to 25 km). The client should say the check is approximate. |

```bash
curl -s -X POST http://localhost:5001/api/pincodes/144401/check-point \
  -H 'Content-Type: application/json' -d '{"lat": 31.2235, "lng": 75.7752}'
# 200 {"inside":true,"precision":"approx"}

curl -s -X POST http://localhost:5001/api/pincodes/999999/check-point \
  -H 'Content-Type: application/json' -d '{"lat": 31.2, "lng": 75.7}'
# 404 {"error":{"code":"PINCODE_NOT_FOUND","message":"We don't know this pincode."}}
```

| Status | Code | When |
| --- | --- | --- |
| 400 | `VALIDATION_ERROR` | Pin not 6 digits (or starts with 0), `lat`/`lng` missing, not numbers, out of range, or extra keys |
| 404 | `PINCODE_NOT_FOUND` | Pincode not in the directory |
| 422 | `PINCODE_NOT_SERVED` | Pincode known but not served (no coordinates, e.g. imported from the CSV only), or its city is `onboarding` |
| 429 | `RATE_LIMITED` | More than 60 checks a minute from one IP |

`POST /api/issues` uses the same check (`locatePoint` in `server/src/services/pincodeService.js`) and stores the
same `precision`.

### GET /api/open-issues?category=&cursor=&limit=

The same rows as below, for the whole country (newest first), so Home's map has pins before a pincode is
chosen. Each row also carries its `pincode`.

### POST /api/pincodes/locate (M5-LOC)

Public, 60 a minute per IP, `Cache-Control: no-store`. Body `{ "lat": 31.38, "lng": 75.38 }`. Answers
`{ "pin": "144601", "served": true, "district": "Kapurthala", "state": "Punjab", "precision": "exact" }`
(`approx` when matched by the radius rule). `404 PINCODE_NOT_FOUND` when no pincode covers the spot. The
coordinates are not stored or logged. `GET /api/open-issues` also takes `bbox=minLng,minLat,maxLng,maxLat`.

### GET /api/open-issues/:ticketId (M5-NAME)

Public, 60 a minute per IP, `public, max-age=60`. One open issue (or one fixed in the last 30 days): the public row
plus `department`, `timeline` (`[{ "status": "assigned", "at": "..." }]`, no notes), `afterPhoto` (only when the
reporter allowed photos) and `reporterLabel` (`"Asha R."` only when `showReporterName` was set on create, else
`null`). Hidden, rejected, older or unknown: `404`.

### GET /api/pincodes/:pin/issues?category=&cursor=&limit=

Public (no sign-in), 60 requests per minute per IP, `Cache-Control: public, max-age=60`. Open issues
(`submitted`, `assigned`, `in_progress`, `reopened`) in one pincode, newest first, cursor-paginated (max 50).
Decision M4-PUB: no reporter, description, notes or history; phone numbers, emails, Aadhaar-like numbers and vehicle plates in the title show as `[hidden]`; the location is rounded to 3 decimals (~110 m);
one photo URL at most, and only when the reporter set `photosPublic` (M5-PHOTO). Full detail stays on `GET /api/issues/:ticketId` (reporter only).

```bash
curl -s 'http://localhost:5001/api/pincodes/144601/issues?limit=2'
# 200 {"items":[{"ticketId":"NIV-2026-000002","status":"in_progress","category":"pothole","title":"Deep pothole",
#      "slaState":"on_track","onHold":false,"createdAt":"...","expectedBy":"...",
#      "location":{"lat":31.385,"lng":75.381},"photo":"https://res.cloudinary.com/<cloud>/image/upload/..."}],
#      "nextCursor":"<opaque>"}
```

| Status | Code | When |
| --- | --- | --- |
| 400 | `VALIDATION_ERROR` | Bad pin, unknown category, `limit` over 50, a bad cursor or an extra key |
| 404 | `PINCODE_NOT_FOUND` | Pincode not in the directory (never cached) |
| 429 | `RATE_LIMITED` | More than 60 requests a minute from one IP |

## Blog (M4-BLOG)

Reads are public; writes need `blog:write` (state_officer, city_admin, super_admin), a verified email and,
at level 4+, MFA. An author edits their own posts; super_admin edits any; someone else's post is `404`.
Writes are audited (`blog.create`, `blog.update`, slug and status only). `body` is markdown-lite text
(paragraphs, `##`/`###`, `- ` lists, http(s) links, `**bold**`); the client renders it as text, never HTML.

| Method and path | Who | Notes |
| --- | --- | --- |
| `GET /api/blog?pincode=&state=&scope=&tag=&cursor=&limit=` | anyone | Published posts, newest first, no `body`. `pincode`: India + its state + that pincode; `state`: India + that state; `scope=india` (M7-BLOG): India-wide posts only, not with `pincode` or `state` (`400`); none: all. `tag` (M7-BLOG) narrows any of these to one topic. `public, max-age=60` |
| `GET /api/blog/authors/:username?cursor=&limit=` | anyone | M7-BLOG: `{ author: { username, name, role, area }, items, nextCursor }`, the author's published posts newest first. `area` is a state desk's state, a city admin's city, or `null`. An unknown handle, or someone without `blog:write`, is `404`. `public, max-age=60` |
| `GET /api/blog/:slug` | anyone | One published post with `body`; a draft or unknown slug is `404` |
| `GET /api/admin/blog?cursor=&limit=` | `blog:write` | Your own posts, drafts included |
| `GET /api/admin/blog/:id` | `blog:write` | One of yours (any for super_admin), for the editor |
| `POST /api/admin/blog` | `blog:write` | `{ title 5-120, excerpt <=280, body 20-20000, status, scope "india"|"state"|"pincode", stateCode?, pincode? }` -> `201`. India: super_admin only (else `403`). State: a state_officer's own state, or any for super_admin. Pincode: a city_admin's own city, a state_officer's own state, any for super_admin; outside that or unknown is `404`. Scope never changes after create |
| (M5-COVER) | `blog:write` | Create and update also take `coverPublicId` (from `POST /api/uploads/sign-blog`, checked with Cloudinary; `null` removes it) and `coverAlt` (5-200, required with a cover); bad or foreign ids are `400 INVALID_PHOTO`. Every post answer carries `cover: { url, alt }` or `null` |
| `DELETE /api/admin/blog/:id` | `blog:write` | Your own post (any for super_admin); `204`; others `404`; audited `blog.delete` |
| `PATCH /api/admin/blog/:id` | `blog:write` | Any of those fields (at least one); the slug never changes; first publish sets `publishedAt` |
| (M7-BLOG, M7-EMBED) | `blog:write` | Create and update also take `tags`: up to 3 of `pothole, garbage, streetlight, water_leak, drainage, announcement, guide, update, fixed`, no repeats. A `body` with more than 6 paragraphs that are exactly a ticket ID (`NIV-2026-000123`, rendered as a live card) is `422 TOO_MANY_EMBEDS`. Every post answer carries `tags` and `readingMinutes` (words / 200, rounded, at least 1) |
| (M7-REACT) | `blog:write` | Create and update also take `poll`: `{ question 5-140, options: 2-4 labels of 1-60, closesAt? (ISO, in the future) }`, `null` removes it; option ids `o1`..`o4` are the server's. Once anyone has voted, any change or removal is `409 POLL_LOCKED` (sending the same poll back is fine). Every post answer carries `helpfulCount`; the single-post answer carries `poll: { question, closesAt, closed, options: [{ id, label }] }`, with `votes` and `totalVotes` only once closed (the author's editor answers always include them) |
| `PUT` / `DELETE /api/blog/:slug/helpful` | verified, `issue:create`, 30/hour | M7-REACT: `{ helpful, helpfulCount }`; once per person (a repeat answers the same), the count never below 0. A draft or unknown post is `404` |
| `POST /api/blog/:slug/poll/vote` | verified, `issue:create`, 30/hour | M7-REACT: `{ optionId: "o1".."o4" }` -> `{ vote, poll }` with totals. A second vote `409 ALREADY_VOTED` (no changing a vote), after `closesAt` `409 POLL_CLOSED`, an option the poll lacks `400`, no poll `404` |
| `GET /api/blog/:slug/mine` | signed in | M7-REACT: `{ helpful, vote, poll }`, `poll` with totals only once you have voted, else `null`; `no-store` |

```bash
curl -s http://localhost:5001/api/blog
# 200 {"items":[{"id":"...","slug":"fixing-potholes-faster-3fa9c1","title":"Fixing potholes faster",
#      "excerpt":"...","status":"published","publishedAt":"...","updatedAt":"...",
#      "author":{"name":"Asha Rao","role":"city_admin","username":"asha_k7f2"},"scope":"state","stateCode":"PB","stateName":"Punjab","pincode":null,
#      "tags":["pothole","fixed"],"readingMinutes":2}],"nextCursor":null}
```

## Waitlist

### POST /api/waitlist

Public, 5 requests per hour per IP. Decision O1: stores `HMAC-SHA-256(HMAC_SECRET, lowercased email)` only.
Idempotent: a repeat (any letter case) answers the same `200`, so the response never says whether an email was listed.

```bash
curl -s -X POST http://localhost:5001/api/waitlist \
  -H 'Content-Type: application/json' -d '{"pin":"110001","email":"asha@example.com"}'
# 200 {"joined":true}
```

| Status | Code | When |
| --- | --- | --- |
| 400 | `VALIDATION_ERROR` | Bad pin or email, or extra keys |
| 429 | `RATE_LIMITED` | More than 5 a hour from one IP |
| 503 | `WAITLIST_NOT_CONFIGURED` | `HMAC_SECRET` not set |

## Uploads

### POST /api/uploads/sign-blog (M5-COVER)

As `/sign` below, but permission `blog:write` and the folder `nivaran/<env>/blog`. Only blog covers come from it.

### POST /api/uploads/sign

Signed in, active, verified email, permission `issue:create` or `issue:update_status` (a state desk adds "after"
photos but files no reports, M7-STATE); 20 per 10 minutes per user; `Cache-Control: no-store`.
Body and query must be empty. Decision 4: the browser uploads straight to Cloudinary with these values; the API
secret never leaves the server. An incoming transformation (`c_limit,w_1600,h_1600`) re-encodes the original,
which drops EXIF. Cloudinary does not enforce a size cap on these uploads, so the client checks `maxBytes` and
`POST /api/issues` checks each `public_id` with the Cloudinary Admin API: it must exist under `folder`, be at most
`maxBytes`, and be jpg/png/webp/heic. Otherwise the photo is deleted and the submit is
`400 INVALID_PHOTO` (`details.index` names the photo); Cloudinary unreachable is `503 UPSTREAM_UNAVAILABLE`.

```bash
curl -s -X POST http://localhost:5001/api/uploads/sign -H "Authorization: Bearer $TOKEN"
# 200 {"uploadUrl":"https://api.cloudinary.com/v1_1/<cloud>/image/upload","apiKey":"123456789",
#      "allowed_formats":"jpg,png,webp,heic","folder":"nivaran/development/reports","timestamp":1795689600,
#      "transformation":"c_limit,w_1600,h_1600","signature":"<40 hex>","maxBytes":5242880}
```

Then: `POST uploadUrl` as multipart with `file`, `api_key`, `timestamp`, `folder`, `allowed_formats`,
`transformation`, `signature` (valid for about an hour).

| Status | Code | When |
| --- | --- | --- |
| 400 | `VALIDATION_ERROR` | Any body or query key |
| 401/403 | auth codes | Not signed in, suspended, unverified, or no `issue:create` |
| 429 | `RATE_LIMITED` | More than 20 in 10 minutes |
| 503 | `UPLOADS_NOT_CONFIGURED` | `CLOUDINARY_*` not set |

### POST /api/uploads/discard

Same access as `/sign`, its own limit of 20 per 10 minutes. Deletes the photos of an abandoned draft from
Cloudinary. Body `{ "publicIds": [1-3 ids] }`, nothing else. Answers `204`, and is safe to repeat (a gone id is fine).

| Status | Code | When |
| --- | --- | --- |
| 400 | `VALIDATION_ERROR` | Empty, more than 3, or extra keys |
| 400 | `INVALID_PHOTO` | An id outside our reports folder (`details.index`) |
| 404 | `NOT_FOUND` | Any id was not uploaded by you (every signed upload carries your tag); nothing is deleted |
| 409 | `CONFLICT` | Any id is on an issue (report or after photo); nothing is deleted |
| 503 | `UPSTREAM_UNAVAILABLE` | Cloudinary unreachable or refused |

## Issues

### POST /api/issues

Signed in, active, verified email, permission `issue:create`; 10 per hour per user; `Cache-Control: no-store`.
Header `Idempotency-Key: <UUID>` (one per draft). The same key from the same user returns the first issue with
`200` and writes nothing. Order: replay check, served pincode, pin check (`locatePoint`, same as check-point),
photo check (Cloudinary Admin API), then one transaction: ticket counter, routing (`other` or no mapping goes to
city triage), `expectedBy` from the city's `SlaPolicy` or the national one, insert, AuditLog `issue.created`.

```bash
curl -s -X POST http://localhost:5001/api/issues -H "Authorization: Bearer $TOKEN" \
  -H "Idempotency-Key: $(uuidgen)" -H "Content-Type: application/json" \
  -d '{"pincode":"144601","lat":31.38,"lng":75.39,"category":"pothole","title":"Deep pothole",
       "description":"A deep pothole outside the bus stand, two feet wide.","photos":["nivaran/development/reports/abc"]}'
# 201 {"ticketId":"NIV-2026-000001","status":"submitted","category":"pothole","title":"Deep pothole",
#      "pincode":"144601","precision":"approx","queue":"department","department":{"id":"...","name":"Roads"},
#      "expectedBy":"2026-12-03T06:30:00.000Z","createdAt":"2026-11-26T06:30:00.000Z"}
```

Body (strict): `pincode`, `lat`, `lng`, `category` (M1-6), `title` 5 to 100, `description` 20 to 1000, `photos`
0 to 3 public_ids from `POST /api/uploads/sign` uploads.

| Status | Code | When |
| --- | --- | --- |
| 400 | `VALIDATION_ERROR` | Bad or extra body field, 4 photos |
| 400 | `INVALID_IDEMPOTENCY_KEY` | Header missing or not a UUID |
| 400 | `INVALID_PHOTO` | Photo not ours, missing, over 5 MB or wrong format (`details.index`); the asset is deleted |
| 401/403 | auth codes | Not signed in, suspended, unverified, or no `issue:create` |
| 404 | `PINCODE_NOT_FOUND` | Unknown pincode |
| 422 | `PINCODE_NOT_SERVED` | Known pincode we don't serve, or its city is `onboarding` |
| 422 | `OUTSIDE_PINCODE` | The pin is outside the pincode's polygon or circle |
| 429 | `RATE_LIMITED` | More than 10 in an hour |
| 503 | `UPSTREAM_UNAVAILABLE` / `UPLOADS_NOT_CONFIGURED` | Cloudinary unreachable / not set up |

### GET /api/issues/:ticketId

Signed in, active, permission `issue:read_own`. The reporter's own issue. Someone else's ticket and a missing
one are the same `404 NOT_FOUND`; a malformed id is `400`. M2 adds `slaState`, `onHold`, `holdReason`,
`afterPhotos`, `version` (send it back on every write) and `timeline` (actor role only, never an id or email).

```bash
curl -s http://localhost:5001/api/issues/NIV-2026-000001 -H "Authorization: Bearer $TOKEN"
# 200 {"ticketId":"NIV-2026-000001","status":"assigned","category":"pothole","title":"Deep pothole",
#      "pincode":"144601","queue":"department","expectedBy":"...","slaState":"on_track","onHold":false,
#      "version":1,"createdAt":"...","precision":"approx","location":{"lat":31.38,"lng":75.38},"department":{"id":"...","name":"Roads"},
#      "photos":[{"publicId":"nivaran/development/reports/abc","width":1600,"height":1200,
#                 "url":"https://res.cloudinary.com/<cloud>/image/upload/nivaran/development/reports/abc"}],
#      "afterPhotos":[],"holdReason":null,
#      "timeline":[{"status":"submitted","at":"...","role":"citizen","note":null},
#                  {"status":"assigned","at":"...","role":"staff","note":"Crew booked"}]}
```

### GET /api/issues/mine?cursor=&limit=&state=

Signed in, `issue:read_own`. My issues, newest first, `limit` 1 to 50 (default 20), `cursor` from `nextCursor`.
`state` (optional, M5-MINE): `open` (submitted, assigned, in_progress, reopened) or `fixed` (resolved, closed);
without it, all of them, rejected included. Any other value is `400 VALIDATION_ERROR`.

```bash
curl -s "http://localhost:5001/api/issues/mine?limit=20" -H "Authorization: Bearer $TOKEN"
# 200 {"items":[{"ticketId":"NIV-2026-000001","status":"submitted","category":"pothole","title":"Deep pothole",
#      "pincode":"144601","queue":"department","expectedBy":"...","slaState":"on_track","onHold":false,
#      "version":0,"createdAt":"..."}],"nextCursor":null}
```

### Issue writes (M2)

Every write takes `version` (the issue's `version` you last read). Same answer shape as `GET /api/issues/:ticketId`
with `version` + 1. Status, AuditLog row and the reporter's notification commit in one transaction.
M7-STATE: a state_officer holds `issue:update_status` and `issue:assign` for the **open** issues of their state
(any city in it, triage included) and makes a city_admin's moves; a resolved, closed or rejected issue, or another
state's, is the same `404` as a missing one. Hold and resume stay dept_head only. super_admin stays read-only.

| Route | Who | Body (strict) |
| --- | --- | --- |
| `PATCH /api/issues/:ticketId/status` | `issue:update_status`, in scope | `status`, `note?` (3 to 500), `afterPhotoPublicIds?` (1 to 3), `version` |
| `PATCH /api/issues/:ticketId/sharing` | `issue:read_own`, own issue (M5-SHARE) | `showReporterName?`, `photosPublic?` (at least one), `version` |
| `PATCH /api/issues/:ticketId/assign` | `issue:assign`, triage issue in their city | `departmentId` (same city), `version` |
| `POST /api/issues/:ticketId/confirm` | the reporter | `version` (resolved to closed) |
| `POST /api/issues/:ticketId/reopen` | the reporter | `note`, `version` (resolved to reopened, fresh `expectedBy`) |
| `POST /api/issues/:ticketId/hold` | dept_head, in scope | `reason`, `version` (sets `slaPausedAt`) |
| `POST /api/issues/:ticketId/resume` | dept_head, in scope | `version` (shifts `expectedBy`, `atRiskAt` and `respondBy` by the time held) |

Scope: staff and dept_head their department, city_admin their city (triage included). A dept_head may also
assign (only) their own city's triage issues (decision M2-10).

```bash
curl -s -X PATCH http://localhost:5001/api/issues/NIV-2026-000001/status -H "Authorization: Bearer $TOKEN" \
  -H "Content-Type: application/json" \
  -d '{"status":"resolved","afterPhotoPublicIds":["nivaran/development/reports/abc"],"version":2}'
```

| Status | Code | When |
| --- | --- | --- |
| 400 | `VALIDATION_ERROR` | Bad or extra field; `rejected`/`reopen` without a note; `resolved` without an after photo; after photos with another status |
| 400 | `INVALID_TRANSITION` | No such edge (e.g. submitted to resolved), on hold, triage issue to `assigned` via status, hold when held or closed |
| 400 | `INVALID_PHOTO` | After photo not ours, missing, too big or wrong format |
| 403 | `FORBIDDEN` / auth codes | Role lacks the permission, or the edge exists but not for this role (staff rejecting, hold by non dept_head) |
| 404 | `NOT_FOUND` | Missing, out of scope, not the reporter, or a department of another city (same body) |
| 409 | `CONFLICT` | `version` is not the current one (someone else changed it) |

### GET /api/issues/nearby?lat=&lng=&category= (M5-DUP)

Verified email, `issue:create`, 30 a minute. Up to 5 open public issues of that category within 150 m, nearest
first: the public row (see `GET /api/open-issues`) plus `distanceM`. `400` for a bad query.

### POST /api/issues/:ticketId/support (M5-DUP)

Verified email, `issue:create`, 30 an hour, empty body. `200 { "ticketId", "supportCount", "supported": true }`,
the same for a repeat. `409 OWN_ISSUE` for your own report, `404` for a closed, hidden or unknown issue.

### POST /api/issues/:ticketId/visibility (M5-HIDE)

Staff, dept_head or city_admin in scope. Body `{ "publicHidden": true, "reason": "Private dispute", "version": 3 }`
(reason 5-500 chars, required when hiding) or `{ "publicHidden": false, "version": 4 }`. Answers the issue like the
other writes. A hidden issue leaves `GET /api/pincodes/:pin/issues` and `GET /api/open-issues`. Same errors as the
other writes: `400` (no reason, or already in that state), `403` role, `404` out of scope, `409` stale `version`.

### POST /api/email/unsubscribe?u=&t= (M5-MAIL)

Public, 20 a minute per IP. `u` is the user id, `t` the HMAC from the email's link. `200 { "unsubscribed": true }`;
a wrong token or unknown user is `404`. `PATCH /api/me` also accepts `emailNotifications: boolean`.

### PATCH /api/me { username } (M7-USERNAME)

`GET /api/me` and every `PATCH /api/me` answer carry `user.username` (`null` only for an account from before M7
that `migrate:m7-indexes` has not reached). Every account gets a generated one at first sign-in (`asha_k7f2`).
`username` is trimmed and lowercased, then must match `^[a-z][a-z0-9_]{2,19}$` (else `400 VALIDATION_ERROR`). It
can be sent with the other profile fields; it is applied first, so when it is refused nothing else changes.
The same handle again is a no-op. Audited `user.username` (old and new handle).

```bash
curl -s -X PATCH http://localhost:5001/api/me -H "Authorization: Bearer $TOKEN" \
  -H "Content-Type: application/json" -d '{"username":"Asha_Rao"}'
# 200 {"user":{"id":"...","username":"asha_rao",...}}
# 409 {"error":{"code":"USERNAME_TAKEN","message":"That username is taken. Choose another."}}
# 422 {"error":{"code":"USERNAME_RESERVED","message":"That username is reserved. Choose another."}}
# 429 {"error":{"code":"USERNAME_COOLDOWN","message":"You can change your username again in 12 days.","details":{"retryAfterDays":12}}}
```

Reserved: anything starting with a role name, `admin`, `nivaran`, `nvn`, `official`, `support`, `help`, `desk` or a
state name (underscores ignored), and a state code as the part before the first `_` (`pb_desk`). One change per
30 days; the first change after the generated handle is free.

## Staff

### GET /api/staff/issues?status=&sla=&category=&queue=&assignee=&escalated=&cursor=&limit=

Signed in, verified, `issue:read_scope` (MFA for dept_head and above). staff see their department,
dept_head their department plus their city's triage (M2-10), city_admin their city with triage (`queue=triage` for only that), state_officer their state, super_admin all.
Without `status`, only open issues (`submitted, assigned, in_progress, reopened`). `sla` one of
`on_track, at_risk, breached`. Sorted by `expectedBy`, then `createdAt`; cursor-paginated, max 50.
Each row carries `timeline: [{ status, at, role, note }]` for the drawer's History tab (roles, never people).
Rows also carry `cityId` (M7-STATE: the assign panel lists the issue's city's departments).
`escalated=true` (M7-STATE, state_officer only; anyone else `400`): only issues the SLA job escalated to the
state (`breachNotifiedStateOfficerAt` set), on a partial index `{ cityId, breachNotifiedStateOfficerAt }`.

```bash
curl -s "http://localhost:5001/api/staff/issues?sla=at_risk" -H "Authorization: Bearer $TOKEN"
# 200 {"items":[{...summary, "description":"...","departmentId":"...","location":{"lat":31.38,"lng":75.38},
#      "photos":[{"publicId":"...","width":1600,"height":1200,"url":"https://res.cloudinary.com/..."}],
#      "afterPhotos":[],"holdReason":null}],
#      "nextCursor":null}
```

Every photo (report and after, here and on the issue routes) carries `url`, Cloudinary's public delivery URL, or
`null` when uploads are not configured.

M6-ASSIGNEE: `assignee=me` lists the caller's own issues (index `{ assigneeId, expectedBy, createdAt, _id }`),
`assignee=none` the unowned ones. Each row carries `assignee: { id, name } | null` (staff-side only: never in
public rows or the reporter's view).

### PATCH /api/issues/:ticketId/assignee (M6-ASSIGNEE)

`issue:update_status` (staff, dept_head, city_admin) in scope. Body `{ assigneeId: id | null, version }`.
dept_head and city_admin set, change or clear the owner; staff may only take an **unowned** issue for themselves.
The owner must be an active staff or dept_head of the issue's department. Any staff of the department can still
change the status: a pool with an owner, not a lock. Sending a triage issue to a department starts it unowned.
Audited `issue.assignee`; the new owner (unless they took it themselves) gets an in-app
`issue_assigned_to_you` notification, never emailed. Answers the issue like the other writes.

| Status | Code | When |
| ------ | ---- | ---- |
| 400 | `INVALID_ASSIGNEE` | Triage or closed/rejected issue, someone outside the department, or nothing changed |
| 403 | `FORBIDDEN` | Staff giving it to someone else or clearing it; a role without `issue:update_status` |
| 404 | `NOT_FOUND` | Out of scope or missing (same body) |
| 409 | `ALREADY_ASSIGNED` | Staff taking an issue someone already owns |
| 409 | `CONFLICT` | Stale `version` |

### GET /api/staff/members?departmentId=

`issue:assign` (dept_head, city_admin), `no-store`. The owner picker: active staff and dept_head of one
department, by name, at most 50: `{ items: [{ id, name, role }] }`. A dept_head gets their own department
(another is `404`); a city_admin must name a department of their city (`400` without one, `404` for another city's);
a state_officer a department of any city in their state (M7-STATE; another state's is `404`).

## Notifications

### GET /api/notifications?cursor=&limit=

Signed in. My notifications, newest first, max 50 per page, kept 90 days. No free text: render from `type`
(`status_changed, on_hold, resumed, sla_breached, sla_escalated, sla_escalated_state, sla_respond_overdue`), `ticketId` and `status`.

```bash
curl -s http://localhost:5001/api/notifications -H "Authorization: Bearer $TOKEN"
# 200 {"items":[{"id":"...","type":"status_changed","ticketId":"NIV-2026-000001","status":"assigned",
#      "read":false,"createdAt":"..."}],"nextCursor":null,"unread":1}
```

### POST /api/notifications/read

Body (strict) `{ "ids": [...] }` (1 to 50) or `{}` for all of mine. Ids that aren't mine are ignored.

```bash
curl -s -X POST http://localhost:5001/api/notifications/read -H "Authorization: Bearer $TOKEN" \
  -H "Content-Type: application/json" -d '{}'
# 200 {"updated":1}
```

## Stats

### GET /api/stats

Public, `Cache-Control: public, max-age=300`, recomputed at most every 5 minutes. No personal data.
`resolved` is resolved + closed. `verifiedFixes`: closed by the reporter confirming (`closureType: citizen_confirmed`).
`slaMetRate`: % of resolved + closed fixed by their `expectedBy` (one decimal, `null` when none).

```bash
curl -s http://localhost:5001/api/stats
# 200 {"totalReports":6,"resolved":3,"verifiedFixes":1,"slaMetRate":100,"medianResolutionHours":20,
#      "openByCategory":{"pothole":1,"garbage":0,"streetlight":0,"water_leak":0,"drainage":0,"other":1}}
```

## Geo pickers

### GET /api/cities?stateCode=&q=&cursor=&limit=

Signed in, `user:promote`, 60 per minute per user. A city admin sees only their own city.
`stateCode` (one of the state codes), `q` (1-64 chars, anchored escaped case-insensitive name prefix),
`limit` (1-50, default 20), `cursor` (from `nextCursor`). Name order, keyset on `(name, _id)`.

```bash
curl -s "http://localhost:5001/api/cities?stateCode=PB&q=kap&limit=5" -H "Authorization: Bearer $TOKEN"
# 200 {"items":[{"id":"...","name":"Kapurthala","code":"PB-KAPURTHALA","stateCode":"PB","status":"active"}],"nextCursor":null}
```

### GET /api/departments?cityId=

Signed in, verified, 60 per minute per user. Departments of one city, name order (at most 500).
`user:promote` holders (role dialog): a city admin only their city (`403` for another), super_admin any.
`issue:assign` holders without `user:promote` (dept_head, to assign triage; decision M2-10): their own city only,
another city is `404 NOT_FOUND`; a state_officer (M7-STATE) any city of their state. Anyone else `403 FORBIDDEN`.

```bash
curl -s "http://localhost:5001/api/departments?cityId=$CITY_ID" -H "Authorization: Bearer $TOKEN"
# 200 {"items":[{"id":"...","name":"Roads","code":"ROADS"},{"id":"...","name":"Water","code":"WATER"}]}
```

## Admin: cities, departments, waitlist

All `no-store`, signed in, verified. Reads 60 per minute per user, writes 10.

### GET /api/admin/cities?status=&stateCode=&q=&cursor=&limit=

`city:onboard` (super_admin, MFA). Same filters, order and cursor as `GET /api/cities`, plus `status`
(`active` | `onboarding`). Unknown query keys are `400`.

```bash
curl -s "http://localhost:5001/api/admin/cities?status=onboarding&limit=20" -H "Authorization: Bearer $TOKEN"
# 200 {"items":[{"id":"...","name":"Amritsar","code":"PB-AMRITSAR","stateCode":"PB","status":"onboarding"}],"nextCursor":null}
```

### POST /api/admin/cities and PATCH /api/admin/cities/:id

`city:onboard` (super_admin, MFA). POST `{ name, code, stateCode }` adds a city as `onboarding` with the five
default departments and the category map (`409 CONFLICT` for a used code). PATCH `{ name?, status? }` renames it,
or opens (`active`) or pauses (`onboarding`) it; a paused city takes no reports or posts. Both audited
(`city.create`, `city.update`).

### POST /api/admin/departments

`user:promote` (city_admin, super_admin; MFA). Body `{ cityId?, name, code }`: `name` 2-100 chars, `code`
2-20 of `A-Z 0-9 _` (upper-cased for you). A city admin writes in their own city (`cityId` optional; another city
is `404`); a super admin must send `cityId` (`400` without it, `404` for an unknown city). Audited
(`department.create`, `name` and `code`) in the same transaction.

| Status | Code | When |
| ------ | ---- | ---- |
| 201 | | `{ id, cityId, name, code }` |
| 409 | `CONFLICT` | That code already exists in the city |
| 404 | `NOT_FOUND` | Another city (city admin) or unknown city |

### PATCH /api/admin/departments/:id

Same access. Body `{ name }` only (no deactivation: users and category mappings point at departments).
Another city's department and a missing one are the same `404`. Audited (`department.update`, before/after name).

### GET /api/admin/departments/:id/coverage (M6-AREA)

Same access. The department's areas: the (category, pincode) pairs it handles ahead of the city default.
Another city's department and a missing one are the same `404`.

```bash
curl -s http://localhost:5001/api/admin/departments/$DEPT/coverage -H "Authorization: Bearer $TOKEN"
# 200 {"departmentId":"...","areas":[{"category":"pothole","pincodes":["144601","144602"]}]}
```

### PUT /api/admin/departments/:id/coverage (M6-AREA)

Same access. Body `{ areas: [{ category, pincodes: [pin] }] }` **replaces** the department's areas (`[]` clears
them). Each category once (not `other`, which always goes to triage), each pincode once per category, at most 300
pairs in all. Every pincode must be a served pincode of the department's city. A pair another department held
moves here and is listed in `moved`. New reports in those pincodes route here (existing issues stay where they
are). Audited `department.coverage` with `before`/`after` `{ areas: { category: [pin] } }`, plus one row for each
department that lost pairs, in the same transaction.

| Status | Code | When |
| ------ | ---- | ---- |
| 200 | | `{ departmentId, areas, moved: [{ category, pincode, fromDepartmentId }] }` |
| 400 | `PINCODE_NOT_IN_CITY` | A pincode not served in this city (message names it); nothing written |
| 400 | `VALIDATION_ERROR` | `other`, a repeat, more than 300 pairs, extra keys |
| 404 | `NOT_FOUND` | Another city's department (city admin) or a missing one |

### GET /api/admin/overview?cityId= (M6-HOME)

Signed in, verified, `issue:read_scope`, MFA, `no-store`. The admin home's numbers for the caller's area; `staff`
get `403` (they work from the queue). Open means `submitted, assigned, in_progress, reopened`; at risk and
breached come from `slaState`; on hold is `slaPausedAt`; fixes are resolved or closed in the last 30 days, with
the median hours from report to fix.

| Caller | Area (`scope.kind`) | Rows |
| ------ | ------------------- | ---- |
| city_admin | `city`, their own (`cityId` of another city is `404`) | `departments`: every department of the city, also empty ones |
| dept_head | `department`, their own | `departments`: just theirs; `triage` and `pendingInvites` are `null` |
| state_officer | `state` (with `stateCode` and `stateName`, e.g. "Punjab"), or `city` for a `cityId` in their state (else `404`) | `cities`: top 20 by open work |
| super_admin | `national`, or `city` for any `cityId` | `cities`: top 20 by open work |

```bash
curl -s http://localhost:5001/api/admin/overview -H "Authorization: Bearer $TOKEN"
# 200 {"scope":{"kind":"city","cityId":"...","cityName":"Kapurthala"},
#      "totals":{"open":5,"atRisk":1,"breached":1,"onHold":1,"triage":1,"fixed30d":1},
#      "pendingInvites":1,
#      "departments":[{"id":"...","name":"Roads","open":3,"atRisk":1,"breached":1,"onHold":1,
#                      "fixed30d":1,"medianHours":10,"staff":2}]}
```

City and state rows carry `{ id, name, open, atRisk, breached, onHold, fixed30d, medianHours }`; `totals` count
the whole area, not only the top 20. Indexes: the existing `{ cityId, queue, status, createdAt }`,
`{ departmentId, expectedBy, … }`, `{ status, createdAt, _id }` and `{ status, resolvedAt }`, plus
`{ departmentId, createdAt, _id }` on users for staff counts.

M7-INBOX adds `needsYou: [{ kind, count }]` to every answer: what waits in the **caller's own** area (opening one
city does not change it), non-zero kinds only, each counted with the filter of the page it links to. `triage` and
`breached` (open reports; for `issue:assign` holders), `escalated` (state_officer), `flaggedPosts` and
`flaggedComments` (hidden content; `post:moderate`), `invites` (pending, expiring within 3 days; `user:promote`).
super_admin gets no issue counts (read-only on issues). A city answer also carries
`setup: [{ key: "categories"|"heads"|"hours", done }]` for city_admin and super_admin (`null` otherwise; absent on
state and national lists): every category except `other` has a department, every department has an active
dept_head, every category has hours (city or national). Index `{ status, createdAt, _id }` on posts and comments
(all-city hidden counts).

### Staff invites (M6-INVITE)

`user:promote` (city_admin: own city; super_admin: any), MFA, `Cache-Control: no-store`. An invite gives an email
a role and scope that apply at that person's **first verified sign-in** (or the first refresh after their email
is verified), in one transaction audited as `invite.accept` + `user.role_change` with the inviter as actor. For
dept_head and city_admin the Auth0 MFA flag is set first; if Auth0 fails, the person stays a citizen and the
invite stays pending for the next refresh. A suspended or demoted inviter's invite is not applied.

**POST /api/admin/invites** `{ email, role, cityId?, departmentId?, stateCode? }`: `role` is `moderator`, `staff`,
`dept_head`, `city_admin` or `state_officer`, below the actor's own level (a city admin can't invite a city admin).
M7-DESK: only a super admin invites a `state_officer` (a state desk), with `stateCode` and no city or department;
the claim sets the MFA flag first (level 6) and the email reads "as the state desk for Punjab". A city admin never
lists a desk invite and gets `404` revoking one. Scope follows
the role's rules exactly like a role change: a city admin's city is always their own (`403` for another city or
its department); a super admin sends `cityId`. Pending for 14 days; the invite email (English and Hindi, link to
`/authority`) is sent by the outbox. Audited `invite.create` (role and scope, never the email).

| Status | Code | When |
| ------ | ---- | ---- |
| 201 | | `{ id, email, role, cityId, departmentId, stateCode, stateName, cityName, departmentName, status: "pending", expiresAt, createdAt }` (`cityId` is `null` for a desk) |
| 400 | `VALIDATION_ERROR` | Bad email, role or scope, extra keys |
| 403 | `FORBIDDEN` | A role at or above the actor's, another city or its department |
| 409 | `USER_EXISTS` | The email already has an account (change their role in Users instead) |
| 409 | `CONFLICT` | The email already has a pending invite (a lapsed one doesn't count) |

**GET /api/admin/invites?cityId=&cursor=&limit=**: pending, unexpired invites, newest first, cursor pages (1-50,
default 20). A city admin sees their own city; a super admin all, or one `cityId`. Items as in the 201 above.

`GET /api/admin/users` also takes `departmentId` (M6): that department's people, still inside the actor's
scope (another city's department lists nobody for a city admin). Index `{ departmentId, createdAt, _id }`.
Rows carry `username` (M7-USERNAME). `q` also matches a username prefix; a `q` starting with `@` (`@asha`)
searches usernames only (anchored, on the unique username index).

**DELETE /api/admin/invites/:id**: withdraws a pending invite, `204`. Audited `invite.revoke`. Another city's,
a missing or a no-longer-pending invite is `404`; an invite at or above the actor's level is `403`.

### GET /api/admin/waitlist?limit=

`city:onboard` (super_admin, MFA). The pincodes with the most waitlist sign-ups, most first, ties by pin;
`limit` 1-50 (default 20). A top-N report, so no cursor. Email hashes are never returned.

```bash
curl -s "http://localhost:5001/api/admin/waitlist?limit=2" -H "Authorization: Bearer $TOKEN"
# 200 {"items":[{"pin":"110001","count":3,"latestAt":"...","district":"New Delhi","state":"Delhi","isServed":false}]}
```

## Community (M3)

Reads: signed in (`profile:read_own`). Writes: verified, `post:create`. All `no-store`, cursor pages (max 50).
Posts, comments and moderation rows name the author as `"author": { "username": "meera_1a2b" }` (M7-USERNAME;
`null` for an account not migrated yet): never the full name or email.

| Route | Notes |
| --- | --- |
| `GET /api/community/posts?pincode=&cursor=&limit=` | Published posts of any pincode, newest first |
| `POST /api/community/posts` | `{ title 5-100, body 10-2000 }`, into your home pincode; 5 a day. `400 PINCODE_REQUIRED` without one, `400 PINCODE_NOT_SERVED` when it isn't served or its city is onboarding |
| `GET /api/community/posts/:id` | Hidden posts only for the author and moderators; deleted is `404` |
| `DELETE /api/community/posts/:id` | Your own only; someone else's is the same `404` |
| `GET /api/community/posts/:id/comments` | Published comments, oldest first |
| `POST /api/community/posts/:id/comments` | `{ body 1-1000, parentId? }` (one level of replies); 30 an hour |
| `DELETE /api/community/comments/:id` | Your own only |
| `POST /api/community/flags` | `{ targetType: post\|comment, targetId, reason }`; once per person (a repeat is the same `200`); the 3rd flag hides it; 30 an hour |

## Moderation (M3)

`post:moderate` (moderator, city_admin, super_admin; MFA from level 4), scoped to the actor's city.

| Route | Notes |
| --- | --- |
| `GET /api/moderation/queue?type=post\|comment&status=hidden\|published` | Content to review, newest first |
| `POST /api/moderation/:type/:id` | `{ action: hide\|restore\|delete, reason? }`; audited (`post.*`, `comment.*`, never the text) |

## Help chat (M3)

### POST /api/chat

Signed in, 20 per 10 minutes. `{ message 1-1000 }`. Nothing is stored. Ticket ids in the message are answered from
the database (your own, or anything in your scope for staff); another person's ticket answers like a missing one.
"My tickets" lists your last 5. Anything else goes to Gemini with emails and phone numbers removed; without a key
the answer is `{ "kind": "fallback" }`. Kinds: `ticket`, `list`, `general`, `fallback`.

## City settings (M3)

`user:promote` (city_admin own city, super_admin any with `cityId`), MFA.

| Route | Notes |
| --- | --- |
| `GET /api/admin/city-settings?cityId=` | Per category: department (or triage), respond and resolve hours, whether hours are the city's or national, and `areaCount` (area rows overriding the default, M6-AREA) |
| `GET /api/admin/city-settings/pincodes?cityId=&q=&cursor=&limit=` | M6-AREA: the city's served pincodes in pin order, `{ items: [{ pin, localities (first 3) }], nextCursor }` (the last pin). `q` is a pin prefix (digits) or a locality prefix; `limit` 1-50 (default 20) |
| `PUT /api/admin/city-settings/:category` | `{ cityId?, departmentId \| null, respondHours, resolveHours }` (1 h to 90 days); audited `city.category_update` |

## Audit log

### GET /api/admin/audit?action=&targetType=&targetId=&cursor=&limit=

`audit:read` (city_admin: rows of their own city; super_admin: all), MFA. Newest first, cursor pages (max 50).
Filters are the known `action` and `targetType` values (now including `department.create`, `department.update`,
`department.coverage`, `invite.create`, `invite.revoke`, `invite.accept` (M6) and the `department` and `invite`
targets). Snapshots hold only allow-listed keys, never free text.

