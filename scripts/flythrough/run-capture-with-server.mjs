import { spawn } from "node:child_process";
import path from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const PROJECT_ROOT = path.resolve(__dirname, "..", "..");

function runNodeScript(scriptName) {
  return new Promise((resolve, reject) => {
    const child = spawn(process.execPath, [path.join(__dirname, scriptName)], {
      cwd: PROJECT_ROOT,
      stdio: "inherit",
      env: process.env,
    });
    child.on("close", (code) =>
      code === 0
        ? resolve()
        : reject(new Error(`${scriptName} exited with code ${code}`))
    );
  });
}

async function waitForServer(url, timeoutMs = 30_000) {
  const start = Date.now();
  while (Date.now() - start < timeoutMs) {
    try {
      const res = await fetch(url);
      if (res.ok) return;
    } catch {
      // keep polling
    }
    await new Promise((r) => setTimeout(r, 500));
  }
  throw new Error(`Timed out waiting for ${url}`);
}

async function main() {
  console.log("[runner] Starting temporary Next.js server on port 3000...");
  const server = spawn(
    process.platform === "win32" ? "npm.cmd" : "npm",
    ["run", "start", "--", "-p", "3000"],
    {
      cwd: PROJECT_ROOT,
      stdio: "pipe",
      env: process.env,
      shell: process.platform === "win32",
    }
  );

  server.stderr?.on("data", (chunk) => {
    const text = chunk.toString();
    if (text.trim()) process.stderr.write(`[next] ${text}`);
  });

  try {
    await waitForServer("http://localhost:3000/?capture=1");
    console.log("[runner] Next.js server is ready. Running capture.mjs...");
    await runNodeScript("capture.mjs");
  } finally {
    console.log("[runner] Stopping temporary Next.js server...");
    if (process.platform === "win32" && server.pid) {
      spawn("taskkill", ["/pid", String(server.pid), "/T", "/F"], {
        stdio: "ignore",
      });
    } else {
      server.kill("SIGTERM");
    }
  }

  console.log("[runner] Running render-previews.mjs...");
  await runNodeScript("render-previews.mjs");
}

main().catch((err) => {
  console.error("[runner] Fatal error:", err);
  process.exit(1);
});
