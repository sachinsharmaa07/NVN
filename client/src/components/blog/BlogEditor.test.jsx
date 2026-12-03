import { fireEvent, screen, waitFor, within } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { authState, fakeFetch, renderWithAuth } from "@/test/renderWithAuth";
import { BlogBody } from "./BlogBody";
import { EditorForm } from "./BlogEditorForm";

afterEach(() => vi.unstubAllGlobals());

const ID = "NIV-2026-000123";
const openIssue = {
  ticketId: ID,
  title: "Deep pothole",
  category: "pothole",
  status: "in_progress",
  slaState: "on_track",
  onHold: false,
  expectedBy: "2026-12-03T06:30:00.000Z",
  department: "Roads",
  photo: null,
  afterPhoto: null,
  timeline: [{ status: "submitted", at: "2026-11-26T06:30:00.000Z" }],
};
const fixedIssue = {
  ...openIssue,
  status: "resolved",
  photo: "https://res.cloudinary.com/x/before.jpg",
  afterPhoto: "https://res.cloudinary.com/x/after.jpg",
  timeline: [...openIssue.timeline, { status: "resolved", at: "2026-11-29T06:30:00.000Z" }],
};

function renderBody(answer) {
  vi.stubGlobal("fetch", fakeFetch({ [`/api/open-issues/${ID}`]: answer }));
  renderWithAuth(<BlogBody body={`Fixed this week:\n\n${ID}\n\nThanks, Roads.`} />, {
    auth: authState("signedOut"),
  });
}

describe("ticket card in a post (M7-EMBED)", () => {
  it("an open report: status, department and expected-by", async () => {
    renderBody([200, openIssue]);
    const card = await screen.findByRole("region", { name: `Report ${ID}` });
    expect(within(card).getByText("Deep pothole")).toBeInTheDocument();
    expect(within(card).getByText(/Roads, Expected by 3 Dec 2026/)).toBeInTheDocument();
    expect(within(card).queryByRole("img")).toBeNull();
  });

  it("a fixed report: when, and its before and after photos", async () => {
    renderBody([200, fixedIssue]);
    const card = await screen.findByRole("region", { name: `Report ${ID}` });
    expect(within(card).getByText(/Fixed 29 Nov 2026/)).toBeInTheDocument();
    expect(within(card).getByRole("img", { name: "Before" })).toHaveAttribute(
      "src",
      fixedIssue.photo,
    );
    expect(within(card).getByRole("img", { name: "After" })).toBeInTheDocument();
  });

  it("a report that is no longer public says so, and the rest of the post still shows", async () => {
    renderBody([404, { error: { code: "NOT_FOUND", message: "x" } }]);
    expect(await screen.findByText("This report is no longer public.")).toBeInTheDocument();
    expect(screen.getByText("Thanks, Roads.")).toBeInTheDocument();
  });

  it("an ID inside a sentence stays text", async () => {
    const spy = fakeFetch({});
    vi.stubGlobal("fetch", spy);
    renderWithAuth(<BlogBody body={`See ${ID} for details.`} />, { auth: authState("signedOut") });
    expect(screen.getByText(`See ${ID} for details.`)).toBeInTheDocument();
    expect(spy).not.toHaveBeenCalled();
  });
});

describe("the editor (M7-BLOG)", () => {
  function renderEditor(table = {}) {
    const spy = fakeFetch(table);
    vi.stubGlobal("fetch", spy);
    renderWithAuth(<EditorForm />, { auth: authState("admin"), path: "/admin/blog/new" });
    return spy;
  }
  const body = () => screen.getByRole("textbox", { name: "Post" });
  const type = (value, caret = value.length) => {
    fireEvent.change(body(), { target: { value } });
    body().setSelectionRange(caret, caret);
  };

  it("Heading starts a new paragraph at the cursor; Bold wraps the selection", async () => {
    renderEditor();
    type("Hello");
    fireEvent.click(screen.getByRole("button", { name: "Heading" }));
    expect(body()).toHaveValue("Hello\n\n## ");
    type("Fix it now", 4);
    body().setSelectionRange(4, 6);
    fireEvent.click(screen.getByRole("button", { name: "Bold" }));
    expect(body()).toHaveValue("Fix **it** now");
  });

  it("Insert ticket checks the ID first: a missing one is refused, a public one goes in", async () => {
    renderEditor({
      "/api/open-issues/NIV-2026-000999": [404, { error: { code: "NOT_FOUND", message: "x" } }],
      [`/api/open-issues/${ID}`]: [200, openIssue],
    });
    type("Fixed this week:");
    fireEvent.click(screen.getByRole("button", { name: "Insert ticket" }));
    const dialog = await screen.findByRole("dialog", { name: "Insert a ticket card" });
    const field = within(dialog).getByLabelText("Ticket ID");
    fireEvent.change(field, { target: { value: "niv-2026-000999" } });
    fireEvent.click(within(dialog).getByRole("button", { name: "Insert" }));
    expect(await within(dialog).findByText("No public report has this ID.")).toBeInTheDocument();
    fireEvent.change(field, { target: { value: ID } });
    fireEvent.click(within(dialog).getByRole("button", { name: "Insert" }));
    await waitFor(() => expect(body()).toHaveValue(`Fixed this week:\n\n${ID}\n\n`));
  });

  // The dialog is a portal, but React still bubbles its form's submit up to the editor's form.
  it("Enter in the ticket box inserts the card without saving the post", async () => {
    const spy = fakeFetch({ [`/api/open-issues/${ID}`]: [200, openIssue] });
    vi.stubGlobal("fetch", spy);
    const published = {
      id: "b1",
      slug: "fixed-this-week-abc123",
      title: "Fixed this week",
      excerpt: "",
      body: "Twenty characters of text here.",
      status: "published",
      tags: [],
      scope: "india",
      cover: null,
      poll: null,
    };
    // A published post: a stray save here would put half-written edits live.
    renderWithAuth(<EditorForm id="b1" loaded={published} />, {
      auth: authState("admin"),
      path: "/admin/blog/b1",
    });
    fireEvent.click(screen.getByRole("button", { name: "Insert ticket" }));
    const dialog = await screen.findByRole("dialog", { name: "Insert a ticket card" });
    const box = within(dialog).getByRole("textbox");
    fireEvent.change(box, { target: { value: ID } });
    fireEvent.submit(box.closest("form"));
    await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());
    expect(body().value).toContain(ID);
    expect(spy.mock.calls.filter(([url]) => String(url).includes("/api/admin/blog"))).toEqual([]);
  });

  it("topics: up to three, then the rest switch off", () => {
    renderEditor();
    for (const name of ["Potholes", "Guide", "Update"]) {
      fireEvent.click(screen.getByRole("button", { name }));
    }
    expect(screen.getByRole("button", { name: "Fixed" })).toBeDisabled();
    expect(screen.getByRole("button", { name: "Potholes" })).toHaveAttribute(
      "aria-pressed",
      "true",
    );
  });

  it("counts title and summary characters", () => {
    renderEditor();
    fireEvent.change(screen.getByLabelText("Title"), { target: { value: "Roads" } });
    expect(screen.getByText("5 of 120")).toBeInTheDocument();
    expect(screen.getByText("0 of 280")).toBeInTheDocument();
  });

  it("Preview renders the post as readers see it, ticket card included", async () => {
    renderEditor({ [`/api/open-issues/${ID}`]: [200, openIssue] });
    type(`## What changed\n\n${ID}`);
    fireEvent.mouseDown(screen.getByRole("tab", { name: "Preview" }), { button: 0 });
    expect(
      await screen.findByRole("heading", { level: 2, name: "What changed" }),
    ).toBeInTheDocument();
    expect(await screen.findByRole("region", { name: `Report ${ID}` })).toBeInTheDocument();
  });

  it("the server's 'too many ticket cards' shows under the post", async () => {
    renderEditor({
      "/api/admin/blog": [422, { error: { code: "TOO_MANY_EMBEDS", message: "x" } }],
    });
    fireEvent.change(screen.getByLabelText("Pincode"), { target: { value: "144601" } });
    fireEvent.change(screen.getByLabelText("Title"), { target: { value: "Fixed this week" } });
    type("Seven cards would be one too many for this post.");
    fireEvent.click(screen.getByRole("button", { name: "Save draft" }));
    expect(
      await screen.findByText("A post can show at most 6 ticket cards. Remove some ticket IDs."),
    ).toBeInTheDocument();
    expect(body()).toHaveAttribute("aria-invalid", "true");
  });
});
