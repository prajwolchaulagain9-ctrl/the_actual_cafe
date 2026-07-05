import fs from "node:fs";
import path from "node:path";
import { spawn } from "node:child_process";
import { fileURLToPath } from "node:url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const root = path.resolve(__dirname, "..");
const update = process.argv.includes("--update");
const baseUrl = process.env.VISUAL_BASE_URL ?? "http://127.0.0.1:3000";
const checker = path.join(__dirname, "check-visual-regression.mjs");
const nextCli = path.join(root, "node_modules", "next", "dist", "bin", "next");
const serverArgs = [nextCli, "start", "--hostname", "127.0.0.1", "--port", "3000"];
const serverReady = async () => {
  try {
    const response = await fetch(baseUrl, { redirect: "manual" });
    return response.status < 500;
  } catch {
    return false;
  }
};
const wait = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
const waitForServer = async (timeoutMs = 60_000) => {
  const started = Date.now();
  while (Date.now() - started < timeoutMs) {
    if (await serverReady()) return;
    await wait(1000);
  }
  throw new Error(`Timed out waiting for ${baseUrl}`);
};
const stopTree = (child) => {
  if (!child?.pid) return;
  if (process.platform === "win32") {
    spawn("taskkill", ["/pid", String(child.pid), "/t", "/f"], { stdio: "ignore" });
    return;
  }
  child.kill("SIGTERM");
};

let server = null;
try {
  if (!(await serverReady())) {
    server = spawn(process.execPath, serverArgs, { cwd: root, stdio: "ignore" });
    await waitForServer();
    await wait(1000);
  }

  const checkerArgs = [checker, ...(update ? ["--update"] : [])];
  await new Promise((resolve, reject) => {
    const child = spawn(process.execPath, checkerArgs, { cwd: root, stdio: "inherit" });
    child.on("exit", (code) => {
      if (code === 0) resolve();
      else reject(new Error(`Visual regression check failed with exit code ${code}`));
    });
    child.on("error", reject);
  });
} finally {
  stopTree(server);
}
