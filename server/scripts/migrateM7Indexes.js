// One-off, safe to rerun: builds the M7 indexes (usernames, escalated issues) and fills usernames for users from before M7.
// npm run migrate:m7-indexes -w server            dry run: reports, changes nothing
// npm run migrate:m7-indexes -w server -- --apply  writes
// Exit codes: 0 done (or dry run), 1 error.
import { config } from "../src/config/env.js";
import { connectDb, disconnectDb } from "../src/config/db.js";
import { migrateM7Indexes } from "../src/services/m7MigrationService.js";

async function main() {
  if (!config.MONGODB_URI) {
    console.error("Set MONGODB_URI.");
    return 1;
  }
  const apply = process.argv.includes("--apply");
  await connectDb(config.MONGODB_URI);
  try {
    const r = await migrateM7Indexes({ apply });
    const missing = Object.entries(r.missingIndexes).map(
      ([m, names]) => `${m}: ${names.join(", ")}`,
    );
    console.log(`Missing indexes: ${missing.join("; ") || "none"}.`);
    console.log(`Users without a username: ${r.usersWithoutUsername}.`);
    console.log(
      apply
        ? `Indexes built; usernames filled: ${r.usernamesFilled}.`
        : "Dry run. Rerun with --apply to write.",
    );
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
    console.error("Unexpected error:", err.message);
    process.exitCode = 1;
  });
