// Blog (M4-BLOG). blogRoutes: public reads of published posts. blogAdminRoutes: blog:write (state_officer,
// city_admin, super_admin) for drafts and edits. Two routers so each is wholly public or wholly guarded.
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
import { none } from "../validators/me.js";
import * as v from "../validators/blog.js";

export const blogRoutes = Router();
export const blogAdminRoutes = Router();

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
