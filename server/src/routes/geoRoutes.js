// Pickers for the role dialog: GET /api/cities and GET /api/departments?cityId=. Departments also serve
// issue:assign holders without user:promote (dept_head assigning triage, decision M2-10).
import { Router } from "express";
import { validate } from "../middleware/validate.js";
import { authenticate } from "../middleware/auth.js";
import {
  loadUser,
  requireActive,
  requireAnyPermission,
  requirePermission,
  requireVerifiedEmail,
} from "../middleware/access.js";
import { adminReadLimit } from "../middleware/userRateLimit.js";
import { listCities, listDepartments } from "../controllers/geoController.js";
import { citiesQuery, departmentsQuery } from "../validators/geo.js";

export const geoRoutes = Router();

// Per route (not router.use): this router is mounted at /api, so a router-level hook would hit every route.
const noStore = (req, res, next) => {
  res.set("Cache-Control", "no-store");
  next();
};
const who = [noStore, authenticate, loadUser, requireActive, requireVerifiedEmail];

geoRoutes.get(
  "/cities",
  ...who,
  requirePermission("user:promote"),
  adminReadLimit,
  validate({ query: citiesQuery }),
  listCities,
);

geoRoutes.get(
  "/departments",
  ...who,
  // Admins keep the user:promote rules; dept_head (issue:assign) their own city, state_officer their state's.
  requireAnyPermission("user:promote", "issue:assign"),
  adminReadLimit,
  validate({ query: departmentsQuery }),
  listDepartments,
);
