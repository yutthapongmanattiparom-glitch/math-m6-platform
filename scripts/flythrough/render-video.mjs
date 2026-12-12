import { spawn } from "node:child_process";
import fs from "node:fs/promises";
import http from "node:http";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { chromium } from "playwright";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const PROJECT_ROOT = path.resolve(__dirname, "..", "..");
const OUTPUT_DIR = path.join(__dirname, "output");

const DURATION_SEC = 14.5;
const WIDTH = 1440;
const HEIGHT = 1152;
const MODE = process.argv.includes("--mode=30fps-optflow")
  ? "30fps-optflow"
  : "60fps";
const CAPTURE_FPS = MODE === "30fps-optflow" ? 30 : 60;
const MOTION_BLUR_SAMPLES = MODE === "30fps-optflow" ? 8 : 16;

const MIME_TYPES = {
  ".html": "text/html; charset=utf-8",
  ".json": "application/json; charset=utf-8",
  ".png": "image/png",
  ".jpg": "image/jpeg",
  ".jpeg": "image/jpeg",
  ".webp": "image/webp",
};

/**
 * Procedurally synthesize 14.5s stereo 48kHz WAV audio:
 * - Soft air whoosh peaking at 8.66s (overhead lift)
 * - Crisp whoosh peaking at 9.80s (swoop into Hero)
 * - Warm sub-bass + harmonic chime impact at 9.97s (Title Card reveal)
 */
async function synthesizeAudioWav(outPath) {
  const sampleRate = 48_000;
  const numChannels = 2;
  const totalSamples = Math.ceil(DURATION_SEC * sampleRate);
  const left = new Float32Array(totalSamples);
  const right = new Float32Array(totalSamples);

  // Deterministic PRNG for clean filtered noise whooshes
  let seed = 133742;
  function rand() {
    seed = (seed * 1664525 + 1013904223) >>> 0;
    return (seed / 0xffffffff) * 2 - 1;
  }

  let lpL = 0;
  let lpR = 0;

  for (let i = 0; i < totalSamples; i++) {
    const t = i / sampleRate;

    // 1. Whoosh #1 at 8.66s (sigma = 0.28s)
    const d1 = (t - 8.66) / 0.28;
    const env1 = Math.exp(-0.5 * d1 * d1) * 0.24;

    // 2. Whoosh #2 at 9.80s (sigma = 0.14s)
    const d2 = (t - 9.80) / 0.14;
    const env2 = Math.exp(-0.5 * d2 * d2) * 0.34;

    const noiseL = rand();
    const noiseR = rand();
    const cutoff = 0.04 + env1 * 0.25 + env2 * 0.4;
    lpL += (noiseL - lpL) * cutoff;
    lpR += (noiseR - lpR) * cutoff;

    let sampleL = lpL * (env1 + env2);
    let sampleR = lpR * (env1 + env2);

    // 3. Impact + warm academic harmonic chime at 9.97s
    if (t >= 9.97) {
      const dt = t - 9.97;
      const subEnv = Math.exp(-dt * 4.5) * Math.min(1, dt / 0.008);
      const subFreq = 68 + 52 * Math.exp(-dt * 14);
      const sub = Math.sin(2 * Math.PI * subFreq * dt) * subEnv * 0.42;

      const chimeEnv = Math.exp(-dt * 1.65) * Math.min(1, dt / 0.015);
      // Warm major-9th triad (C5, G5, D6)
      const chime =
        (Math.sin(2 * Math.PI * 523.25 * dt) * 0.45 +
          Math.sin(2 * Math.PI * 783.99 * dt) * 0.32 +
          Math.sin(2 * Math.PI * 1174.66 * dt) * 0.18) *
        chimeEnv *
        0.16;

      sampleL += sub + chime;
      sampleR += sub + chime;
    }

    left[i] = Math.max(-0.98, Math.min(0.98, sampleL));
    right[i] = Math.max(-0.98, Math.min(0.98, sampleR));
  }

  // Encode 16-bit PCM WAV
  const dataBytes = totalSamples * numChannels * 2;
  const buf = Buffer.alloc(44 + dataBytes);
  buf.write("RIFF", 0);
  buf.writeUInt32LE(36 + dataBytes, 4);
  buf.write("WAVE", 8);
  buf.write("fmt ", 12);
  buf.writeUInt32LE(16, 16);
  buf.writeUInt16LE(1, 20); // PCM
  buf.writeUInt16LE(numChannels, 22);
  buf.writeUInt32LE(sampleRate, 24);
  buf.writeUInt32LE(sampleRate * numChannels * 2, 28);
  buf.writeUInt16LE(numChannels * 2, 32);
  buf.writeUInt16LE(16, 34);
  buf.write("data", 36);
  buf.writeUInt32LE(dataBytes, 40);

  let offset = 44;
  for (let i = 0; i < totalSamples; i++) {
    buf.writeInt16LE(Math.round(left[i] * 32767), offset);
    buf.writeInt16LE(Math.round(right[i] * 32767), offset + 2);
    offset += 4;
  }

  await fs.writeFile(outPath, buf);
  console.log(`[render-video] Synthesized 14.5s audio track -> ${outPath}`);
}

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
        });
        res.end(data);
      } catch {
        res.writeHead(404);
        res.end("Not Found");
      }
    });

    server.listen(0, "127.0.0.1", () => {
      resolve({ server, port: server.address().port });
    });
  });
}

async function main() {
  await fs.mkdir(OUTPUT_DIR, { recursive: true });
  const audioPath = path.join(OUTPUT_DIR, "audio.wav");
  const mp4Path = path.join(
    OUTPUT_DIR,
    MODE === "30fps-optflow"
      ? "skt-math-flythrough-1440x1152-optflow.mp4"
      : "skt-math-flythrough-1440x1152-60fps.mp4"
  );

  await synthesizeAudioWav(audioPath);

  const { server, port } = await startStaticServer();
  const sceneUrl = `http://127.0.0.1:${port}/scene.html`;
  const totalFrames = Math.round(DURATION_SEC * CAPTURE_FPS);

  console.log(
    `[render-video] Mode: ${MODE} | ${totalFrames} frames @ ${CAPTURE_FPS}fps | Motion blur: ${MOTION_BLUR_SAMPLES} subframes`
  );

  const ffmpegArgs = [
    "-y",
    "-f",
    "image2pipe",
    "-vcodec",
    "png",
    "-framerate",
    String(CAPTURE_FPS),
    "-i",
    "pipe:0",
    "-i",
    audioPath,
    ...(MODE === "30fps-optflow"
      ? ["-vf", "minterpolate=fps=60:mi_mode=mci:mc_mode=aobmc:me_mode=bidir:vsbmc=1"]
      : []),
    "-c:v",
    "libx264",
    "-preset",
    "slow",
    "-crf",
    "16",
    "-pix_fmt",
    "yuv420p",
    "-r",
    "60",
    "-c:a",
    "aac",
    "-b:a",
    "192k",
    "-movflags",
    "+faststart",
    "-shortest",
    mp4Path,
  ];

  const ffmpeg = spawn("ffmpeg", ffmpegArgs, {
    stdio: ["pipe", "inherit", "inherit"],
  });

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
      viewport: { width: WIDTH, height: HEIGHT },
      deviceScaleFactor: 1,
    });
    await page.goto(sceneUrl, { waitUntil: "networkidle", timeout: 45_000 });
    await page.waitForFunction(() => window.__FLYTHROUGH_READY__ === true, null, {
      timeout: 45_000,
    });

    for (let f = 0; f < totalFrames; f++) {
      const t = f / CAPTURE_FPS;
      await page.evaluate(
        ({ seconds, samples }) => window.seekTo(seconds, samples),
        { seconds: t, samples: MOTION_BLUR_SAMPLES }
      );
      const pngBuffer = await page.screenshot({ type: "png" });
      if (!ffmpeg.stdin.write(pngBuffer)) {
        await new Promise((resolve) => ffmpeg.stdin.once("drain", resolve));
      }
      if (f % 30 === 0 || f === totalFrames - 1) {
        console.log(
          `[render-video] Frame ${f + 1}/${totalFrames} (${t.toFixed(2)}s)`
        );
      }
    }

    ffmpeg.stdin.end();
    await new Promise((resolve, reject) => {
      ffmpeg.on("close", (code) =>
        code === 0
          ? resolve()
          : reject(new Error(`FFmpeg exited with code ${code}`))
      );
    });

    console.log(`[render-video] Done! Output saved to ${mp4Path}`);
  } finally {
    await browser.close();
    server.close();
  }
}

main().catch((err) => {
  console.error("[render-video] Fatal error:", err);
  process.exit(1);
});
