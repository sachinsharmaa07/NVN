import { fireEvent, screen, waitFor, within } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { authState, fakeFetch, people, renderWithAuth } from "@/test/renderWithAuth";
import { BlogPost } from "@/pages/BlogPost";
import { EditorForm } from "./BlogEditorForm";

// jsdom never upgrades NumberFlow's custom element, so a changing count would throw; show the plain number.
vi.mock("@number-flow/react", () => ({
  default: ({ value }) => <span aria-hidden="true">{value}</span>,
}));

afterEach(() => vi.unstubAllGlobals());

const options = [
  { id: "o1", label: "Mall Road" },
  { id: "o2", label: "GT Road" },
];
const post = (over = {}) => ({
  id: "p1",
  slug: "post-1",
  title: "Which road first?",
  excerpt: "",
  body: "Tell us which road needs work most.",
  status: "published",
  publishedAt: "2026-11-25T06:30:00.000Z",
  author: { name: "Asha Rao", role: "city_admin", username: "asha_k7f2" },
  scope: "india",
  tags: [],
  readingMinutes: 1,
  cover: null,
  helpfulCount: 2,
  poll: { question: "Which road should we fix first?", closesAt: null, closed: false, options },
  ...over,
});
const noVote = [200, { helpful: false, vote: null, poll: null }];
const voted = {
  question: "Which road should we fix first?",
  closesAt: null,
  closed: false,
  options: [
    { ...options[0], votes: 0 },
    { ...options[1], votes: 1 },
  ],
  totalVotes: 1,
};

function renderPost(table, auth = authState("verified", { user: people.citizen })) {
  const spy = fakeFetch({
    "/api/blog/post-1": [200, post()],
    "/mine": noVote, // matched later in the URL than "/api/blog/post-1", so it wins
    "/api/blog/authors/": [200, { author: {}, items: [], nextCursor: null }],
    "/api/blog?": [200, { items: [], nextCursor: null }],
    ...table,
  });
  vi.stubGlobal("fetch", spy);
  const view = renderWithAuth(<BlogPost />, {
    auth,
    path: "/blog/post-1",
    routePath: "/blog/:slug",
  });
  return { spy, ...view };
}
const helpful = () => screen.findByRole("button", { name: /Helpful/ });

describe("Helpful (M7-REACT)", () => {
  it("turns on at once and keeps the server's count", async () => {
    renderPost({ "/helpful": [200, { helpful: true, helpfulCount: 7 }] });
    const button = await helpful();
    await waitFor(() => expect(button).toBeEnabled());
    expect(button).toHaveAccessibleName("Helpful 2");
    fireEvent.click(button);
    await waitFor(() => expect(button).toHaveAttribute("aria-pressed", "true"));
    await waitFor(() => expect(button).toHaveAccessibleName("Helpful 7"));
  });

  it("goes back when the server says no", async () => {
    let fail;
    const held = new Promise((resolve) => (fail = resolve));
    renderPost({});
    const base = globalThis.fetch;
    // The refusal waits until the optimistic state has been checked.
    vi.stubGlobal("fetch", async (url, init) => {
      if (!String(url).includes("/helpful")) return base(url, init);
      await held;
      return new Response(JSON.stringify({ error: { code: "INTERNAL", message: "x" } }), {
        status: 500,
        headers: { "Content-Type": "application/json" },
      });
    });
    const button = await helpful();
    await waitFor(() => expect(button).toBeEnabled());
    fireEvent.click(button);
    await waitFor(() => expect(button).toHaveAccessibleName("Helpful 3")); // optimistic
    expect(button).toHaveAttribute("aria-pressed", "true");
    fail();
    await waitFor(() => expect(button).toHaveAccessibleName("Helpful 2"));
    expect(button).toHaveAttribute("aria-pressed", "false");
  });

  it("signed out, it asks you to sign in instead", async () => {
    const { openSignIn, spy } = renderPost({}, authState("signedOut"));
    fireEvent.click(await helpful());
    expect(openSignIn).toHaveBeenCalledWith({ returnTo: "/blog/post-1" });
    expect(spy.mock.calls.some(([u]) => String(u).includes("/helpful"))).toBe(false);
  });
});

describe("poll (M7-REACT)", () => {
  it("is a named radio group with no totals; voting shows the results with your vote marked", async () => {
    const { spy } = renderPost({ "/poll/vote": [200, { vote: "o2", poll: voted }] });
    const group = await screen.findByRole("radiogroup", {
      name: "Which road should we fix first?",
    });
    expect(within(group).getAllByRole("radio")).toHaveLength(2);
    expect(screen.queryByText(/%/)).toBeNull();
    const vote = screen.getByRole("button", { name: "Vote" });
    expect(vote).toBeDisabled();
    fireEvent.click(within(group).getByRole("radio", { name: "GT Road" }));
    fireEvent.click(vote);
    expect(await screen.findByText("100%, 1 vote")).toBeInTheDocument();
    expect(screen.getByText("Your vote")).toBeInTheDocument();
    expect(screen.getByText("1 vote in all")).toBeInTheDocument();
    expect(screen.queryByRole("radiogroup")).toBeNull();
    const call = spy.mock.calls.find(([u]) => String(u).includes("/poll/vote"));
    expect(JSON.parse(call[1].body)).toEqual({ optionId: "o2" });
  });

  it("says so when you had already voted", async () => {
    renderPost({ "/poll/vote": [409, { error: { code: "ALREADY_VOTED", message: "x" } }] });
    fireEvent.click(await screen.findByRole("radio", { name: "Mall Road" }));
    fireEvent.click(screen.getByRole("button", { name: "Vote" }));
    expect(await screen.findByText("You've already voted in this poll.")).toBeInTheDocument();
  });

  it("a closed poll shows its results to anyone, signed out included", async () => {
    const closed = { ...voted, closed: true, closesAt: "2026-11-30T18:29:59.000Z" };
    renderPost({ "/api/blog/post-1": [200, post({ poll: closed })] }, authState("signedOut"));
    expect(await screen.findByText("Closed")).toBeInTheDocument();
    expect(screen.getByText("0%, 0 votes")).toBeInTheDocument();
    expect(screen.queryByRole("radiogroup")).toBeNull();
  });
});

describe("editor poll (M7-REACT)", () => {
  const renderEditor = (loaded, table = {}) => {
    const spy = fakeFetch({ "/api/admin/blog": [200, { ...post(), id: "p1" }], ...table });
    vi.stubGlobal("fetch", spy);
    renderWithAuth(<EditorForm id={loaded ? "p1" : undefined} loaded={loaded} />, {
      auth: authState("admin"),
    });
    return spy;
  };
  const sentPoll = (spy) =>
    JSON.parse(spy.mock.calls.find(([, i]) => i?.method === "PATCH")[1].body).poll;
  const editable = { ...post(), poll: { ...post().poll, totalVotes: 0 } };

  it("adds a poll with up to four options and sends it on save", async () => {
    const spy = renderEditor({ ...editable, poll: null });
    fireEvent.click(screen.getByRole("button", { name: "Add a poll" }));
    fireEvent.change(screen.getByLabelText("Question"), { target: { value: "Which road first?" } });
    fireEvent.change(screen.getByLabelText("Option 1"), { target: { value: "Mall Road" } });
    fireEvent.change(screen.getByLabelText("Option 2"), { target: { value: "GT Road" } });
    fireEvent.click(screen.getByRole("button", { name: "Add option" }));
    fireEvent.click(screen.getByRole("button", { name: "Add option" }));
    expect(screen.queryByRole("button", { name: "Add option" })).toBeNull(); // four is the most
    fireEvent.click(screen.getByRole("button", { name: "Remove option 4" }));
    fireEvent.change(screen.getByLabelText("Option 3"), { target: { value: "Bus stand" } });
    fireEvent.click(screen.getByRole("button", { name: "Save changes" }));
    await waitFor(() =>
      expect(sentPoll(spy)).toEqual({
        question: "Which road first?",
        options: ["Mall Road", "GT Road", "Bus stand"],
        closesAt: null,
      }),
    );
  });

  it("an empty option stops the save and says why", () => {
    const spy = renderEditor({ ...editable, poll: null });
    fireEvent.click(screen.getByRole("button", { name: "Add a poll" }));
    fireEvent.change(screen.getByLabelText("Question"), { target: { value: "Which road first?" } });
    fireEvent.click(screen.getByRole("button", { name: "Save changes" }));
    expect(
      screen.getByText("Write a question of 5 to 140 characters and 2 to 4 options."),
    ).toBeInTheDocument();
    expect(spy.mock.calls.some(([, i]) => i?.method === "PATCH")).toBe(false);
  });

  it("a poll with votes is read-only and not sent again", async () => {
    const spy = renderEditor({ ...editable, poll: { ...voted, totalVotes: 3 } });
    expect(
      screen.getByText("3 people have voted, so the poll can't change any more."),
    ).toBeInTheDocument();
    expect(screen.queryByLabelText("Question")).toBeNull();
    fireEvent.click(screen.getByRole("button", { name: "Save changes" }));
    await waitFor(() => expect(spy.mock.calls.some(([, i]) => i?.method === "PATCH")).toBe(true));
    expect(sentPoll(spy)).toBeUndefined();
  });

  it.each([
    ["with votes", 3],
    ["without votes", 0],
  ])(
    "a post whose poll has closed (%s) still saves, and the poll isn't sent",
    async (_n, totalVotes) => {
      const closed = { ...voted, closed: true, closesAt: "2020-01-01T12:00:00.000Z", totalVotes };
      const spy = renderEditor({ ...editable, poll: closed });
      fireEvent.click(screen.getByRole("button", { name: "Save changes" }));
      await waitFor(() => expect(spy.mock.calls.some(([, i]) => i?.method === "PATCH")).toBe(true));
      expect(sentPoll(spy)).toBeUndefined();
    },
  );
});
