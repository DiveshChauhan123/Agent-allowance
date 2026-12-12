import { spawn } from "node:child_process";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, "..");

async function waitForHealth(url, timeoutMs = 15000) {
  const start = Date.now();
  while (Date.now() - start < timeoutMs) {
    try {
      const res = await fetch(url);
      if (res.ok) return;
    } catch {
      // ignore until server is listening
    }
    await new Promise((r) => setTimeout(r, 300));
  }
  throw new Error(`Timed out waiting for ${url}`);
}

function runCommand(cmd, args, cwd) {
  return new Promise((resolve, reject) => {
    const child = spawn(cmd, args, {
      cwd,
      stdio: "inherit",
      shell: process.platform === "win32",
    });
    child.on("exit", (code) => {
      if (code === 0) resolve();
      else reject(new Error(`${cmd} ${args.join(" ")} exited with code ${code}`));
    });
  });
}

async function main() {
  if (!fs.existsSync(path.join(ROOT, ".env"))) {
    console.log("No .env found — running Testnet seed script first...");
    await runCommand("node", ["scripts/seed.mjs"], ROOT);
  }

  console.log("Starting local x402-style paywalled API server...");
  const serverProc = spawn("npm", ["--prefix", "agent", "run", "server"], {
    cwd: ROOT,
    stdio: "inherit",
    shell: process.platform === "win32",
  });

  const cleanup = () => {
    if (!serverProc.killed) {
      serverProc.kill();
    }
  };
  process.on("SIGINT", cleanup);
  process.on("SIGTERM", cleanup);

  try {
    const port = process.env.API_PORT || "4020";
    await waitForHealth(`http://localhost:${port}/health`);
    await runCommand("npm", ["--prefix", "agent", "run", "demo"], ROOT);
  } finally {
    cleanup();
  }
}

main().catch((err) => {
  console.error("Demo runner failed:", err);
  process.exit(1);
});
