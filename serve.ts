// Midnight Derby — tiny static server for local play-testing.
// Serves game/ from the repository root on a chosen port. Node stdlib only.

import { createServer } from "node:http";
import { readFile } from "node:fs/promises";
import { extname, join, normalize, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const repoRoot = resolve(new URL(".", import.meta.url).pathname);
const gameRoot = join(repoRoot, "game");

const TYPES: Record<string, string> = {
  ".html": "text/html; charset=utf-8",
  ".js": "text/javascript; charset=utf-8",
  ".mjs": "text/javascript; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".json": "application/json; charset=utf-8",
  ".png": "image/png",
  ".jpg": "image/jpeg",
  ".svg": "image/svg+xml",
};

function portFromArgs(): number {
  const flag = process.argv.indexOf("--port");
  if (flag >= 0 && process.argv[flag + 1]) {
    const p = Number(process.argv[flag + 1]);
    if (Number.isInteger(p) && p > 0 && p < 65536) return p;
  }
  return 8080;
}

const server = createServer(async (req, res) => {
  try {
    const url = new URL(req.url ?? "/", "http://localhost");
    let rel = decodeURIComponent(url.pathname);
    if (rel === "/") rel = "/index.html";
    const file = normalize(join(gameRoot, rel));
    if (!file.startsWith(gameRoot)) {
      res.writeHead(403);
      res.end("forbidden");
      return;
    }
    const body = await readFile(file);
    res.writeHead(200, { "content-type": TYPES[extname(file)] ?? "application/octet-stream" });
    res.end(body);
  } catch {
    res.writeHead(404);
    res.end("not found");
  }
});

const port = portFromArgs();
server.listen(port, () => {
  console.log(`Midnight Derby serving game/ at http://localhost:${port}/`);
});
