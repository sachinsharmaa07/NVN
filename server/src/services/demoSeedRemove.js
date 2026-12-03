// seed:demo --remove (M6-SEED): deletes what the seed made, found through the demo people (`demo|` sign-in
// ids): their issues, supports, notifications, posts, comments, flags, blog posts and invites, the area
// department when nobody real uses it, the people, and the Cloudinary assets tagged nivaran_demo.
// Audit rows stay (history). A real person's issue is never deleted; one a demo crew owned just loses its owner.
import { BlogPollVote } from "../models/BlogPollVote.js";
import { BlogPost } from "../models/BlogPost.js";
import { BlogReaction } from "../models/BlogReaction.js";
import { CategoryMapping } from "../models/CategoryMapping.js";
import { City } from "../models/City.js";
import { Comment } from "../models/Comment.js";
import { Department } from "../models/Department.js";
import { Flag } from "../models/Flag.js";
import { Issue } from "../models/Issue.js";
import { Notification } from "../models/Notification.js";
import { Post } from "../models/Post.js";
import { StaffInvite } from "../models/StaffInvite.js";
import { Support } from "../models/Support.js";
import { User } from "../models/User.js";
import { trusted } from "./adminUserSupport.js";
import { DEMO_ID_PREFIX } from "./demoSeedPeople.js";
import { deleteDemoPhotos } from "./demoSeedPhotos.js";

const IN = (ids) => trusted({ $in: ids });

/** What the area department leaves behind once demo people are gone: removable only if nothing real points at it. */
async function areaDepartment(area, demoIds) {
  const city = await City.findOne({ code: area.cityCode }, "_id").lean();
  const dept =
    city && (await Department.findOne({ cityId: city._id, code: area.code }, "_id").lean());
  if (!dept) return null;
  const used =
    (await User.exists({ departmentId: dept._id, _id: trusted({ $nin: demoIds }) })) ||
    (await Issue.exists({ departmentId: dept._id, reporterId: trusted({ $nin: demoIds }) }));
  return used ? null : dept;
}

/** Dry run unless `apply`. Returns counts of what is (or was) deleted. */
export async function removeDemo({ apply = false, area, fetchImpl } = {}) {
  const ids = await User.find({
    auth0Ids: trusted({ $regex: `^${DEMO_ID_PREFIX.replace("|", "\\|")}` }),
  }).distinct("_id");
  const issueIds = await Issue.find({ reporterId: IN(ids) }).distinct("_id");
  const postIds = await Post.find({ authorId: IN(ids) }).distinct("_id");
  const commentFilter = { $or: [{ authorId: IN(ids) }, { postId: IN(postIds) }] };
  const commentIds = await Comment.find(commentFilter).distinct("_id");
  const blogIds = await BlogPost.find({ authorId: IN(ids) }).distinct("_id");
  const dept = await areaDepartment(area, ids);
  const counts = {
    users: ids.length,
    issues: issueIds.length,
    posts: postIds.length,
    comments: commentIds.length,
    blogPosts: blogIds.length,
    areaDepartment: dept ? 1 : 0,
  };
  if (!apply) return { ...counts, applied: false };

  await Support.deleteMany({ $or: [{ userId: IN(ids) }, { issueId: IN(issueIds) }] });
  await Notification.deleteMany({ $or: [{ userId: IN(ids) }, { issueId: IN(issueIds) }] });
  await Flag.deleteMany({
    $or: [{ userId: IN(ids) }, { targetId: IN([...postIds, ...commentIds]) }],
  });
  await Comment.deleteMany({ _id: IN(commentIds) });
  await Post.deleteMany({ _id: IN(postIds) });
  // M7-REACT: what real readers left on demo posts goes with the posts.
  await BlogReaction.deleteMany({ postId: IN(blogIds) });
  await BlogPollVote.deleteMany({ postId: IN(blogIds) });
  await BlogPost.deleteMany({ _id: IN(blogIds) });
  await StaffInvite.deleteMany({ invitedBy: IN(ids) });
  await Issue.deleteMany({ _id: IN(issueIds) });
  // Real reports a demo crew member owned keep their place in the queue, unowned.
  await Issue.updateMany({ assigneeId: IN(ids) }, { $set: { assigneeId: null } });
  await User.deleteMany({ _id: IN(ids) });
  if (dept) {
    // Its pincodes fall back to the city's default department (M6-AREA).
    await CategoryMapping.deleteMany({ departmentId: dept._id });
    await Department.deleteOne({ _id: dept._id });
  }
  const photos = await deleteDemoPhotos({ fetchImpl });
  return { ...counts, photos, applied: true };
}
