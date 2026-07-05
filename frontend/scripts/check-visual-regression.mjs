import crypto from "node:crypto";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { spawn } from "node:child_process";
import { fileURLToPath } from "node:url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const root = path.resolve(__dirname, "..");
const baseUrl = process.env.VISUAL_BASE_URL ?? "http://127.0.0.1:3000";
const update = process.argv.includes("--update");
const baselinePath = path.join(__dirname, "visual-baselines.json");
const screenshotDir = path.join(root, ".visual-regression");
const runId = `${Date.now()}-${process.pid}`;

const scenarios = [
  { name: "home-mobile", route: "/", width: 390, height: 844, extraArgs: [] },
  { name: "home-tablet", route: "/", width: 768, height: 1024, extraArgs: [] },
  { name: "home-desktop", route: "/", width: 1440, height: 1200, extraArgs: [] },
  { name: "home-dark", route: "/", width: 1440, height: 1200, extraArgs: ["--force-dark-mode"] },
];

function resolveBrowser() {
  const candidates = [
    process.env.VISUAL_BROWSER,
    "C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe",
    "C:/Program Files/Microsoft/Edge/Application/msedge.exe",
    "C:/Program Files/Google/Chrome/Application/chrome.exe",
  ].filter(Boolean);

  const browser = candidates.find((candidate) => fs.existsSync(candidate));
  if (!browser) {
    throw new Error("No Chromium-compatible browser found for visual regression screenshots.");
  }
  return browser;
}

function resolvePowerShell() {
  const candidates = [
    process.env.VISUAL_PWSH,
    "C:/WINDOWS/System32/WindowsPowerShell/v1.0/powershell.exe",
  ].filter(Boolean);

  const shell = candidates.find((candidate) => fs.existsSync(candidate));
  if (!shell) {
    throw new Error("No PowerShell executable found for visual regression screenshots.");
  }
  return shell;
}

async function wait(ms) {
  await new Promise((resolve) => setTimeout(resolve, ms));
}

async function waitForServer(timeoutMs = 60_000) {
  const started = Date.now();
  while (Date.now() - started < timeoutMs) {
    try {
      const response = await fetch(baseUrl, { redirect: "manual" });
      if (response.status < 500) return;
    } catch {
      // keep waiting
    }
    await wait(1000);
  }
  throw new Error(`Timed out waiting for ${baseUrl}`);
}

async function waitForScreenshot(filePath, timeoutMs = 15_000) {
  const started = Date.now();
  while (Date.now() - started < timeoutMs) {
    if (fs.existsSync(filePath) && fs.statSync(filePath).size > 0) {
      return true;
    }
    await wait(250);
  }
  return false;
}

function escapeForPowerShellSingleQuotedString(value) {
  return value.replace(/'/g, "''");
}

async function screenshot(browser, shell, scenario) {
  fs.mkdirSync(screenshotDir, { recursive: true });
  const filePath = path.join(screenshotDir, `${scenario.name}-${runId}.png`);
  const screenshotTarget = filePath.split(path.sep).join("/");
  const browserProfileDir = path.join(screenshotDir, ".browser-profile", runId, scenario.name);
  fs.mkdirSync(browserProfileDir, { recursive: true });
  const browserProfileTarget = browserProfileDir.split(path.sep).join("/");
  const browserArgs = [
    "--headless=new",
    "--disable-gpu",
    "--hide-scrollbars",
    "--disable-extensions",
    "--disable-crash-reporter",
    "--no-default-browser-check",
    "--no-first-run",
    "--run-all-compositor-stages-before-draw",
    "--force-device-scale-factor=1",
    `--window-size=${scenario.width},${scenario.height}`,
    "--virtual-time-budget=5000",
    `--user-data-dir=${browserProfileTarget}`,
    `--screenshot=${screenshotTarget}`,
    ...scenario.extraArgs,
    `${baseUrl}${scenario.route}`,
  ];

  const psCommand = `$ErrorActionPreference = 'Stop'; $browser = '${escapeForPowerShellSingleQuotedString(browser)}'; $args = @(${browserArgs.map((arg) => `'${escapeForPowerShellSingleQuotedString(arg)}'`).join(", ")}); $p = Start-Process -FilePath $browser -ArgumentList $args -PassThru -Wait -WindowStyle Hidden; exit $p.ExitCode`;
  const psArgs = ["-NoProfile", "-Command", psCommand];

  return new Promise((resolve, reject) => {
    let stderr = "";
    const child = spawn(shell, psArgs, { cwd: root, stdio: ["ignore", "ignore", "pipe"] });
    child.stderr.on("data", (chunk) => {
      stderr += chunk.toString();
    });
    child.on("exit", async (code) => {
      if (await waitForScreenshot(filePath)) {
        resolve(filePath);
        return;
      }
      reject(new Error(`Browser screenshot failed for ${scenario.name} with exit code ${code}${stderr.trim() ? `: ${stderr.trim()}` : ""}`));
    });
    child.on("error", reject);
  });
}

function sha256(filePath) {
  const hash = crypto.createHash("sha256");
  hash.update(fs.readFileSync(filePath));
  return hash.digest("hex");
}

const browser = resolveBrowser();
const shell = resolvePowerShell();
await waitForServer();
const hashes = {};

for (const scenario of scenarios) {
  const imagePath = await screenshot(browser, shell, scenario);
  hashes[scenario.name] = sha256(imagePath);
}

if (update) {
  fs.writeFileSync(baselinePath, JSON.stringify({ baseUrl, scenarios: hashes }, null, 2) + os.EOL, "utf8");
  console.log(`Updated ${path.relative(root, baselinePath)}`);
} else {
  const baseline = JSON.parse(fs.readFileSync(baselinePath, "utf8"));
  const failures = [];
  for (const [name, hash] of Object.entries(hashes)) {
    const expected = baseline.scenarios?.[name];
    const ok = expected === hash;
    console.log(`${ok ? "PASS" : "FAIL"} ${name}`);
    if (!ok) failures.push({ name, expected, actual: hash });
  }
  if (failures.length) {
    throw new Error(`Visual regression mismatch: ${JSON.stringify(failures)}`);
  }
}
