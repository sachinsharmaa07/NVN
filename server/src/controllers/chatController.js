import { answer, answerPublic } from "../services/chatService.js";

export async function chat(req, res) {
  res.json(await answer(req.user, req.valid.body, req.log));
}

export async function helpChat(req, res) {
  res.json(await answerPublic(req.valid.body, req.log));
}
