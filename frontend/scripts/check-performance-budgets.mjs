import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const root = path.resolve(__dirname, "..");
const appManifest = JSON.parse(fs.readFileSync(path.join(root, ".next", "app-build-manifest.json"), "utf8"));
const routeManifest = JSON.parse(fs.readFileSync(path.join(root, ".next", "app-path-routes-manifest.json"), "utf8"));

const budgets = {
  "/": 700_000,
  "/menu": 700_000,
  "/customer/dashboard": 800_000,
  "/owner/dashboard": 1_050_000,
  "/staff/dashboard": 950_000,
};

const routeEntries = Object.entries(routeManifest).map(([pageKey, route]) => [route, pageKey]);
const results = [];

for (const [route, budget] of Object.entries(budgets)) {
  const pageKey = routeEntries.find(([publicRoute]) => publicRoute === route)?.[1];
  if (!pageKey) {
    throw new Error(`Route ${route} was not found in app-path-routes-manifest.json`);
  }
  const assets = appManifest.pages[pageKey];
  if (!assets) {
    throw new Error(`No built assets found for ${route} (${pageKey})`);
  }

  const uniqueAssets = [...new Set(assets)];
  const totalBytes = uniqueAssets.reduce((sum, asset) => {
    const assetPath = path.join(root, ".next", asset.split("/").join(path.sep));
    return sum + fs.statSync(assetPath).size;
  }, 0);

  results.push({ route, totalBytes, budget, ok: totalBytes <= budget });
}

for (const result of results) {
  const totalKb = (result.totalBytes / 1024).toFixed(1);
  const budgetKb = (result.budget / 1024).toFixed(1);
  console.log(`${result.ok ? "PASS" : "FAIL"} ${result.route} ${totalKb} KB / ${budgetKb} KB`);
}

if (results.some((result) => !result.ok)) {
  process.exit(1);
}
