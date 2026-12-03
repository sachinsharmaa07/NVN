// PostToolUse hook: runs the project's Prettier on the file Claude just edited, so formatting never needs a
// separate step. Files listed in .prettierignore are skipped by Prettier itself. A failure never blocks Claude.
import { spawnSync } from "node:child_process";
import { existsSync } from "node:fs";
import path from "node:path";

const input = JSON.parse(await new Response(process.stdin).text());
const filePath = input.tool_input?.file_path;
const projectDir = process.env.CLAUDE_PROJECT_DIR ?? process.cwd();
const prettier = path.join(projectDir, "node_modules", ".bin", "prettier");

if (filePath && existsSync(filePath) && existsSync(prettier)) {
  spawnSync(prettier, ["--write", "--ignore-unknown", "--log-level", "warn", filePath], {
    stdio: "inherit",
  });
}
process.exit(0);
