import { fireEvent, screen, waitFor } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { authState, fakeFetch, renderWithAuth } from "@/test/renderWithAuth";
import { StaffQueue } from "./StaffQueue";

const staff = {
  id: "u9",
  email: "dev@example.com",
  name: "Dev Singh",
  role: "staff",
  cityId: "c1",
  departmentId: "d1",
  emailVerified: true,
  status: "active",
};
const row = {
  ticketId: "NIV-2026-000042",
  status: "assigned",
  category: "pothole",
  title: "Deep pothole",
  pincode: "144601",
  queue: "department",
  expectedBy: "2026-12-03T11:30:00.000Z",
  slaState: "at_risk",
  onHold: false,
  version: 2,
  createdAt: "2026-11-26T06:30:00.000Z",
  description: "Two feet wide, outside the bus stand.",
  departmentId: "d1",
  location: { lat: 31.38, lng: 75.38 },
  photos: [],
  afterPhotos: [],
  holdReason: null,
};

function setup(table, kind = "staff") {
  const fetchSpy = fakeFetch({
    "/api/staff/issues": [200, { items: [row], nextCursor: null }],
    ...table,
  });
  vi.stubGlobal("fetch", fetchSpy);
  const auth =
    kind === "staff" ? authState("verified", { user: staff, level: 3 }) : authState(kind);
  renderWithAuth(<StaffQueue />, { auth, path: "/staff", routePath: "/staff" });
  return fetchSpy;
}
afterEach(() => vi.unstubAllGlobals());

describe("Staff queue", () => {
  it("a citizen gets the 403 in place and nothing is fetched", () => {
    const spy = setup({}, "verified");
    expect(screen.getByRole("heading", { name: /permission|access/i })).toBeInTheDocument();
    expect(spy).not.toHaveBeenCalled();
  });

  it("opens a row in the drawer; the next step is the one button and offers only that status", async () => {
    setup();
    fireEvent.click(await screen.findByRole("button", { name: /Deep pothole/ }));
    // One possible status: its own button ("Start work"), no separate "Change status".
    expect(screen.queryByRole("button", { name: "Change status" })).toBeNull();
    fireEvent.click(await screen.findByRole("button", { name: "Start work" }));
    expect(screen.getAllByRole("radio").map((r) => r.value)).toEqual(["in_progress"]);
    expect(screen.getByRole("radio", { name: "In progress" })).toBeChecked();
  });

  it("a 409 says so, keeps the panel and refetches the queue", async () => {
    const spy = setup({
      "/status": [409, { error: { code: "CONFLICT", message: "x" } }],
    });
    fireEvent.click(await screen.findByRole("button", { name: /Deep pothole/ }));
    fireEvent.click(await screen.findByRole("button", { name: "Start work" }));
    fireEvent.click(screen.getByRole("button", { name: "Save status" }));
    const sent = await waitFor(() => {
      const call = spy.mock.calls.find(([u]) => String(u).includes("/status"));
      expect(call).toBeTruthy();
      return call;
    });
    expect(JSON.parse(sent[1].body)).toEqual({ status: "in_progress", version: 2 });
    expect(await screen.findByText("This ticket changed. Showing the latest.")).toBeInTheDocument();
    await waitFor(() =>
      expect(spy.mock.calls.filter(([u]) => String(u).includes("/api/staff/issues"))).toHaveLength(
        2,
      ),
    );
  });

  it("staff take an unowned issue: the write sends their id and the version", async () => {
    const spy = setup({ "/assignee": [200, { ...row, version: 3 }] });
    fireEvent.click(await screen.findByRole("button", { name: /Deep pothole/ }));
    expect(screen.getByText("Nobody yet")).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Set owner" })).toBeNull(); // staff can't pick others
    fireEvent.click(screen.getByRole("button", { name: "Take this" }));
    await waitFor(() => {
      const call = spy.mock.calls.find(([u]) => String(u).includes("/assignee"));
      expect(call[1].method).toBe("PATCH");
      expect(JSON.parse(call[1].body)).toEqual({ assigneeId: "u9", version: 2 });
    });
  });

  it("an owned issue shows its owner on the card and in the drawer, and no Take this", async () => {
    setup({
      "/api/staff/issues": [
        200,
        { items: [{ ...row, assignee: { id: "u7", name: "Asha Rao" } }], nextCursor: null },
      ],
    });
    expect(await screen.findByText("Owner: Asha Rao")).toBeInTheDocument(); // the phone card
    fireEvent.click(screen.getByRole("button", { name: /Deep pothole/ }));
    expect(await screen.findByText("Asha Rao", { selector: "dd" })).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Take this" })).toBeNull();
  });

  it("a dept head changes the owner from the department's people", async () => {
    const head = { ...staff, id: "u5", role: "dept_head" };
    const fetchSpy = fakeFetch({
      "/api/staff/issues": [200, { items: [row], nextCursor: null }],
      "/api/staff/members": [200, { items: [{ id: "u9", name: "Dev Singh", role: "staff" }] }],
      "/assignee": [200, { ...row, version: 3 }],
    });
    vi.stubGlobal("fetch", fetchSpy);
    renderWithAuth(<StaffQueue />, {
      auth: authState("verified", { user: head, level: 4 }),
      path: "/staff",
      routePath: "/staff",
    });
    fireEvent.click(await screen.findByRole("button", { name: /Deep pothole/ }));
    expect(screen.queryByRole("button", { name: "Take this" })).toBeNull();
    fireEvent.click(screen.getByRole("button", { name: "Set owner" }));
    const pick = await screen.findByLabelText("Owner");
    await waitFor(() =>
      expect(
        fetchSpy.mock.calls.some(([u]) => String(u).includes("/api/staff/members?departmentId=d1")),
      ).toBe(true),
    );
    fireEvent.keyDown(pick, { key: "Enter" });
    fireEvent.click(await screen.findByRole("option", { name: "Dev Singh (Staff)" }));
    fireEvent.click(screen.getByRole("button", { name: "Save owner" }));
    await waitFor(() => {
      const call = fetchSpy.mock.calls.find(([u]) => String(u).includes("/assignee"));
      expect(JSON.parse(call[1].body)).toEqual({ assigneeId: "u9", version: 2 });
    });
  });

  describe("state desk (M7-STATE)", () => {
    const desk = {
      id: "u7",
      email: "punjab.desk@example.com",
      name: "Punjab desk",
      role: "state_officer",
      stateCode: "PB",
      emailVerified: true,
      status: "active",
    };
    const escalatedRow = {
      ...row,
      ticketId: "NIV-2026-000077",
      title: "Broken main",
      slaState: "breached",
    };
    const resolvedRow = {
      ...row,
      ticketId: "NIV-2026-000088",
      title: "Fixed light",
      status: "resolved",
    };
    const deskSetup = (table = {}) => {
      const spy = fakeFetch({
        "/api/staff/issues": [200, { items: [row, resolvedRow], nextCursor: null }],
        "escalated=true": [200, { items: [escalatedRow], nextCursor: "c2" }],
        ...table,
      });
      vi.stubGlobal("fetch", spy);
      renderWithAuth(<StaffQueue />, {
        auth: authState("verified", { user: desk, level: 6 }),
        path: "/staff",
        routePath: "/staff",
      });
      return spy;
    };
    const urls = (spy) => spy.mock.calls.map(([u]) => String(u));

    it("opens on Escalated to you, with the loaded count (+ when there is more)", async () => {
      const spy = deskSetup();
      expect(await screen.findByRole("button", { name: /Broken main/ })).toBeInTheDocument();
      const tab = screen.getByRole("tab", { name: /Escalated to you/ });
      expect(tab).toHaveAttribute("aria-selected", "true");
      await waitFor(() => expect(tab).toHaveTextContent("1+"));
      expect(screen.queryByRole("button", { name: /Deep pothole/ })).toBeNull();
      expect(urls(spy).every((u) => u.includes("escalated=true"))).toBe(true);
    });

    it("All open lists everything open in the state, without the escalated filter", async () => {
      const spy = deskSetup();
      await screen.findByRole("button", { name: /Broken main/ });
      const all = screen.getByRole("tab", { name: "All open" });
      fireEvent.mouseDown(all, { button: 0 });
      expect(await screen.findByRole("button", { name: /Deep pothole/ })).toBeInTheDocument();
      expect(all).toHaveAttribute("aria-selected", "true");
      expect(urls(spy).some((u) => !u.includes("escalated"))).toBe(true);
    });

    it("works an open row, but a resolved row offers no actions", async () => {
      deskSetup();
      fireEvent.click(await screen.findByRole("button", { name: /Broken main/ }));
      expect(await screen.findByRole("button", { name: "Start work" })).toBeInTheDocument();
      fireEvent.keyDown(document.activeElement, { key: "Escape" });
      await waitFor(() => expect(screen.queryByRole("button", { name: "Start work" })).toBeNull());

      fireEvent.mouseDown(screen.getByRole("tab", { name: "All open" }), { button: 0 });
      fireEvent.click(await screen.findByRole("button", { name: /Fixed light/ }));
      expect(await screen.findByRole("heading", { name: "Fixed light" })).toBeInTheDocument();
      expect(screen.queryByRole("button", { name: "Hide from public map" })).toBeNull();
      expect(
        screen.queryByRole("button", { name: /Change status|Set owner|Change owner/ }),
      ).toBeNull();
    });

    it("staff see no tabs and never ask for the escalated list", async () => {
      const spy = setup();
      await screen.findByRole("button", { name: /Deep pothole/ });
      expect(screen.queryByRole("tab")).toBeNull();
      expect(urls(spy).some((u) => u.includes("escalated"))).toBe(false);
    });
  });
});
