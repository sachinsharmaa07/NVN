import { listByAuthor } from "../services/blogAuthorService.js";
import * as reader from "../services/blogReaderService.js";
import * as blog from "../services/blogService.js";

const ctx = (req) => ({ ip: req.ip, requestId: req.id });

export async function list(req, res) {
  res.set("Cache-Control", "public, max-age=60");
  res.json(await blog.listPublished(req.valid.query));
}

export async function byAuthor(req, res) {
  const answer = await listByAuthor(req.valid.params.username, req.valid.query);
  res.set("Cache-Control", "public, max-age=60");
  res.json(answer);
}

export async function one(req, res) {
  const post = await blog.getPublished(req.valid.params.slug);
  res.set("Cache-Control", "public, max-age=60");
  res.json(post);
}

export async function mine(req, res) {
  res.json(await blog.listMine(req.user, req.valid.query));
}

export async function forEdit(req, res) {
  res.json(await blog.getForEdit(req.user, req.valid.params.id));
}

export async function create(req, res) {
  res.status(201).json(await blog.createPost(req.user, req.valid.body, ctx(req)));
}

export async function update(req, res) {
  res.json(await blog.updatePost(req.user, req.valid.params.id, req.valid.body, ctx(req)));
}

export async function remove(req, res) {
  await blog.deletePost(req.user, req.valid.params.id, ctx(req));
  res.status(204).end();
}

// M7-REACT: a signed-in reader's Helpful and poll vote, and what they did on a post.
export async function helpfulOn(req, res) {
  res.json(await reader.setHelpful(req.user, req.valid.params.slug, true));
}

export async function helpfulOff(req, res) {
  res.json(await reader.setHelpful(req.user, req.valid.params.slug, false));
}

export async function vote(req, res) {
  res.json(await reader.vote(req.user, req.valid.params.slug, req.valid.body));
}

export async function readerState(req, res) {
  res.json(await reader.mine(req.user, req.valid.params.slug));
}
