import { createBrowserRouter } from "react-router";
import { RequireAuth } from "@/components/auth/RequireAuth";
import { AppLayout } from "@/layouts/AppLayout";
import { RouteError } from "@/layouts/RouteError";
import { SuspendedLayout } from "@/layouts/SuspendedLayout";
import {
  AdminAudit,
  AdminBlog,
  AdminCities,
  Authority,
  Unsubscribe,
  Blog,
  BlogEditor,
  BlogAuthor,
  BlogPost,
  AdminUsers,
  AdminWaitlist,
  CitySettings,
  AdminDepartments,
  AdminOverview,
  Community,
  CommunityPost,
  Forbidden,
  IssueDetail,
  Moderation,
  Issues,
  Landing,
  NotFound,
  Profile,
  Report,
  StaffQueue,
  StyleGuide,
  Suspended,
} from "./lazyPages";

// Every page inside the app frame. Paths are unchanged; they sit one level down (see routes below).
const pages = [
  { index: true, element: <Landing /> },
  // Reporting needs a signed-in user with a verified email (the server checks it too).
  {
    path: "report",
    element: (
      <RequireAuth verified permission="issue:create">
        <Report />
      </RequireAuth>
    ),
  },
  { path: "profile", element: <Profile /> },
  { path: "forbidden", element: <Forbidden /> },
  { path: "admin", element: <AdminOverview /> },
  { path: "admin/users", element: <AdminUsers /> },
  { path: "admin/city-settings", element: <CitySettings /> },
  { path: "admin/departments", element: <AdminDepartments /> },
  { path: "admin/cities", element: <AdminCities /> },
  { path: "admin/waitlist", element: <AdminWaitlist /> },
  { path: "admin/audit", element: <AdminAudit /> },
  { path: "issues", element: <Issues /> },
  { path: "issues/:ticketId", element: <IssueDetail /> },
  { path: "staff", element: <StaffQueue /> },
  { path: "community", element: <Community /> },
  { path: "community/:id", element: <CommunityPost /> },
  { path: "moderation", element: <Moderation /> },
  // M4: public blog, the authorities' editor and the authority sign-in.
  { path: "blog", element: <Blog /> },
  { path: "blog/:slug", element: <BlogPost /> },
  { path: "blog/by/:username", element: <BlogAuthor /> }, // M7-BLOG
  { path: "admin/blog", element: <AdminBlog /> },
  { path: "admin/blog/:id", element: <BlogEditor /> },
  { path: "authority", element: <Authority /> },
  { path: "unsubscribe", element: <Unsubscribe /> },
  // Development only: /dev/styleguide (StyleGuide is null in production builds).
  ...(StyleGuide ? [{ path: "dev/styleguide", element: <StyleGuide /> }] : []),
  { path: "*", element: <NotFound /> },
];

/*
 * Route table (React Router data mode). Created once, outside React, as the docs require.
 * The shell (AppLayout: top bar, navs, chat button) loads at once; pages are lazy (lazyPages.js)
 * and PageTransition shows a skeleton while a page's file downloads.
 */
export const routes = [
  // Suspended users see only this minimal frame (wordmark, reason, Sign out).
  {
    element: <SuspendedLayout />,
    children: [{ path: "suspended", element: <Suspended /> }],
  },
  {
    element: <AppLayout />,
    // A pathless route around every page: when one throws, RouteError takes its place inside the
    // shell (top bar and navs stay), instead of replacing the whole app.
    children: [{ errorElement: <RouteError />, children: pages }],
  },
];

export const router = createBrowserRouter(routes);
