// M7-REACT: Helpful (one per person, a count that never goes negative) and polls (one vote per person,
// totals hidden until closed, options locked after the first vote).
import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import request from "supertest";
import { useFakeAuth0 } from "../helpers/authSeam.js";
import { seedUser, useTestDb } from "../helpers/testDb.js";
import { as, seedIssueWorld } from "../helpers/issueWorld.js";
import { BlogPost } from "../../src/models/BlogPost.js";
import { BlogPollVote } from "../../src/models/BlogPollVote.js";
import { BlogReaction } from "../../src/models/BlogReaction.js";

vi.mock("../../src/middleware/auth.js", async (orig) =>
  (await import("../helpers/authSeam.js")).authModule(await orig()),
);

const { createApp } = await import("../../src/app.js");

useTestDb();
useFakeAuth0();
let app;
const MFA = { mfa: true };
const POLL = { question: "Which road first?", options: ["Mall Road", "GT Road", "Bus stand"] };

let w;
let slug;
let postId;
beforeEach(async () => {
  app = createApp(); // fresh per-user limiter
  w = await seedIssueWorld();
  const made = await as(app, w.root, MFA).post("/api/admin/blog").send({
    scope: "india",
    title: "Which road should we fix first?",
    body: "Tell us which road needs work most. We start with the winner.",
    status: "published",
    poll: POLL,
  });
  expect(made.status).toBe(201);
  ({ slug, id: postId } = made.body);
});
afterEach(() => vi.useRealTimers());

const helpful = (user, method = "put") => as(app, user)[method](`/api/blog/${slug}/helpful`);
const voteAs = (user, optionId) =>
  as(app, user).post(`/api/blog/${slug}/poll/vote`).send({ optionId });
const mine = (user) => as(app, user).get(`/api/blog/${slug}/mine`);
const publicPost = () => request(app).get(`/api/blog/${slug}`);
const edit = (body) => as(app, w.root, MFA).patch(`/api/admin/blog/${postId}`).send(body);

describe("Helpful", () => {
  it("turns on once per person, off again, and the count follows without going negative", async () => {
    expect((await helpful(w.citizen)).body).toEqual({ helpful: true, helpfulCount: 1 });
    expect((await helpful(w.citizen)).body).toEqual({ helpful: true, helpfulCount: 1 }); // repeat
    expect((await helpful(w.reporter)).body.helpfulCount).toBe(2);
    expect((await helpful(w.citizen, "delete")).body).toEqual({ helpful: false, helpfulCount: 1 });
    expect((await helpful(w.citizen, "delete")).body).toEqual({ helpful: false, helpfulCount: 1 });
    expect((await publicPost()).body.helpfulCount).toBe(1);
    expect(await BlogReaction.countDocuments({})).toBe(1);
  });

  it("ten parallel taps by one person count once", async () => {
    await Promise.all(Array.from({ length: 10 }, () => helpful(w.citizen)));
    expect((await BlogPost.findById(postId).lean()).helpfulCount).toBe(1);
  });

  it("needs a verified resident or staff; a draft or unknown post is 404", async () => {
    expect((await request(app).put(`/api/blog/${slug}/helpful`)).status).toBe(401);
    expect((await helpful(w.state)).status).toBe(403); // no issue:create
    const unverified = await seedUser("citizen", {}, { emailVerified: false });
    expect(
      (await as(app, unverified, { email_verified: false }).put(`/api/blog/${slug}/helpful`))
        .status,
    ).toBe(403);
    await edit({ status: "draft" });
    expect((await helpful(w.citizen)).status).toBe(404);
  });
});

describe("polls", () => {
  it("an open poll shows its options to everyone, but no totals", async () => {
    const res = await publicPost();
    expect(res.body.poll).toEqual({
      question: POLL.question,
      closesAt: null,
      closed: false,
      options: [
        { id: "o1", label: "Mall Road" },
        { id: "o2", label: "GT Road" },
        { id: "o3", label: "Bus stand" },
      ],
    });
    await voteAs(w.citizen, "o2");
    expect(JSON.stringify((await publicPost()).body.poll)).not.toContain("votes");
  });

  it("one vote per person: the voter sees the totals; a second vote is 409 ALREADY_VOTED", async () => {
    const first = await voteAs(w.citizen, "o2");
    expect(first.status).toBe(200);
    expect(first.body.vote).toBe("o2");
    expect(first.body.poll.totalVotes).toBe(1);
    expect(first.body.poll.options[1]).toEqual({ id: "o2", label: "GT Road", votes: 1 });
    const again = await voteAs(w.citizen, "o1");
    expect(again.status).toBe(409);
    expect(again.body.error.code).toBe("ALREADY_VOTED");
    expect((await mine(w.citizen)).body).toMatchObject({ helpful: false, vote: "o2" });
    expect((await mine(w.reporter)).body).toEqual({ helpful: false, vote: null, poll: null });
  });

  it("parallel votes by one person count once", async () => {
    const answers = await Promise.all(["o1", "o2", "o3", "o1"].map((o) => voteAs(w.citizen, o)));
    expect(answers.filter((r) => r.status === 200)).toHaveLength(1);
    const post = await BlogPost.findById(postId).lean();
    expect(post.poll.options.reduce((n, o) => n + o.votes, 0)).toBe(1);
    expect(await BlogPollVote.countDocuments({})).toBe(1);
  });

  it("an unknown option is 400; a post without a poll is 404", async () => {
    expect((await voteAs(w.citizen, "o4")).status).toBe(400);
    expect((await voteAs(w.citizen, "o9")).status).toBe(400);
    await edit({ poll: null });
    expect((await voteAs(w.citizen, "o1")).status).toBe(404);
  });

  it("closes at its date: then votes are 409 POLL_CLOSED and the totals are public", async () => {
    vi.useFakeTimers({ toFake: ["Date"] });
    const now = new Date();
    await edit({ poll: { ...POLL, closesAt: new Date(now.getTime() + 3600_000).toISOString() } });
    await voteAs(w.citizen, "o1");
    vi.setSystemTime(new Date(now.getTime() + 2 * 3600_000));
    const late = await voteAs(w.reporter, "o2");
    expect(late.status).toBe(409);
    expect(late.body.error.code).toBe("POLL_CLOSED");
    const res = await publicPost();
    expect(res.body.poll).toMatchObject({ closed: true, totalVotes: 1 });
    expect(res.body.poll.options[0].votes).toBe(1);
  });

  it("can change until the first vote; then a change or removal is 409 POLL_LOCKED (the same poll is fine)", async () => {
    const changed = await edit({ poll: { ...POLL, options: ["Mall Road", "GT Road"] } });
    expect(changed.status).toBe(200);
    expect(changed.body.poll.options).toHaveLength(2);
    await voteAs(w.citizen, "o1");
    const locked = await edit({ poll: { ...POLL, options: ["Mall Road", "Station Road"] } });
    expect(locked.status).toBe(409);
    expect(locked.body.error.code).toBe("POLL_LOCKED");
    expect((await edit({ poll: null })).status).toBe(409);
    const same = await edit({
      poll: { ...POLL, options: ["Mall Road", "GT Road"] },
      title: "New title here",
    });
    expect(same.status).toBe(200);
    expect(same.body.poll.totalVotes).toBe(1); // the author's editor sees the totals
  });

  it("refuses bad polls: one option, five options, a past closing date", async () => {
    expect((await edit({ poll: { ...POLL, options: ["Only one"] } })).status).toBe(400);
    expect((await edit({ poll: { ...POLL, options: ["a", "b", "c", "d", "e"] } })).status).toBe(
      400,
    );
    const past = await edit({ poll: { ...POLL, closesAt: "2020-01-01T00:00:00.000Z" } });
    expect(past.status).toBe(400);
  });

  it("deleting a post deletes its reactions and votes", async () => {
    await helpful(w.citizen);
    await voteAs(w.citizen, "o1");
    expect((await as(app, w.root, MFA).delete(`/api/admin/blog/${postId}`)).status).toBe(204);
    expect(await BlogReaction.countDocuments({})).toBe(0);
    expect(await BlogPollVote.countDocuments({})).toBe(0);
  });
});
