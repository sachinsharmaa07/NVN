import { describe, it, expect } from "vitest";
import { nextPoll, pollView, samePoll, toPoll } from "../../src/utils/blogPoll.js";

const NOW = new Date("2026-12-01T06:00:00.000Z");
const later = new Date(NOW.getTime() + 3600_000).toISOString();
const input = { question: "Which road first?", options: ["A", "B"], closesAt: later };
const stored = (votes = [0, 0]) => ({
  ...toPoll(input, NOW),
  options: toPoll(input, NOW).options.map((o, i) => ({ ...o, votes: votes[i] })),
});

describe("blog polls", () => {
  it("toPoll numbers the options and refuses a past closing date", () => {
    expect(toPoll(input, NOW).options).toEqual([
      { id: "o1", label: "A", votes: 0 },
      { id: "o2", label: "B", votes: 0 },
    ]);
    expect(() => toPoll({ ...input, closesAt: "2020-01-01T00:00:00Z" }, NOW)).toThrow(/future/);
  });

  it("samePoll ignores votes and compares dates by instant", () => {
    expect(samePoll(stored([3, 1]), input)).toBe(true);
    expect(samePoll(stored(), { ...input, closesAt: new Date(later).toISOString() })).toBe(true);
    expect(samePoll(stored(), { ...input, options: ["A", "C"] })).toBe(false);
    expect(samePoll(null, input)).toBe(false);
  });

  it("nextPoll: nothing to write, a new poll, a removal, or locked after votes", () => {
    expect(nextPoll(stored(), undefined, NOW)).toBeUndefined();
    expect(nextPoll(null, null, NOW)).toBeUndefined();
    expect(nextPoll(stored([2, 0]), input, NOW)).toBeUndefined(); // same poll: fine even with votes
    expect(nextPoll(stored(), null, NOW)).toBeNull();
    expect(nextPoll(stored(), { ...input, options: ["A", "C"] }, NOW).options[1].label).toBe("C");
    expect(() => nextPoll(stored([1, 0]), null, NOW)).toThrow(/can't change/);
  });

  it("pollView hides totals while open, shows them when closed or to a voter", () => {
    const open = pollView(stored([3, 1]), NOW);
    expect(open.closed).toBe(false);
    expect(JSON.stringify(open)).not.toMatch(/votes/i);
    expect(pollView(stored([3, 1]), NOW, { withVotes: true }).totalVotes).toBe(4);
    const closed = pollView(stored([3, 1]), new Date(NOW.getTime() + 7200_000));
    expect(closed).toMatchObject({ closed: true, totalVotes: 4 });
    expect(pollView(null, NOW)).toBeNull();
  });
});
