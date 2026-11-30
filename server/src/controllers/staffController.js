import { listStaffQueue } from "../services/issueQueryService.js";
import { listMembers } from "../services/issueAssigneeService.js";

export async function queue(req, res) {
  res.json(await listStaffQueue(req.user, req.valid.query));
}

export async function members(req, res) {
  res.json(await listMembers(req.user, req.valid.query));
}
