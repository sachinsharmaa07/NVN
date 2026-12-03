// PreToolUse hook: stops Claude's Edit and Write tools from touching secrets, generated files and git internals.
// Claude Code sends the tool call as JSON on stdin. Exit code 2 blocks the edit and shows stderr to Claude.
import path from "node:path";

const input = JSON.parse(await new Response(process.stdin).text());
const filePath = (input.tool_input?.file_path ?? "").replaceAll("\\", "/");
const name = path.basename(filePath);

// .env and .env.local are secrets; .env.example is the template and may be edited.
const isSecretEnv = /^\.env($|\.)/.test(name) && name !== ".env.example";

const blockedParts = ["/.git/", "/node_modules/", "/graphify-out/", "/dist/", "/dist-e2e/"];
const isGenerated =
  name === "package-lock.json" || blockedParts.some((part) => filePath.includes(part));

if (isSecretEnv || isGenerated) {
  console.error(
    `Blocked: ${filePath} is a secret or generated file. Ask Sachin, or change it with the tool that owns it (npm, git, graphify, vite).`,
  );
  process.exit(2);
}
process.exit(0);
