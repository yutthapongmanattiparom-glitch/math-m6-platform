import fs from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { chromium } from "playwright";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const OUTPUT_DIR = path.join(__dirname, "output");
const FLOATS_DIR = path.join(OUTPUT_DIR, "floats");

const TARGET_URL = process.env.FLYTHROUGH_URL || "http://localhost:3000/?capture=1";
const VIEWPORT_WIDTH = 1440;
const VIEWPORT_HEIGHT = 900;
const DPR = 2;

async function main() {
  await fs.mkdir(FLOATS_DIR, { recursive: true });

  console.log(`[capture] Launching Chromium (${VIEWPORT_WIDTH}px @ ${DPR}x)...`);
  const browser = await chromium.launch({
    headless: true,
    args: ["--font-render-hinting=none", "--disable-gpu-sandbox"],
  });

  try {
    const context = await browser.newContext({
      viewport: { width: VIEWPORT_WIDTH, height: VIEWPORT_HEIGHT },
      deviceScaleFactor: DPR,
    });
    const page = await context.newPage();

    console.log(`[capture] Navigating to ${TARGET_URL}`);
    await page.goto(TARGET_URL, { waitUntil: "networkidle", timeout: 45_000 });

    // Wait for fonts and all images to settle completely
    await page.evaluate(async () => {
      await document.fonts.ready;
      const imgs = Array.from(document.querySelectorAll("img"));
      await Promise.all(
        imgs.map((img) => {
          if (img.complete && img.naturalWidth > 0) return Promise.resolve();
          return new Promise((resolve) => {
            img.addEventListener("load", resolve, { once: true });
            img.addEventListener("error", resolve, { once: true });
          });
        })
      );
    });

    await page.waitForTimeout(300);

    const metrics = await page.evaluate(() => {
      const pageWidth = document.documentElement.clientWidth;
      const pageHeight = document.documentElement.scrollHeight;
      const heroSection = document.querySelector("main > section");
      const heroRect = heroSection?.getBoundingClientRect();
      const heroHeight = heroRect
        ? Math.round(heroRect.bottom + window.scrollY)
        : 760;

      const floatEls = Array.from(
        document.querySelectorAll('[data-flythrough-float="true"]')
      );
      const floats = floatEls.map((el, index) => {
        const rect = el.getBoundingClientRect();
        const elevationRaw = Number(
          el.getAttribute("data-float-elevation") ?? "26"
        );
        const elevation = Number.isFinite(elevationRaw)
          ? Math.max(16, Math.min(44, elevationRaw))
          : 26;
        return {
          index,
          id: `float-${String(index + 1).padStart(2, "0")}`,
          x: Math.round(rect.left + window.scrollX),
          y: Math.round(rect.top + window.scrollY),
          width: Math.round(rect.width),
          height: Math.round(rect.height),
          elevation,
        };
      });

      return { pageWidth, pageHeight, heroHeight, floats };
    });

    console.log(
      `[capture] Page dimensions: ${metrics.pageWidth}x${metrics.pageHeight}, Hero height: ${metrics.heroHeight}, Floating layers: ${metrics.floats.length}`
    );

    // 1. Capture composite Hero Card (with floats visible) for the Title Card transition
    const heroCardHeight = Math.min(metrics.pageHeight, Math.max(720, metrics.heroHeight));
    const heroCardPath = path.join(OUTPUT_DIR, "hero-card.png");
    await page.screenshot({
      path: heroCardPath,
      clip: {
        x: 0,
        y: 0,
        width: VIEWPORT_WIDTH,
        height: heroCardHeight,
      },
    });
    console.log(`[capture] Saved hero-card.png (${VIEWPORT_WIDTH}x${heroCardHeight})`);

    // 2. Capture each floating layer individually with transparent background
    const capturedFloats = [];
    for (const item of metrics.floats) {
      if (item.width <= 0 || item.height <= 0) continue;

      const fileName = `${item.id}.png`;
      const outPath = path.join(FLOATS_DIR, fileName);

      // Temporarily isolate the target element so rounded corners have clean alpha
      await page.evaluate((targetIdx) => {
        const allFloats = Array.from(
          document.querySelectorAll('[data-flythrough-float="true"]')
        );
        const target = allFloats[targetIdx];
        if (!target) return;

        // Mark target and its ancestors
        const keepSet = new Set();
        let curr = target;
        while (curr) {
          keepSet.add(curr);
          curr = curr.parentElement;
        }

        // Hide everything outside target's subtree, and make ancestors transparent
        const allNodes = Array.from(document.querySelectorAll("body *"));
        for (const node of allNodes) {
          if (target.contains(node)) continue;
          if (keepSet.has(node)) {
            node.dataset.__origBg = node.style.background;
            node.dataset.__origBgColor = node.style.backgroundColor;
            node.dataset.__origBorder = node.style.borderColor;
            node.style.background = "transparent";
            node.style.backgroundColor = "transparent";
            node.style.borderColor = "transparent";
          } else {
            node.dataset.__origVis = node.style.visibility;
            node.style.visibility = "hidden";
          }
        }
        document.documentElement.dataset.__origBg =
          document.documentElement.style.background;
        document.body.dataset.__origBg = document.body.style.background;
        document.documentElement.style.background = "transparent";
        document.body.style.background = "transparent";
      }, item.index);

      const locator = page
        .locator('[data-flythrough-float="true"]')
        .nth(item.index);
      await locator.screenshot({
        path: outPath,
        omitBackground: true,
      });

      // Restore visibility & backgrounds
      await page.evaluate(() => {
        const allNodes = Array.from(document.querySelectorAll("body *"));
        for (const node of allNodes) {
          if ("__origVis" in node.dataset) {
            node.style.visibility = node.dataset.__origVis ?? "";
            delete node.dataset.__origVis;
          }
          if ("__origBg" in node.dataset) {
            node.style.background = node.dataset.__origBg ?? "";
            delete node.dataset.__origBg;
          }
          if ("__origBgColor" in node.dataset) {
            node.style.backgroundColor = node.dataset.__origBgColor ?? "";
            delete node.dataset.__origBgColor;
          }
          if ("__origBorder" in node.dataset) {
            node.style.borderColor = node.dataset.__origBorder ?? "";
            delete node.dataset.__origBorder;
          }
        }
        document.documentElement.style.background =
          document.documentElement.dataset.__origBg ?? "";
        document.body.style.background =
          document.body.dataset.__origBg ?? "";
      });

      capturedFloats.push({
        id: item.id,
        file: `floats/${fileName}`,
        x: item.x,
        y: item.y,
        width: item.width,
        height: item.height,
        elevation: item.elevation,
      });
      console.log(
        `[capture] Extracted ${fileName} (${item.width}x${item.height} @ y=${item.y}, elev=${item.elevation}px)`
      );
    }

    // 3. Hide all floating elements and capture clean full-page base texture
    await page.evaluate(() => {
      const allFloats = Array.from(
        document.querySelectorAll('[data-flythrough-float="true"]')
      );
      for (const el of allFloats) {
        el.style.visibility = "hidden";
      }
    });

    const fullPagePath = path.join(OUTPUT_DIR, "full-page.png");
    await page.screenshot({
      path: fullPagePath,
      fullPage: true,
    });
    console.log(`[capture] Saved full-page.png`);

    // 4. Write layout.json
    const layout = {
      capturedAt: new Date().toISOString(),
      sourceUrl: TARGET_URL,
      pageWidth: metrics.pageWidth,
      pageHeight: metrics.pageHeight,
      heroHeight: heroCardHeight,
      dpr: DPR,
      fullPageFile: "full-page.png",
      heroCardFile: "hero-card.png",
      logoFile: "/public/images/skt-math-logo-mark.png",
      floats: capturedFloats,
    };

    const layoutPath = path.join(OUTPUT_DIR, "layout.json");
    await fs.writeFile(layoutPath, JSON.stringify(layout, null, 2), "utf8");
    console.log(`[capture] Wrote ${layoutPath}`);
  } finally {
    await browser.close();
  }
}

main().catch((err) => {
  console.error("[capture] Fatal error:", err);
  process.exit(1);
});
