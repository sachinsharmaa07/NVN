import { createInvite, listInvites, revokeInvite } from "../services/inviteService.js";

const ctx = (req) => ({ ip: req.ip, requestId: req.id });

export async function create(req, res) {
  res.status(201).json(await createInvite(req.user, req.valid.body, ctx(req)));
}

export async function list(req, res) {
  res.json(await listInvites(req.user, req.valid.query));
}

export async function revoke(req, res) {
  await revokeInvite(req.user, req.valid.params.id, ctx(req));
  res.status(204).end();
}
