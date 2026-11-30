import { getOverview } from "../services/overviewService.js";

export async function overview(req, res) {
  res.json(await getOverview(req.user, req.valid.query));
}
