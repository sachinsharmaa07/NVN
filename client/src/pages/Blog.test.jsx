import { fireEvent, screen, waitFor, within } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { authState, fakeFetch, people, renderWithAuth } from "@/test/renderWithAuth";
import { Blog } from "./Blog";
import { BlogAuthor } from "./BlogAuthor";
import { BlogPost } from "./BlogPost";

afterEach(() => vi.unstubAllGlobals());

const post = (id, over = {}) => ({
  id,
  slug: `post-${id}`,
  title: `Post ${id}`,
  excerpt: "Short summary.",
  status: "published",
  publishedAt: "2026-11-25T06:30:00.000Z",
  author: { name: "Asha Rao", role: "city_admin", username: "asha_k7f2" },
  scope: "india",
  tags: [],
  readingMinutes: 2,
  cover: null,
  ...over,
});
const cover = { url: "https://res.cloudinary.com/x/image/upload/a.jpg", alt: "Road" };
const page = (items) => [200, { items, nextCursor: null }];
const lookup = [200, { pin: "144601", state: "Punjab", stateCode: "PB", served: true }];
const urls = (spy) => spy.mock.calls.map(([u]) => String(u));

function renderBlog(table, user = { ...people.citizen, defaultPincode: "144601" }) {
  const spy = fakeFetch({
    "/api/blog": page([post("1")]),
    "/api/pincodes/144601": lookup,
    ...table,
  });
  vi.stubGlobal("fetch", spy);
  renderWithAuth(<Blog />, {
    auth: authState("verified", { user }),
    path: "/blog",
    routePath: "/blog",
  });
  return spy;
}

describe("Blog list (M7-BLOG)", () => {
  // A shared ?area=state link carries no pincode: the reader may have none, or one we can't place.
  it.each([
    ["no pincode of their own", { ...people.citizen, defaultPincode: undefined }],
    ["a pincode we don't know", { ...people.citizen, defaultPincode: "999999" }],
  ])("a shared 'your state' link still lists posts for a reader with %s", async (_, user) => {
    const spy = fakeFetch({
      "/api/blog": page([post("1")]),
      "/api/pincodes/999999": [404, { error: { code: "PINCODE_NOT_FOUND", message: "x" } }],
    });
    vi.stubGlobal("fetch", spy);
    renderWithAuth(<Blog />, {
      auth: authState("verified", { user }),
      path: "/blog?area=state",
      routePath: "/blog",
    });
    expect(await screen.findByText("Post 1", {}, { timeout: 4000 })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "All posts" })).toHaveAttribute(
      "aria-pressed",
      "true",
    );
  });

  it("starts on the reader's pincode, and each chip asks for its own list", async () => {
    const spy = renderBlog();
    await screen.findByText("Post 1");
    expect(urls(spy).some((u) => u.includes("/api/blog?") && u.includes("pincode=144601"))).toBe(
      true,
    );
    expect(screen.getByRole("button", { name: /Pincode 144601/ })).toHaveAttribute(
      "aria-pressed",
      "true",
    );

    fireEvent.click(screen.getByRole("button", { name: "All of India" }));
    await waitFor(() => expect(urls(spy).some((u) => u.includes("scope=india"))).toBe(true));

    fireEvent.click(await screen.findByRole("button", { name: "Punjab" })); // after the lookup
    await waitFor(() => expect(urls(spy).some((u) => u.includes("state=PB"))).toBe(true));

    fireEvent.click(screen.getByRole("button", { name: "Potholes" }));
    await waitFor(() =>
      expect(urls(spy).some((u) => u.includes("state=PB") && u.includes("tag=pothole"))).toBe(true),
    );
  });

  it("with no pincode starts on All posts and offers to choose one", async () => {
    const spy = renderBlog({}, people.citizen);
    await screen.findByText("Post 1");
    expect(screen.getByRole("button", { name: "All posts" })).toHaveAttribute(
      "aria-pressed",
      "true",
    );
    expect(urls(spy).find((u) => u.includes("/api/blog?"))).not.toMatch(/pincode|state|scope/);
    fireEvent.click(screen.getByRole("button", { name: "Choose your pincode" }));
    fireEvent.change(screen.getByLabelText("Your pincode"), { target: { value: "144601" } });
    fireEvent.click(screen.getByRole("button", { name: "Show posts" }));
    await waitFor(() => expect(urls(spy).some((u) => u.includes("pincode=144601"))).toBe(true));
  });

  it("the newest post is the lead card only when it has a cover", async () => {
    renderBlog({ "/api/blog": page([post("1", { cover }), post("2")]) });
    expect(await screen.findByRole("heading", { level: 2, name: "Post 1" })).toBeInTheDocument();
    expect(screen.getByRole("heading", { level: 3, name: "Post 2" })).toBeInTheDocument();
  });

  it("without a cover every post is a card, and a card shows its topics and reading time", async () => {
    renderBlog({ "/api/blog": page([post("1", { tags: ["guide"] })]) });
    const title = await screen.findByRole("heading", { level: 3, name: "Post 1" });
    const card = title.closest("a");
    expect(within(card).getByText("Guide")).toBeInTheDocument();
    expect(within(card).getByText(/2 min read/)).toBeInTheDocument();
    expect(screen.queryByRole("heading", { level: 2, name: "Post 1" })).toBeNull();
  });
});

describe("Blog post (M7-BLOG)", () => {
  const body = "## One\n\nText.\n\n## Two\n\nText.\n\n## Two\n\nAgain.";
  const renderPost = (over = {}) => {
    vi.stubGlobal(
      "fetch",
      fakeFetch({
        "/api/blog/post-1": [200, { ...post("1"), body, ...over }],
        "/api/blog/authors/": [
          200,
          { author: {}, items: [post("1"), post("9")], nextCursor: null },
        ],
        "/api/blog?": page([post("1"), post("8")]),
      }),
    );
    renderWithAuth(<BlogPost />, {
      auth: authState("signedOut"),
      path: "/blog/post-1",
      routePath: "/blog/:slug",
    });
  };

  it("lists the ## headings as links to their anchors (repeats get their own id)", async () => {
    renderPost();
    const nav = await screen.findByRole("navigation", { name: "In this post" });
    const links = within(nav).getAllByRole("link");
    expect(links.map((a) => a.getAttribute("href"))).toEqual(["#h-one", "#h-two", "#h-two-2"]);
    for (const a of links) {
      expect(document.getElementById(a.getAttribute("href").slice(1))).not.toBeNull();
    }
  });

  it("Share copies the link where there is no share sheet", async () => {
    const writeText = vi.fn(async () => {});
    vi.stubGlobal("navigator", { ...navigator, share: undefined, clipboard: { writeText } });
    renderPost();
    fireEvent.click(await screen.findByRole("button", { name: "Share" }));
    await waitFor(() => expect(writeText).toHaveBeenCalledWith(window.location.href));
  });

  it("links the author, and shows more from them and for the area without this post", async () => {
    renderPost();
    expect(await screen.findByRole("link", { name: "@asha_k7f2" })).toHaveAttribute(
      "href",
      "/blog/by/asha_k7f2",
    );
    const fromAuthor = await screen.findByRole("region", { name: "More from @asha_k7f2" });
    expect(within(fromAuthor).getByText("Post 9")).toBeInTheDocument();
    expect(within(fromAuthor).queryByText("Post 1")).toBeNull();
    const forArea = await screen.findByRole("region", { name: "More for All of India" });
    expect(within(forArea).getByText("Post 8")).toBeInTheDocument();
  });
});

describe("Blog author page (M7-BLOG)", () => {
  const renderAuthor = (answer) => {
    vi.stubGlobal("fetch", fakeFetch({ "/api/blog/authors/asha_k7f2": answer }));
    renderWithAuth(<BlogAuthor />, {
      auth: authState("signedOut"),
      path: "/blog/by/asha_k7f2",
      routePath: "/blog/by/:username",
    });
  };
  const author = {
    username: "asha_k7f2",
    name: "Asha Rao",
    role: "city_admin",
    area: "Kapurthala",
  };

  it("shows who they are, where they write for, and their posts", async () => {
    renderAuthor([200, { author, items: [post("1", { cover })], nextCursor: null }]);
    expect(await screen.findByRole("heading", { level: 1, name: "Asha Rao" })).toBeInTheDocument();
    expect(screen.getByText("Writes for Kapurthala.")).toBeInTheDocument();
    expect(screen.getByText("@asha_k7f2")).toBeInTheDocument();
    expect(screen.getByRole("heading", { level: 3, name: "Post 1" })).toBeInTheDocument(); // no lead here
  });

  it("an author with no posts yet", async () => {
    renderAuthor([200, { author, items: [], nextCursor: null }]);
    expect(await screen.findByText("No posts yet")).toBeInTheDocument();
  });

  it("an unknown author is the designed not-found", async () => {
    renderAuthor([404, { error: { code: "NOT_FOUND", message: "x" } }]);
    expect(
      await screen.findByRole("heading", { level: 1, name: "Author not found" }),
    ).toBeInTheDocument();
  });
});
