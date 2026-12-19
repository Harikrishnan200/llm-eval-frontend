// Own the Vite server in this process, avoiding shell/process-tree cleanup on Windows.
import { spawn } from "node:child_process";
import { fileURLToPath } from "node:url";
import { createServer } from "vite";
let server;
try {
  let baseURL = process.env.PLAYWRIGHT_BASE_URL;
  if (!baseURL) {
    server = await createServer({
      server: { host: "127.0.0.1", port: 5173, strictPort: true },
    });
    await server.listen();
    baseURL = "http://127.0.0.1:5173";
  }
  const cli = fileURLToPath(
    new URL("../node_modules/@playwright/test/cli.js", import.meta.url),
  );
  const child = spawn(
    process.execPath,
    [cli, "test", ...process.argv.slice(2)],
    {
      stdio: "inherit",
      windowsHide: true,
      env: { ...process.env, PLAYWRIGHT_BASE_URL: baseURL },
    },
  );
  process.exitCode = await new Promise((resolve, reject) => {
    child.once("error", reject);
    child.once("exit", (code) => resolve(code ?? 1));
  });
} finally {
  await server?.close();
}
