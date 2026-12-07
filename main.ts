// Midnight Derby — hand-in program for the make.fun best soccer game bounty.
//
// Copies the static game under game/ and the screenshots under screenshots/
// into the output directory, then writes /output/dossier.json with the
// kit's buildDossier helper. Standard library only; runs twice and must
// produce byte-identical output both times, so nothing here depends on
// the clock, on randomness, or on the order the filesystem lists files.

import { cpSync, existsSync, mkdirSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { buildDossier } from "./vendor/makefun-game.ts";

const repoRoot = dirname(fileURLToPath(import.meta.url));
const outDir = process.env.MAKEFUN_OUTPUT_DIR ?? "/output";

function copyTree(sourceDir: string, targetDir: string): void {
  mkdirSync(targetDir, { recursive: true });
  cpSync(sourceDir, targetDir, { recursive: true });
}

function main(): void {
  const gameDir = join(repoRoot, "game");
  const shotsDir = join(repoRoot, "screenshots");
  if (!existsSync(gameDir)) throw new Error("game/ is missing from the repository");
  if (!existsSync(shotsDir)) throw new Error("screenshots/ is missing from the repository");

  mkdirSync(outDir, { recursive: true });
  copyTree(gameDir, join(outDir, "game"));
  copyTree(shotsDir, join(outDir, "screenshots"));

  const dossier = buildDossier(outDir, {
    text_max_bytes: 163840,
    screenshots: { max: 4, max_bytes: 262144 },
    game_max_files: 993,
    game_max_bytes: 50331648,
  });
  // A dossier that came back empty would hand in a broken entry, so
  // refuse to write one rather than silently producing it.
  if (dossier.length === 0) throw new Error("buildDossier returned an empty dossier");
  writeFileSync(join(outDir, "dossier.json"), dossier);
  console.log(`Midnight Derby dossier written: ${dossier.length} bytes`);
}

main();
