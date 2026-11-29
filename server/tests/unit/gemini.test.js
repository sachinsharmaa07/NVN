// AI-1: a retired or overloaded primary model must not turn every answer into the fallback text.
import { beforeEach, describe, expect, it, vi } from "vitest";

const generateContent = vi.fn();
vi.mock("@google/genai", () => ({
  GoogleGenAI: class {
    models = { generateContent };
  },
}));
vi.mock("../../src/config/env.js", () => ({
  config: {
    GEMINI_API_KEY: "test-key-123456",
    GEMINI_MODEL: "primary-model",
    GEMINI_FALLBACK_MODEL: "fallback-model",
    GEMINI_DAILY_CAP: 3,
  },
}));
let now = new Date("2026-11-29T10:00:00+05:30");
vi.mock("../../src/utils/clock.js", async (orig) => ({
  ...(await orig()),
  clock: { now: () => now },
}));

const { askGemini, geminiStats } = await import("../../src/services/geminiService.js");
const apiError = (status) => Object.assign(new Error("boom"), { name: "ApiError", status });

describe("askGemini", () => {
  beforeEach(() => {
    generateContent.mockReset();
    now = new Date(now.getTime() + 24 * 3600_000); // a fresh IST day per test, so the cap starts at zero
  });

  it("retries once on the fallback model when the primary is gone (404)", async () => {
    generateContent
      .mockRejectedValueOnce(apiError(404))
      .mockResolvedValueOnce({ text: " Pick a category. " });
    await expect(askGemini("hi")).resolves.toBe("Pick a category.");
    expect(generateContent.mock.calls.map(([a]) => a.model)).toEqual([
      "primary-model",
      "fallback-model",
    ]);
  });

  it("does not retry a 400 (our request is wrong, another model won't help)", async () => {
    generateContent.mockRejectedValueOnce(apiError(400));
    await expect(askGemini("hi")).resolves.toBeNull();
    expect(generateContent).toHaveBeenCalledTimes(1);
  });

  it("returns null when both models fail", async () => {
    generateContent.mockRejectedValueOnce(apiError(503)).mockRejectedValueOnce(apiError(503));
    await expect(askGemini("hi")).resolves.toBeNull();
    expect(generateContent).toHaveBeenCalledTimes(2);
  });

  it("stops calling Gemini at the daily cap and starts again the next IST day", async () => {
    generateContent.mockResolvedValue({ text: "ok" });
    for (let i = 0; i < 3; i += 1) await expect(askGemini("hi")).resolves.toBe("ok");
    await expect(askGemini("hi")).resolves.toBeNull();
    expect(generateContent).toHaveBeenCalledTimes(3);
    expect(geminiStats()).toMatchObject({ state: "capped", today: { calls: 3, capped: 1 } });
    now = new Date(now.getTime() + 24 * 3600_000);
    await expect(askGemini("hi")).resolves.toBe("ok");
  });

  it("reports ok when only the fallback answers", async () => {
    generateContent.mockRejectedValueOnce(apiError(404)).mockResolvedValueOnce({ text: "fine" });
    await askGemini("hi");
    expect(geminiStats()).toMatchObject({ state: "ok", today: { fallbacks: 1 } });
  });
});
