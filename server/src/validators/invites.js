import { z } from "zod";
import { INVITE_ROLES } from "../models/StaffInvite.js";
import { INDIA_STATE_CODES } from "../utils/india.js";
import { objectId } from "./adminUsers.js";

// M6-INVITE. cityId: required for a super admin (the service checks), always the admin's own otherwise.
export const createInviteBody = z
  .object({
    email: z.string().trim().toLowerCase().email().max(254),
    role: z.enum(INVITE_ROLES),
    cityId: objectId.optional(),
    departmentId: objectId.optional(),
    stateCode: z.enum(INDIA_STATE_CODES).optional(), // M7-DESK: a state desk's state
  })
  .strict();

export const inviteListQuery = z
  .object({
    cityId: objectId.optional(),
    cursor: z.string().max(200).optional(),
    limit: z.coerce.number().int().min(1).max(50).default(20),
  })
  .strict();

export const inviteIdParams = z.object({ id: objectId }).strict();
