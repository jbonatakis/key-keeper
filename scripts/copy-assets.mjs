import { promises as fs } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const rootDir = path.resolve(__dirname, "..");
const distDir = path.join(rootDir, "dist");

const target = process.argv[2] ?? "chrome";
const manifestSource =
  target === "firefox"
    ? "public/manifest.firefox.json"
    : target === "chrome"
    ? "public/manifest.chrome.json"
    : "public/manifest.json";

const staticFiles = [
  { source: "assets/background.html", destination: "background.html" },
  { source: "assets/options.html", destination: "options.html" },
  { source: "assets/test.html", destination: "test.html" },
  { source: manifestSource, destination: "manifest.json" },
  { source: "src/background.js", destination: "background.js" },
  { source: "src/content-script.js", destination: "content-script.js" },
  { source: "src/options.js", destination: "options.js" },
];

await fs.mkdir(distDir, { recursive: true });

await Promise.all(
  staticFiles.map(async ({ source, destination }) => {
    const sourcePath = path.join(rootDir, source);
    const destinationPath = path.join(distDir, destination);
    try {
      await fs.copyFile(sourcePath, destinationPath);
    } catch (error) {
      if (error.code === "ENOENT") {
        return;
      }
      throw error;
    }
  })
);
