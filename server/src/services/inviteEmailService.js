// The invite email (M6-INVITE), sent by the outbox after the invite commits, like notification emails:
// claimed before sending so two drains never mail twice, released on failure for a retry (max 3).
// The invitee has no account yet, so no language preference: one short mail in English and Hindi.
import { config } from "../config/env.js";
import { logger } from "../config/logger.js";
import { StaffInvite } from "../models/StaffInvite.js";
import { clock } from "../utils/clock.js";
import { stateNameFor } from "../utils/india.js";
import { trusted } from "./adminUserSupport.js";
import { sendEmail } from "./emailService.js";
import { escapeHtml as e } from "./emailTemplates.js";
import { lookupGeoNames } from "./geoNames.js";

const log = logger.child({ component: "invite-email" });
const MAX_ATTEMPTS = 3;

const ROLE = {
  en: {
    moderator: "moderator",
    staff: "staff",
    dept_head: "department head",
    city_admin: "city admin",
    state_officer: "the state desk", // M7-DESK
  },
  hi: {
    moderator: "मॉडरेटर",
    staff: "कर्मचारी",
    dept_head: "विभाग प्रमुख",
    city_admin: "शहर एडमिन",
    state_officer: "राज्य डेस्क",
  },
};

/** { subject, text, html } for one invite. `where` is "Roads, Kapurthala", "Kapurthala" or "Punjab" (a desk). */
export function renderInviteEmail({ role, where, url }) {
  const en = `You're invited to Nivaran as ${ROLE.en[role]} for ${where}. Sign in with this email address to start.`;
  const hi = `आपको निवारण पर ${where} के लिए ${ROLE.hi[role]} के रूप में बुलाया गया है। शुरू करने के लिए इसी ईमेल से साइन इन करें।`;
  const note = "This invite lasts 14 days. If you weren't expecting it, ignore this email.";
  const subject = "Your Nivaran invite · निवारण का न्योता";
  const text = [en, "", hi, "", `Sign in: ${url}`, "", note].join("\n");
  const html = `<!doctype html><html lang="en"><head><meta charset="utf-8"><title>${e(subject)}</title></head>
<body style="font-family:Mukta,'Noto Sans Devanagari',Arial,sans-serif;font-size:16px;line-height:1.6;color:#16242B;">
<p>${e(en)}</p><p lang="hi">${e(hi)}</p>
<p><a href="${e(url)}" style="color:#13697A;font-weight:600;">Sign in to Nivaran</a></p>
<p style="font-size:13px;color:#5B6B73;">${e(note)}</p></body></html>`;
  return { subject, text, html };
}

/** Sends up to `limit` pending invite emails. Returns { sent, failed }. */
export async function drainInviteEmails({ limit = 50, now = clock.now() } = {}) {
  const result = { sent: 0, failed: 0 };
  const pending = await StaffInvite.find({
    status: "pending",
    emailedAt: null,
    emailAttempts: trusted({ $lt: MAX_ATTEMPTS }),
    expiresAt: trusted({ $gt: now }),
  })
    .sort({ createdAt: 1 })
    .limit(limit)
    .lean();
  const names = await lookupGeoNames(pending);
  for (const invite of pending) {
    const claim = await StaffInvite.updateOne(
      { _id: invite._id, emailedAt: null },
      { $set: { emailedAt: now }, $inc: { emailAttempts: 1 } },
    );
    if (claim.modifiedCount === 0) continue;
    const where = invite.stateCode
      ? stateNameFor(invite.stateCode)
      : [names.department(invite.departmentId), names.city(invite.cityId)]
          .filter(Boolean)
          .join(", ");
    const mail = renderInviteEmail({
      role: invite.role,
      where,
      url: `${config.CLIENT_URL}/authority`,
    });
    try {
      await sendEmail({ to: invite.email, ...mail });
      result.sent += 1;
    } catch (err) {
      await StaffInvite.updateOne({ _id: invite._id }, { $set: { emailedAt: null } });
      result.failed += 1;
      log.warn({ event: "email.invite_failed", inviteId: String(invite._id), code: err?.code });
    }
  }
  return result;
}
