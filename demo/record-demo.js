const fs = require("node:fs/promises");
const path = require("node:path");
const { pathToFileURL } = require("node:url");
const { chromium } = require("playwright");

const root = path.resolve(__dirname);
const outputDir = path.join(root, "assets");
const videoDir = path.join(outputDir, "raw-video");
const videoPath = path.join(outputDir, "email-chatbot-dashboard-demo.webm");
const posterPath = path.join(outputDir, "email-chatbot-dashboard-demo-poster.png");
const chromePath = "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome";

async function main() {
  await fs.mkdir(videoDir, { recursive: true });
  await fs.rm(videoPath, { force: true });
  await fs.rm(posterPath, { force: true });

  const browser = await chromium.launch({
    headless: true,
    executablePath: chromePath,
  });

  const context = await browser.newContext({
    viewport: { width: 1440, height: 900 },
    deviceScaleFactor: 1,
    recordVideo: {
      dir: videoDir,
      size: { width: 1440, height: 900 },
    },
  });

  const page = await context.newPage();
  const demoUrl = `${pathToFileURL(path.join(root, "index.html")).href}?autoplay=1`;

  await page.goto(demoUrl, { waitUntil: "load" });
  await page.screenshot({ path: posterPath, fullPage: false });
  await page.waitForFunction(() => window.__demoDone === true, null, { timeout: 30000 });
  await page.close();
  await context.close();
  await browser.close();

  const files = await fs.readdir(videoDir);
  const webm = files.find((file) => file.endsWith(".webm"));
  if (!webm) {
    throw new Error("Playwright did not create a WebM recording.");
  }

  await fs.rename(path.join(videoDir, webm), videoPath);
  await fs.rm(videoDir, { recursive: true, force: true });
  console.log(`Wrote ${videoPath}`);
  console.log(`Wrote ${posterPath}`);
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
