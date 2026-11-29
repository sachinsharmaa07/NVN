// Business logic for GET /api/health: is the process able to serve real traffic?
import { isDbUp } from "../config/db.js";
import pkg from "../../package.json" with { type: "json" };
import { geminiStats } from "./geminiService.js";

/** @returns {{ status: "ok"|"degraded", db: "up"|"down", uptime: number, version: string }} */
export function getHealth() {
  const dbUp = isDbUp();
  return {
    status: dbUp ? "ok" : "degraded",
    db: dbUp ? "up" : "down",
    uptime: Math.floor(process.uptime()), // whole seconds since the process started
    version: pkg.version,
    // m5 step 06: is the help chat's AI answering? Never changes the status code.
    ai: geminiStats(),
  };
}
