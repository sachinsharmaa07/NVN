import { screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { authState, fakeFetch, renderWithAuth } from "@/test/renderWithAuth";
import { AdminOverview } from "./AdminOverview";

afterEach(() => vi.unstubAllGlobals());

const row = (id, name, open) => ({
  id,
  name,
  open,
  atRisk: 0,
  breached: 0,
  onHold: 0,
  fixed30d: 0,
  medianHours: null,
  staff: 1,
});
const city = (departments) => ({
  scope: { kind: "city", cityId: "c1", cityName: "Ludhiana" },
  totals: { open: 4, atRisk: 1, breached: 1, onHold: 0, triage: 2, fixed30d: 0 },
  pendingInvites: 0,
  departments,
});

function setup(answer) {
  vi.stubGlobal("fetch", fakeFetch({ "/api/admin/overview": [200, answer] }));
  renderWithAuth(<AdminOverview />, { auth: authState("admin"), path: "/admin" });
}

describe("Admin overview", () => {
  it("shows the city's tiles, triage instead of on hold, and a row per department", async () => {
    setup(city([row("d1", "Roads", 3), row("d2", "Water", 1)]));
    expect(
      await screen.findByText("Open work and fixes in Ludhiana, by department."),
    ).toBeInTheDocument();
    expect(screen.getByText("Waiting in triage")).toBeInTheDocument();
    expect(screen.queryByText("On hold", { selector: "p" })).toBeNull();
    expect(screen.getByText("Roads")).toBeInTheDocument();
    expect(screen.queryByText(/invites? waiting/)).toBeNull(); // none pending: no line
  });

  it("says so when the city has no departments yet", async () => {
    setup(city([]));
    expect(await screen.findByText("No departments here yet")).toBeInTheDocument();
  });

  it("names a state officer's state in full", async () => {
    setup({
      scope: { kind: "state", stateCode: "PB", stateName: "Punjab" },
      totals: { open: 2, atRisk: 0, breached: 0, onHold: 0, triage: null, fixed30d: 0 },
      cities: [{ ...row("c1", "Kapurthala", 2) }],
    });
    expect(await screen.findByText("Open work and fixes in Punjab, by city.")).toBeInTheDocument();
  });

  it("Needs you lists what waits, each linking to where it is done (M7-INBOX)", async () => {
    setup({
      ...city([row("d1", "Roads", 3)]),
      needsYou: [
        { kind: "triage", count: 2 },
        { kind: "flaggedComments", count: 1 },
        { kind: "invites", count: 3 },
      ],
      setup: [
        { key: "categories", done: true },
        { key: "heads", done: false },
        { key: "hours", done: true },
      ],
    });
    const link = (name) => screen.getByRole("link", { name });
    await screen.findByRole("heading", { name: "Needs you" });
    expect(link("2 reports waiting in triage")).toHaveAttribute("href", "/staff?queue=triage");
    expect(link("1 hidden comment to review")).toHaveAttribute("href", "/moderation?type=comment");
    expect(link("3 invites expire within 3 days")).toHaveAttribute(
      "href",
      "/admin/users?tab=invites",
    );
    expect(link(/Give every department a head\s*To do/)).toHaveAttribute(
      "href",
      "/admin/departments",
    );
    expect(link(/Give every category a department\s*Done/)).toBeInTheDocument();
  });

  it("with nothing waiting and the city set up, neither section shows", async () => {
    setup({
      ...city([row("d1", "Roads", 3)]),
      needsYou: [],
      setup: [{ key: "heads", done: true }],
    });
    await screen.findByText("Roads");
    expect(screen.queryByRole("heading", { name: "Needs you" })).toBeNull();
    expect(screen.queryByRole("heading", { name: "Finish setting up the city" })).toBeNull();
  });

  it("a state desk's counts open the right queue view", async () => {
    const desk = { id: "u7", email: "d@example.com", name: "Punjab desk", role: "state_officer" };
    vi.stubGlobal(
      "fetch",
      fakeFetch({
        "/api/admin/overview": [
          200,
          {
            scope: { kind: "state", stateCode: "PB", stateName: "Punjab" },
            totals: { open: 2, atRisk: 0, breached: 1, onHold: 0, triage: null, fixed30d: 0 },
            cities: [],
            needsYou: [
              { kind: "escalated", count: 1 },
              { kind: "breached", count: 4 },
            ],
          },
        ],
      }),
    );
    renderWithAuth(<AdminOverview />, {
      auth: authState("verified", {
        user: { ...desk, stateCode: "PB", emailVerified: true, status: "active" },
        level: 6,
      }),
      path: "/admin",
    });
    expect(await screen.findByRole("link", { name: "1 issue escalated to you" })).toHaveAttribute(
      "href",
      "/staff",
    );
    expect(
      screen.getByRole("link", { name: "4 open reports past their deadline" }),
    ).toHaveAttribute("href", "/staff?view=all&sla=breached");
  });
});
