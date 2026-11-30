import { fireEvent, screen, waitFor } from "@testing-library/react";
import { useState } from "react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { authState, fakeFetch, people, renderWithAuth } from "@/test/renderWithAuth";
import { ProfileForm } from "@/components/profile/ProfileForm";
import { Profile } from "./Profile";

afterEach(() => vi.unstubAllGlobals());

const me = { ...people.citizen, preferredLanguage: "en", defaultPincode: "" };

function setup(table, extra = {}) {
  const fetchSpy = fakeFetch(table);
  vi.stubGlobal("fetch", fetchSpy);
  return {
    fetchSpy,
    ...renderWithAuth(<Profile />, {
      auth: authState("verified", { user: me, ...extra }),
      path: "/profile",
    }),
  };
}
const nameInput = () => screen.getByLabelText("Name");
const save = () => fireEvent.click(screen.getByRole("button", { name: "Save changes" }));
const sentBody = (spy) => JSON.parse(spy.mock.calls[0][1].body);

describe("Profile", () => {
  it("shows the details, a Verified badge, and role as text (the email is not an input)", () => {
    setup({});
    expect(nameInput()).toHaveValue("Asha Rao");
    expect(screen.getByText("asha@example.com")).toBeInTheDocument();
    expect(screen.getByText("Verified")).toBeInTheDocument();
    expect(screen.getByText("Citizen")).toBeInTheDocument();
    expect(screen.queryByLabelText("Email")).not.toBeInTheDocument();
  });

  it("an unverified user sees Not verified and no verify link", () => {
    renderWithAuth(<Profile />, {
      auth: authState("unverified", { user: { ...people.unverified } }),
    });
    expect(screen.getByText("Not verified")).toBeInTheDocument();
    expect(screen.queryByRole("link", { name: /verify/i })).not.toBeInTheDocument();
  });

  it("a valid submit sends only the four allowed fields", async () => {
    const { fetchSpy } = setup({ "/api/me": [200, { user: { ...me, name: "Asha R" } }] });
    fireEvent.change(nameInput(), { target: { value: "Asha R" } });
    fireEvent.change(screen.getByLabelText("Default pincode (optional)"), {
      target: { value: "144401" },
    });
    save();
    await waitFor(() => expect(fetchSpy).toHaveBeenCalled());
    expect(fetchSpy.mock.calls[0][1].method).toBe("PATCH");
    expect(sentBody(fetchSpy)).toEqual({
      name: "Asha R",
      preferredLanguage: "en",
      defaultPincode: "144401",
      emailNotifications: true,
    });
  });

  it("an empty pincode is sent as null", async () => {
    const { fetchSpy } = setup({ "/api/me": [200, { user: me }] });
    save();
    await waitFor(() => expect(fetchSpy).toHaveBeenCalled());
    expect(sentBody(fetchSpy).defaultPincode).toBeNull();
  });

  it("a bad pincode blocks the call and explains", async () => {
    const { fetchSpy } = setup({});
    fireEvent.change(screen.getByLabelText("Default pincode (optional)"), {
      target: { value: "012345" },
    });
    save();
    expect(
      await screen.findByText("Enter 6 digits. The first digit can't be 0."),
    ).toBeInTheDocument();
    expect(screen.getByLabelText("Default pincode (optional)")).toHaveAttribute(
      "aria-invalid",
      "true",
    );
    expect(fetchSpy).not.toHaveBeenCalled();
  });

  it("an empty name is refused before any request", async () => {
    const { fetchSpy } = setup({});
    fireEvent.change(nameInput(), { target: { value: "  " } });
    save();
    expect(await screen.findByText(/Enter your name, up to 100 characters/)).toBeInTheDocument();
    expect(fetchSpy).not.toHaveBeenCalled();
  });

  it("a server 400 is shown on its field", async () => {
    setup({
      "/api/me": [
        400,
        {
          error: {
            code: "VALIDATION_ERROR",
            message: "x",
            details: { fields: { defaultPincode: "Not a served pincode." } },
          },
        },
      ],
    });
    fireEvent.change(screen.getByLabelText("Default pincode (optional)"), {
      target: { value: "144401" },
    });
    save();
    expect(
      await screen.findAllByText("Enter 6 digits. The first digit can't be 0."),
    ).not.toHaveLength(0);
    expect(screen.queryByText("Not a served pincode.")).not.toBeInTheDocument();
    expect(screen.getByLabelText("Default pincode (optional)")).toHaveAttribute(
      "aria-invalid",
      "true",
    );
  });

  it("a network error shows inline and keeps the edits", async () => {
    setup({
      "/api/me": () => {
        throw new TypeError("offline");
      },
    });
    fireEvent.change(nameInput(), { target: { value: "Keep me" } });
    save();
    expect(await screen.findByRole("alert")).toHaveTextContent(/Couldn't reach Nivaran/);
    expect(nameInput()).toHaveValue("Keep me");
  });

  it("a refetch of the same user while you are editing does not wipe your edits", () => {
    function Harness() {
      const [u, setU] = useState(me);
      return (
        <>
          <ProfileForm user={u} />
          <button onClick={() => setU({ ...me })}>simulate refetch</button>
        </>
      );
    }
    renderWithAuth(<Harness />, { auth: authState("verified", { user: me }) });
    fireEvent.change(nameInput(), { target: { value: "Half typed" } });
    fireEvent.click(screen.getByText("simulate refetch"));
    expect(nameInput()).toHaveValue("Half typed");
  });

  it("Cancel puts the saved values back", () => {
    setup({});
    fireEvent.change(nameInput(), { target: { value: "Changed" } });
    fireEvent.click(screen.getByRole("button", { name: "Cancel" }));
    expect(nameInput()).toHaveValue("Asha Rao");
  });

  it("turning report emails off sends emailNotifications false", async () => {
    const { fetchSpy } = setup({
      "/api/me": [200, { user: { ...me, emailNotifications: false } }],
    });
    fireEvent.click(screen.getByRole("switch", { name: "Email me about my reports" }));
    save();
    await waitFor(() => expect(fetchSpy).toHaveBeenCalled());
    expect(sentBody(fetchSpy).emailNotifications).toBe(false);
  });

  describe("username (M7-USERNAME)", () => {
    const named = { ...me, username: "asha_k7f2" };
    const usernameInput = () => screen.getByLabelText("Username");
    const setupNamed = (table) => setup(table, { user: named });
    const refuse = (status, code, details) => ({
      "/api/me": [status, { error: { code, message: "server words", details } }],
    });

    it("shows the current handle and sends a new one lowercased", async () => {
      const { fetchSpy } = setupNamed({
        "/api/me": [200, { user: { ...named, username: "asha_rao" } }],
      });
      expect(usernameInput()).toHaveValue("asha_k7f2");
      fireEvent.change(usernameInput(), { target: { value: " Asha_Rao " } });
      save();
      await waitFor(() => expect(fetchSpy).toHaveBeenCalled());
      expect(sentBody(fetchSpy).username).toBe("asha_rao");
    });

    it("an unchanged handle is not sent", async () => {
      const { fetchSpy } = setupNamed({ "/api/me": [200, { user: named }] });
      save();
      await waitFor(() => expect(fetchSpy).toHaveBeenCalled());
      expect(sentBody(fetchSpy)).not.toHaveProperty("username");
    });

    it("a bad format blocks the call and explains", async () => {
      const { fetchSpy } = setupNamed({});
      fireEvent.change(usernameInput(), { target: { value: "1asha" } });
      save();
      expect(
        await screen.findByText("Use 3 to 20 letters (a-z), numbers or _, starting with a letter."),
      ).toBeInTheDocument();
      expect(usernameInput()).toHaveAttribute("aria-invalid", "true");
      expect(fetchSpy).not.toHaveBeenCalled();
    });

    it.each([
      [409, "USERNAME_TAKEN", "Someone already has this username. Try another."],
      [422, "USERNAME_RESERVED", "This username is reserved. Try another."],
    ])("%i %s shows our words under the field and keeps the edits", async (status, code, copy) => {
      setupNamed(refuse(status, code));
      fireEvent.change(usernameInput(), { target: { value: "punjab_desk" } });
      save();
      expect(await screen.findByText(copy)).toBeInTheDocument();
      expect(usernameInput()).toHaveAttribute("aria-invalid", "true");
      expect(usernameInput()).toHaveValue("punjab_desk");
      expect(screen.queryByRole("alert", { name: /server words/ })).not.toBeInTheDocument();
      expect(screen.queryByText("server words")).not.toBeInTheDocument();
    });

    it("429 USERNAME_COOLDOWN names the day it can change again", async () => {
      vi.useFakeTimers({ toFake: ["Date"] });
      vi.setSystemTime(new Date("2026-12-01T06:00:00.000Z"));
      setupNamed(refuse(429, "USERNAME_COOLDOWN", { retryAfterDays: 12 }));
      fireEvent.change(usernameInput(), { target: { value: "asha_two" } });
      save();
      expect(
        await screen.findByText(/You can change it again on 13 Dec 2026\./),
      ).toBeInTheDocument();
      vi.useRealTimers();
    });
  });
});
