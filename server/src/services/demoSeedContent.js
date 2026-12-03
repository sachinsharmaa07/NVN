// seed:demo community posts and blog posts (M6-SEED). Written straight to the models, as the routes would
// have left them: community posts published (one hidden by three flags for the moderation queue), blog
// posts published with a cover and the photo credit at the end of the body.
import { BlogPost } from "../models/BlogPost.js";
import { Comment } from "../models/Comment.js";
import { Flag } from "../models/Flag.js";
import { Issue } from "../models/Issue.js";
import { Post } from "../models/Post.js";
import { toPoll } from "../utils/blogPoll.js";

const HOUR = 3600_000;

/** Two posts with replies for a place, plus the flagged one when `flagged` is set. Inside its transaction. */
export async function createPosts({ index: i, city, pin, citizens, posts, flagged, now, session }) {
  const by = (n) => citizens[(i * 7 + n) % citizens.length]._id;
  const made = { posts: 0, comments: 0, flags: 0 };
  for (let p = 0; p < 2; p += 1) {
    const [title, body, replies] = posts[(i + p) % posts.length];
    const at = new Date(now.getTime() - (30 + i * 5 + p * 50) * HOUR);
    const [post] = await Post.create(
      [
        {
          pincode: pin,
          cityId: city._id,
          authorId: by(p),
          title,
          body,
          commentCount: replies.length,
          createdAt: at,
        },
      ],
      { session },
    );
    made.posts += 1;
    for (const [r, text] of replies.entries()) {
      await Comment.create(
        [
          {
            postId: post._id,
            cityId: city._id,
            authorId: by(p + r + 1),
            body: text,
            createdAt: new Date(at.getTime() + (r + 1) * HOUR),
          },
        ],
        { session },
      );
      made.comments += 1;
    }
  }
  if (flagged) {
    // Hidden at the third flag (decision 7), waiting for a moderator.
    const [post] = await Post.create(
      [
        {
          pincode: pin,
          cityId: city._id,
          authorId: by(9),
          title: flagged[0],
          body: flagged[1],
          status: "hidden",
          flagCount: 3,
        },
      ],
      { session },
    );
    for (let f = 0; f < 3; f += 1) {
      await Flag.create(
        [{ targetType: "post", targetId: post._id, userId: by(10 + f), reason: "spam" }],
        { session },
      );
    }
    made.posts += 1;
    made.flags += 3;
  }
  return made;
}

/** "Photo: Ingo Mehling, CC BY-SA 4.0, Wikimedia Commons (<page>)" for a cover from images.json. */
const credit = (image) =>
  `Photo: ${image.author}, ${image.license}, Wikimedia Commons (${image.pageUrl}).`;

/** M7-EMBED: the paragraphs that show a demo ticket's live card; none when its place wasn't seeded. */
async function ticketCard(ticket) {
  if (!ticket) return [];
  const issue = await Issue.findOne({ idempotencyKey: ticket.key }, "ticketId").lean();
  return issue ? [ticket.intro, issue.ticketId] : [];
}

/**
 * The blog posts that don't exist yet (by slug). `authorFor(post)` returns the author's user or null (a
 * pincode post whose city wasn't seeded is skipped). `covers` maps cover key -> uploaded photo.
 */
export async function ensureBlog({ blog, images, covers, authorFor, now }) {
  let created = 0;
  for (const [n, post] of blog.entries()) {
    if (await BlogPost.exists({ slug: post.slug })) continue;
    const author = authorFor(post);
    if (!author) continue;
    const image = images.find((img) => img.key === post.cover);
    const cover = covers.get(post.cover);
    const publishedAt = new Date(now.getTime() - (n + 1) * 3 * 24 * HOUR);
    const paragraphs = [post.body, ...(await ticketCard(post.ticket)), image && credit(image)];
    await BlogPost.create({
      slug: post.slug,
      authorId: author._id,
      title: post.title,
      excerpt: post.excerpt,
      body: paragraphs.filter(Boolean).join("\n\n"),
      coverPublicId: cover?.publicId ?? null,
      coverAlt: cover ? post.alt : null,
      status: "published",
      publishedAt,
      scope: post.scope,
      tags: post.tags,
      poll: post.poll ? toPoll(post.poll, now) : null,
      ...(post.stateCode && { stateCode: post.stateCode }),
      ...(post.pincode && { pincode: post.pincode }),
      createdAt: publishedAt,
    });
    created += 1;
  }
  return created;
}
