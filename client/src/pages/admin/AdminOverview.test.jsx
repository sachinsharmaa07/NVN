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

  it("a state desk gets a link to what was escalated to it (M7-STATE)", async () => {
    const state = {
      scope: { kind: "state", stateCode: "PB", stateName: "Punjab" },
      totals: { open: 2, atRisk: 0, breached: 1, onHold: 0, triage: null, fixed30d: 0 },
      cities: [],
    };
    const desk = {
      id: "u7",
      email: "d@example.com",
      name: "Punjab desk",
      role: "state_officer",
      stateCode: "PB",
      emailVerified: true,
      status: "active",
    };
    vi.stubGlobal(
      "fetch",
      fakeFetch({
        "/api/admin/overview": [200, state],
        "escalated=true": [
          200,
          { items: [{ ticketId: "a" }, { ticketId: "b" }], nextCursor: null },
        ],
      }),
    );
    renderWithAuth(<AdminOverview />, {
      auth: authState("verified", { user: desk, level: 6 }),
      path: "/admin",
    });
    const link = await screen.findByRole("link", { name: "2 issues escalated to you" });
    expect(link).toHaveAttribute("href", "/staff");
  });

  it("a city admin sees no escalated link", async () => {
    setup(city([row("d1", "Roads", 3)]));
    await screen.findByText("Roads");
    expect(screen.queryByRole("link", { name: /escalated/ })).toBeNull();
  });
});
