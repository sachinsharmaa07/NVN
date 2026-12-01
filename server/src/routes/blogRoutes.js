// Blog (M4-BLOG). blogRoutes: public reads of published posts. blogAdminRoutes: blog:write (state_officer,
// city_admin, super_admin) for drafts and edits. blogReaderRoutes (M7-REACT): signed-in readers' Helpful and
// poll votes. Separate routers so each is wholly public or wholly guarded.
import { Router } from "express";
import { validate } from "../middleware/validate.js";
import { authenticate } from "../middleware/auth.js";
import {
  loadUser,
  requireActive,
  requirePermission,
  requireVerifiedEmail,
} from "../middleware/access.js";
import * as c from "../controllers/blogController.js";
import { userRateLimit } from "../middleware/userRateLimit.js";
import { none } from "../validators/me.js";
import * as v from "../validators/blog.js";

export const blogRoutes = Router();
export const blogAdminRoutes = Router();
export const blogReaderRoutes = Router();

blogRoutes.get("/", validate({ query: v.publicBlogQuery }), c.list);
// M7-BLOG: an author's page. Two segments, so it never collides with /:slug.
blogRoutes.get(
  "/authors/:username",
  validate({ params: v.authorParams, query: v.authorQuery }),
  c.byAuthor,
);
blogRoutes.get("/:slug", validate({ params: v.slugParams, query: none }), c.one);

const noStore = (req, res, next) => {
  res.set("Cache-Control", "no-store");
  next();
};
const writer = [
  noStore,
  authenticate,
  loadUser,
  requireActive,
  requireVerifiedEmail,
  requirePermission("blog:write"),
];

blogAdminRoutes.get("/", ...writer, validate({ query: v.blogListQuery }), c.mine);
blogAdminRoutes.get(
  "/:id",
  ...writer,
  validate({ params: v.blogIdParams, query: none }),
  c.forEdit,
);
blogAdminRoutes.post("/", ...writer, validate({ body: v.createBlogBody, query: none }), c.create);
blogAdminRoutes.patch(
  "/:id",
  ...writer,
  validate({ params: v.blogIdParams, body: v.updateBlogBody, query: none }),
  c.update,
);
blogAdminRoutes.delete(
  "/:id",
  ...writer,
  validate({ params: v.blogIdParams, query: none }),
  c.remove,
);

// M7-REACT. Reading your own state needs only a session; Helpful and voting are for verified residents and
// staff (issue:create, like "I see this too"), 30 an hour.
const reader = [noStore, authenticate, loadUser, requireActive];
const reactLimit = userRateLimit({ windowMs: 60 * 60_000, limit: 30 });
const acting = [...reader, requireVerifiedEmail, requirePermission("issue:create"), reactLimit];
const onSlug = (body) => validate({ params: v.slugParams, body, query: none });

blogReaderRoutes.put("/:slug/helpful", ...acting, onSlug(none), c.helpfulOn);
blogReaderRoutes.delete("/:slug/helpful", ...acting, onSlug(none), c.helpfulOff);
blogReaderRoutes.post("/:slug/poll/vote", ...acting, onSlug(v.voteBody), c.vote);
blogReaderRoutes.get(
  "/:slug/mine",
  ...reader,
  requirePermission("profile:read_own"),
  validate({ params: v.slugParams, query: none }),
  c.readerState,
);
