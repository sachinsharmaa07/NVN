import { unsubscribe } from "../services/unsubscribeService.js";

export async function unsubscribeEmails(req, res) {
  res.json(await unsubscribe(req.valid.query));
}
