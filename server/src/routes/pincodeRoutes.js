// Public pincode routes (no sign-in): the report wizard looks up and checks a pin before the user signs in.
import { Router } from "express";
import { validate } from "../middleware/validate.js";
import { none } from "../validators/me.js";
import { ipRateLimit } from "../middleware/userRateLimit.js";
import {
  checkPoint,
  locate,
  lookup,
  openIssue,
  openIssues,
  openIssuesNational,
} from "../controllers/pincodeController.js";
import { openIssuesQuery, publicIssuesQuery, ticketParams } from "../validators/issues.js";
import { checkPointBody, lookupParams, pinParams } from "../validators/pincodes.js";

export const pincodeRoutes = Router();
// GET /api/open-issues (M4-PUB): public, the whole country.
export const openIssueRoutes = Router();

// Dragging a pin fires a check per drop; 60 per minute per IP is plenty for a person, not for a scraper.
const checkLimit = ipRateLimit({ windowMs: 60_000, limit: 60 });
// One lookup per typed pincode; 30 per minute stops someone walking the whole directory quickly.
const lookupLimit = ipRateLimit({ windowMs: 60_000, limit: 30 });

// m5 step 09: POST so coordinates never sit in a URL or an access log. Before "/:pin".
pincodeRoutes.post("/locate", checkLimit, validate({ body: checkPointBody, query: none }), locate);

pincodeRoutes.get("/:pin", lookupLimit, validate({ params: lookupParams }), lookup);

// Public open issues (M4-PUB). Same budget as check-point: a person browsing, not a crawler.
pincodeRoutes.get(
  "/:pin/issues",
  checkLimit,
  validate({ params: pinParams, query: publicIssuesQuery }),
  openIssues,
);

pincodeRoutes.post(
  "/:pin/check-point",
  checkLimit,
  validate({ params: pinParams, body: checkPointBody }),
  checkPoint,
);

openIssueRoutes.get("/", checkLimit, validate({ query: openIssuesQuery }), openIssuesNational);
openIssueRoutes.get(
  "/:ticketId",
  checkLimit,
  validate({ params: ticketParams, query: none }),
  openIssue,
);
