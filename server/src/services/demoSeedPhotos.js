// seed:demo photos (M6-SEED): Cloudinary fetches each approved Commons file by URL into our own folders,
// signed like a browser upload (same incoming transformation, so EXIF is dropped and size capped at
// 1600 px). public_id `demo_<key>` with overwrite=false makes a rerun return the stored asset. Every
// asset carries the `nivaran_demo` tag, which is how --remove finds them. No keys: no photos.
import { config } from "../config/env.js";
import { clock } from "../utils/clock.js";
import { blogFolder, cloudinarySignature, INCOMING, reportsFolder } from "./uploadService.js";

export const DEMO_TAG = "nivaran_demo";
const TIMEOUT_MS = 60_000; // Cloudinary downloads the original from Commons first

export const photosEnabled = () =>
  Boolean(
    config.CLOUDINARY_CLOUD_NAME && config.CLOUDINARY_API_KEY && config.CLOUDINARY_API_SECRET,
  );

/** One image: { key, kind } -> { publicId, width, height }. Throws with Cloudinary's message on failure. */
async function upload(image, fetchImpl) {
  const params = {
    folder: image.kind === "cover" ? blogFolder() : reportsFolder(),
    overwrite: "false",
    public_id: `demo_${image.key}`,
    tags: DEMO_TAG,
    timestamp: Math.floor(clock.now().getTime() / 1000),
    transformation: INCOMING,
  };
  const body = new URLSearchParams({
    ...params,
    file: image.fileUrl,
    api_key: config.CLOUDINARY_API_KEY,
    signature: cloudinarySignature(params, config.CLOUDINARY_API_SECRET),
  });
  const res = await fetchImpl(
    `https://api.cloudinary.com/v1_1/${config.CLOUDINARY_CLOUD_NAME}/image/upload`,
    { method: "POST", body, signal: AbortSignal.timeout(TIMEOUT_MS) },
  );
  const data = await res.json().catch(() => ({}));
  if (!res.ok)
    throw new Error(`Cloudinary refused ${image.key}: ${data?.error?.message ?? res.status}`);
  return { publicId: data.public_id, width: data.width, height: data.height };
}

/** All images, one at a time (Commons and Cloudinary both rate-limit). Returns Map key -> photo. */
export async function uploadDemoPhotos(
  images,
  { fetchImpl = globalThis.fetch, log = console.log } = {},
) {
  const photos = new Map();
  if (!photosEnabled()) return photos;
  for (const image of images) {
    photos.set(image.key, await upload(image, fetchImpl));
    log(`photo ${image.key}`);
  }
  return photos;
}

/** --remove: every asset with the demo tag, in both folders. Returns how many Cloudinary deleted. */
export async function deleteDemoPhotos({ fetchImpl = globalThis.fetch } = {}) {
  if (!photosEnabled()) return 0;
  const auth = Buffer.from(`${config.CLOUDINARY_API_KEY}:${config.CLOUDINARY_API_SECRET}`).toString(
    "base64",
  );
  const res = await fetchImpl(
    `https://api.cloudinary.com/v1_1/${config.CLOUDINARY_CLOUD_NAME}/resources/image/tags/${DEMO_TAG}`,
    {
      method: "DELETE",
      headers: { authorization: `Basic ${auth}` },
      signal: AbortSignal.timeout(TIMEOUT_MS),
    },
  );
  const data = await res.json().catch(() => ({}));
  if (!res.ok)
    throw new Error(`Cloudinary refused the delete: ${data?.error?.message ?? res.status}`);
  return Object.keys(data.deleted ?? {}).length;
}
