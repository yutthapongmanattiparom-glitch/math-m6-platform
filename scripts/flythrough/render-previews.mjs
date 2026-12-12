import fs from "node:fs/promises";
import http from "node:http";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { chromium } from "playwright";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const PROJECT_ROOT = path.resolve(__dirname, "..", "..");
const OUTPUT_DIR = path.join(__dirname, "output");
const PREVIEWS_DIR = path.join(OUTPUT_DIR, "previews");

const PREVIEW_TIMESTAMPS = [0, 1.6, 2.5, 5, 6.5, 9.3, 11];

const MIME_TYPES = {
  ".html": "text/html; charset=utf-8",
  ".json": "application/json; charset=utf-8",
  ".png": "image/png",
  ".jpg": "image/jpeg",
  ".jpeg": "image/jpeg",
  ".webp": "image/webp",
  ".js": "application/javascript; charset=utf-8",
  ".css": "text/css; charset=utf-8",
};

function startStaticServer() {
  return new Promise((resolve) => {
    const server = http.createServer(async (req, res) => {
      try {
        const reqPath = decodeURIComponent((req.url || "/").split("?")[0]);
        let filePath;
        if (reqPath.startsWith("/public/")) {
          filePath = path.join(PROJECT_ROOT, reqPath.slice(1));
        } else if (reqPath === "/" || reqPath === "/scene.html") {
          filePath = path.join(__dirname, "scene.html");
        } else {
          filePath = path.join(__dirname, reqPath.slice(1));
        }

        const data = await fs.readFile(filePath);
        const ext = path.extname(filePath).toLowerCase();
        res.writeHead(200, {
          "Content-Type": MIME_TYPES[ext] || "application/octet-stream",
          "Cache-Control": "no-store",
        });
        res.end(data);
      } catch {
        res.writeHead(404);
        res.end("Not Found");
      }
    });

    server.listen(0, "127.0.0.1", () => {
      const addr = server.address();
      resolve({ server, port: addr.port });
    });
  });
}

async function main() {
  await fs.mkdir(PREVIEWS_DIR, { recursive: true });
  const { server, port } = await startStaticServer();
  const sceneUrl = `http://127.0.0.1:${port}/scene.html`;

  console.log(`[render-previews] Serving WebGL2 scene at ${sceneUrl}`);

  const browser = await chromium.launch({
    headless: true,
    args: [
      "--use-gl=angle",
      "--enable-webgl",
      "--ignore-gpu-blocklist",
      "--font-render-hinting=none",
    ],
  });

  try {
    const page = await browser.newPage({
      viewport: { width: 1440, height: 1152 },
      deviceScaleFactor: 1,
    });

    page.on("pageerror", (err) => console.error("[scene pageerror]", err));
    page.on("console", (msg) => {
      if (msg.type() === "error") console.error("[scene console.error]", msg.text());
    });

    await page.goto(sceneUrl, { waitUntil: "networkidle", timeout: 45_000 });
    await page.waitForFunction(
      () => window.__FLYTHROUGH_READY__ === true || Boolean(window.__FLYTHROUGH_ERROR__),
      null,
      { timeout: 45_000 }
    );

    const initErr = await page.evaluate(() => window.__FLYTHROUGH_ERROR__ || null);
    if (initErr) {
      throw new Error(`Scene failed to initialize: ${initErr}`);
    }

    for (const ts of PREVIEW_TIMESTAMPS) {
      // Use 8-subframe motion blur during fast swoop/glide previews for realism
      const samples = ts >= 7.75 && ts <= 10.0 ? 16 : 4;
      await page.evaluate(
        ({ seconds, blurSamples }) => {
          window.seekTo(seconds, blurSamples);
        },
        { seconds: ts, blurSamples: samples }
      );
      await page.waitForTimeout(60);

      const fileName = `preview-${ts.toFixed(1)}s.png`;
      const outPath = path.join(PREVIEWS_DIR, fileName);
      await page.screenshot({ path: outPath });
      console.log(`[render-previews] Rendered ${fileName}`);
    }

    console.log(`[render-previews] All ${PREVIEW_TIMESTAMPS.length} previews saved to ${PREVIEWS_DIR}`);
  } finally {
    await browser.close();
    server.close();
  }
}

main().catch((err) => {
  console.error("[render-previews] Fatal error:", err);
  process.exit(1);
});
