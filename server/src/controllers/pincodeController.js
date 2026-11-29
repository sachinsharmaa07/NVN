import { getPublicIssue } from "../services/publicIssueService.js";
import { listOpenByPincode } from "../services/issueQueryService.js";
import { checkPoint as check, locateByPoint, lookupPincode } from "../services/pincodeService.js";

export async function checkPoint(req, res) {
  res.json(await check(req.valid.params.pin, req.valid.body));
}

export async function lookup(req, res) {
  const pincode = await lookupPincode(req.valid.params.pin);
  // Directory data changes only on a re-import; a day of caching spares the API on every keystroke retry.
  res.set("Cache-Control", "public, max-age=86400");
  res.json(pincode);
}

// M4-PUB: public list of open issues; an unknown pincode is the same 404 as the lookup route.
export async function openIssues(req, res) {
  const page = await listOpenByPincode(req.valid.params.pin, req.valid.query);
  res.set("Cache-Control", "public, max-age=60"); // after the lookup, so a 404 is never cached
  res.json(page);
}

// M4-PUB: the newest open issues anywhere, for Home's map before a pincode is chosen.
export async function openIssuesNational(req, res) {
  const page = await listOpenByPincode(null, req.valid.query);
  res.set("Cache-Control", "public, max-age=60");
  res.json(page);
}

export async function locate(req, res) {
  res.set("Cache-Control", "no-store"); // coordinates in, never cached anywhere
  res.json(await locateByPoint(req.valid.body));
}

// m5 step 13: one public issue, for the track view after tapping a pin.
export async function openIssue(req, res) {
  const issue = await getPublicIssue(req.valid.params.ticketId);
  res.set("Cache-Control", "public, max-age=60");
  res.json(issue);
}
