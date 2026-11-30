import { changeUsername } from "../services/usernameService.js";
import { toPublicUser, withGeoNames, updateOwnProfile } from "../services/userService.js";

/** req.user was loaded (and created on first sight) by loadUser, so there is nothing to sync here. */
export async function getMe(req, res) {
  res.json({ user: await withGeoNames(toPublicUser(req.user)) });
}

export async function patchMe(req, res) {
  // Only req.user.id picks the row: there is no :id param, so nobody can edit someone else here.
  const { username, ...profile } = req.valid.body;
  // The username first: when it is refused (taken, reserved, too soon), nothing else has changed.
  const named =
    username === undefined
      ? {}
      : await changeUsername(req.user, username, { ip: req.ip, requestId: req.id });
  const changes = Object.keys(profile).length ? await updateOwnProfile(req.user.id, profile) : {};
  res.json({ user: await withGeoNames(toPublicUser({ ...req.user, ...named, ...changes })) });
}
