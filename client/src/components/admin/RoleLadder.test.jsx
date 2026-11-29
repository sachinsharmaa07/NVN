import { render, screen, within } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { RoleLadder } from "./RoleLadder";

describe("RoleLadder", () => {
  it("lists all seven roles highest first and marks the current and the new one", () => {
    render(<RoleLadder current="citizen" next="staff" />);
    const items = within(screen.getByRole("list", { name: "Roles, highest first" })).getAllByRole(
      "listitem",
    );
    expect(items).toHaveLength(7);
    expect(items[0]).toHaveTextContent("Super admin");
    expect(items[6]).toHaveTextContent(/Citizen\s*Now/);
    expect(items[4]).toHaveTextContent(/Staff\s*New/);
  });

  it("shows only Now until a different role is picked", () => {
    render(<RoleLadder current="staff" next="" />);
    expect(screen.queryByText("New")).toBeNull();
    expect(screen.getByText("Now")).toBeInTheDocument();
  });
});
