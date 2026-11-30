import { fireEvent, screen, waitFor, within } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { authState, fakeFetch, renderWithAuth } from "@/test/renderWithAuth";
import { AdminDepartments } from "./AdminDepartments";

afterEach(() => vi.unstubAllGlobals());

const settings = { city: { id: "c1", name: "Kapurthala" }, departments: [], categories: [] };
const departments = [
  { id: "d1", name: "Roads", code: "ROADS" },
  { id: "d2", name: "Water", code: "WATER" },
];
const coverage = {
  d1: { departmentId: "d1", areas: [{ category: "pothole", pincodes: ["144601", "144602"] }] },
  d2: { departmentId: "d2", areas: [] },
};

const people = [
  { id: "u1", name: "Ravi Kumar", email: "ravi@example.com", role: "staff", status: "active" },
  { id: "u2", name: "Asha Rao", email: "asha@example.com", role: "dept_head", status: "active" },
];

function setup(put = [200, { departmentId: "d2", areas: [], moved: [] }]) {
  const spy = fakeFetch({
    "/api/admin/city-settings": [200, settings],
    "/api/departments?cityId=c1": [200, { items: departments }],
    "/coverage": (url, init) =>
      init?.method === "PUT" ? put : [200, coverage[String(url).split("/").at(-2)]],
    "/api/admin/users": (url) =>
      String(url).includes("departmentId=d1")
        ? [200, { items: people, nextCursor: null }]
        : [200, { items: [], nextCursor: null }],
    "/pincodes": [
      200,
      { items: [{ pin: "144601", localities: ["Model Town", "Bus Stand"] }], nextCursor: null },
    ],
  });
  vi.stubGlobal("fetch", spy);
  renderWithAuth(<AdminDepartments />, { auth: authState("admin"), path: "/admin/departments" });
  return spy;
}

// "Set areas" is enabled once the department's coverage has loaded.
async function openSheet(name) {
  const button = await screen.findByRole("button", { name: `Set areas for ${name}` });
  await waitFor(() => expect(button).toBeEnabled());
  fireEvent.click(button);
  return screen.findByRole("dialog", { name: `Areas for ${name}` });
}

describe("Departments", () => {
  it("shows each department's areas, or that it has none", async () => {
    setup();
    expect(await screen.findByText(/Pothole or broken road in 2 pincodes/)).toBeInTheDocument();
    expect(screen.getByText(/No areas yet/)).toBeInTheDocument();
    expect(screen.getByText(/in Kapurthala/)).toBeInTheDocument();
  });

  it("sets areas: a category, a searched pincode, then saves the whole set", async () => {
    const spy = setup();
    const sheet = await openSheet("Water");
    fireEvent.click(within(sheet).getByLabelText(/Garbage/));
    fireEvent.change(within(sheet).getByLabelText("Find a pincode"), { target: { value: "1446" } });
    fireEvent.click(await within(sheet).findByRole("button", { name: "Add 144601" }));
    expect(within(sheet).getByRole("button", { name: "Remove 144601" })).toBeInTheDocument();
    fireEvent.click(within(sheet).getByRole("button", { name: "Save areas" }));
    await waitFor(() => {
      const call = spy.mock.calls.find(([, i]) => i?.method === "PUT");
      expect(String(call[0])).toContain("/api/admin/departments/d2/coverage");
      expect(JSON.parse(call[1].body)).toEqual({
        areas: [{ category: "garbage", pincodes: ["144601"] }],
      });
    });
    await waitFor(() => expect(screen.queryByRole("dialog")).not.toBeInTheDocument());
  });

  it("needs a category and a pincode together, without calling the server", async () => {
    const spy = setup();
    const sheet = await openSheet("Water");
    fireEvent.click(within(sheet).getByLabelText(/Garbage/));
    fireEvent.click(within(sheet).getByRole("button", { name: "Save areas" }));
    expect(
      await within(sheet).findByText(/at least one category and one pincode/),
    ).toBeInTheDocument();
    expect(spy.mock.calls.some(([, i]) => i?.method === "PUT")).toBe(false);
  });

  it("shows the server's not-in-city refusal under the form", async () => {
    setup([400, { error: { code: "PINCODE_NOT_IN_CITY", message: "x" } }]);
    const sheet = await openSheet("Roads");
    fireEvent.click(within(sheet).getByRole("button", { name: "Save areas" }));
    expect(await within(sheet).findByText(/isn't served in this city/)).toBeInTheDocument();
  });

  it("shows each department's people and opens the invite form pre-filled for it", async () => {
    setup();
    expect(await screen.findByText("2 people")).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "People in Roads" }));
    const dialog = await screen.findByRole("dialog", { name: "People in Roads" });
    expect(within(dialog).getByText("Ravi Kumar")).toBeInTheDocument();
    expect(within(dialog).getByText("Department head")).toBeInTheDocument();
    fireEvent.click(within(dialog).getByRole("button", { name: "Invite to this department" }));
    const invite = await screen.findByRole("dialog", { name: "Invite someone" });
    expect(within(invite).getByLabelText("New role")).toHaveTextContent("Staff");
  });
});
