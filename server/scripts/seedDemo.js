// Demo data (M6-SEED). Never sends mail to demo people (example.invalid, notifications off).
// npm run seed:demo -w server                         dry run: what it would add
// npm run seed:demo -w server -- --apply              writes (photos too, when Cloudinary keys are set)
// npm run seed:demo -w server -- --apply --invite you@example.com:staff:PB-KAPURTHALA:ROADS
//                                                     also a real invite (email:role:CITY_CODE[:DEPT_CODE])
// npm run seed:demo -w server -- --apply --invite you+desk@example.com:state_officer:PB
//                                                     a state desk takes a state code; it signs in by email code
// npm run seed:demo -w server -- --remove             counts what --remove --yes would delete
// npm run seed:demo -w server -- --remove --yes       deletes the demo data and its photos
// Refuses NODE_ENV=production unless --allow-production. Exit codes: 0 done, 1 error.
import { readFileSync } from "node:fs";
import { config } from "../src/config/env.js";
import { connectDb, disconnectDb } from "../src/config/db.js";
import { seedDemo, refuseProduction } from "../src/services/demoSeedService.js";
import { removeDemo } from "../src/services/demoSeedRemove.js";
import * as content from "./seed/content.js";

const images = JSON.parse(readFileSync(new URL("./seed/images.json", import.meta.url)));
const args = process.argv.slice(2);
const has = (flag) => args.includes(flag);
const invites = args.flatMap((a, i) => (a === "--invite" && args[i + 1] ? [args[i + 1]] : []));

async function main() {
  if (!config.MONGODB_URI) {
    console.error("Set MONGODB_URI.");
    return 1;
  }
  refuseProduction(config.NODE_ENV, has("--allow-production"));
  await connectDb(config.MONGODB_URI);
  try {
    if (has("--remove")) {
      const r = await removeDemo({ apply: has("--yes"), area: content.AREA_DEPARTMENT });
      console.log(JSON.stringify(r, null, 2));
      if (!has("--yes")) console.log("Nothing deleted. Rerun with --remove --yes to delete these.");
      return 0;
    }
    const r = await seedDemo({
      apply: has("--apply"),
      allowProduction: has("--allow-production"),
      places: content.PLACES,
      images,
      content,
      invites,
      log: (line) => console.log(line),
    });
    console.log(JSON.stringify(r, null, 2));
    if (!r.applied) console.log("Dry run. Rerun with --apply to write.");
    return 0;
  } finally {
    await disconnectDb();
  }
}

main()
  .then((code) => {
    process.exitCode = code;
  })
  .catch((err) => {
    console.error("seed:demo failed:", err.message);
    process.exitCode = 1;
  });
