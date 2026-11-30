// seed:demo photos (M6-SEED): we download each approved Commons file (a 1280 px standard thumbnail, with our
// own User-Agent and backoff: Wikimedia answers Cloudinary's shared fetcher with 429) and send the bytes to
// Cloudinary, signed like a browser upload (same incoming transformation, so EXIF is dropped and size
// capped at 1600 px). public_id `demo_<key>` with overwrite=false makes a rerun return the stored asset.
// Every asset carries the `nivaran_demo` tag, which is how --remove finds them. No keys: no photos.
import { config } from "../config/env.js";
import { clock } from "../utils/clock.js";
import { blogFolder, cloudinarySignature, INCOMING, reportsFolder } from "./uploadService.js";

export const DEMO_TAG = "nivaran_demo";
const TIMEOUT_MS = 60_000;
const USER_AGENT = "NivaranDemoSeed/0.1 (civic app demo data)"; // Wikimedia asks scripts to name themselves
const wait = (ms) => new Promise((r) => setTimeout(r, ms));

/** A request that retries a timeout or a dropped connection (twice, after a pause); `step` names it in the error. */
async function call(fetchImpl, url, init, step, pauseMs) {
  for (let attempt = 0; ; attempt += 1) {
    try {
      return await fetchImpl(url, { ...init, signal: AbortSignal.timeout(TIMEOUT_MS) });
    } catch (err) {
      if (attempt >= 2) throw new Error(`${step} failed: ${err.message}`, { cause: err });
      await wait(pauseMs * 3);
    }
  }
}

export const photosEnabled = () =>
  Boolean(
    config.CLOUDINARY_CLOUD_NAME && config.CLOUDINARY_API_KEY && config.CLOUDINARY_API_SECRET,
  );

/** ".../commons/a/ab/Name.jpg" -> ".../commons/thumb/a/ab/Name.jpg/1280px-Name.jpg" (a standard width). */
export const thumbUrl = (fileUrl) =>
  fileUrl.replace(/\/commons\/(\w\/\w\w)\/([^/]+)$/, "/commons/thumb/$1/$2/1280px-$2");

/** The image as a data URI: the thumbnail, else the original. A 429 waits 5, 10, 20, 40 pauses. */
async function download(fileUrl, fetchImpl, pauseMs) {
  for (const url of [thumbUrl(fileUrl), fileUrl]) {
    for (let attempt = 0; attempt < 4; attempt += 1) {
      const res = await call(
        fetchImpl,
        url,
        { headers: { "User-Agent": USER_AGENT } },
        `Downloading ${url}`,
        pauseMs,
      );
      if (res.status === 429) {
        await wait(pauseMs * 5 * 2 ** attempt);
        continue;
      }
      if (!res.ok) break; // e.g. no thumbnail for a small original: try the original
      const type = res.headers.get("content-type") ?? "image/jpeg";
      return `data:${type};base64,${Buffer.from(await res.arrayBuffer()).toString("base64")}`;
    }
  }
  throw new Error(`Couldn't download ${fileUrl} from Wikimedia Commons; try again later.`);
}

/** One image: { key, kind, fileUrl } -> { publicId, width, height }. Throws with Cloudinary's message. */
async function upload(image, fetchImpl, pauseMs) {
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
    file: await download(image.fileUrl, fetchImpl, pauseMs),
    api_key: config.CLOUDINARY_API_KEY,
    signature: cloudinarySignature(params, config.CLOUDINARY_API_SECRET),
  });
  const res = await call(
    fetchImpl,
    `https://api.cloudinary.com/v1_1/${config.CLOUDINARY_CLOUD_NAME}/image/upload`,
    { method: "POST", body },
    `Uploading ${image.key} to Cloudinary`,
    pauseMs,
  );
  const data = await res.json().catch(() => ({}));
  if (!res.ok)
    throw new Error(`Cloudinary refused ${image.key}: ${data?.error?.message ?? res.status}`);
  return { publicId: data.public_id, width: data.width, height: data.height };
}

/** All images, one at a time (Commons and Cloudinary both rate-limit). Returns Map key -> photo. */
export async function uploadDemoPhotos(
  images,
  { fetchImpl = globalThis.fetch, log = console.log, pauseMs = 1000 } = {},
) {
  const photos = new Map();
  if (!photosEnabled()) return photos;
  for (const image of images) {
    photos.set(image.key, await upload(image, fetchImpl, pauseMs));
    log(`photo ${image.key}`);
    await wait(pauseMs); // about one file a second keeps us well inside Wikimedia's limits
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
