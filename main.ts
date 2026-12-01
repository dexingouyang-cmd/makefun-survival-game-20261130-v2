// Emberfall Vale — hand-in program.
//
// Copies game/ and screenshots/ from beside this file into the output
// directory, then writes dossier.json exactly as buildDossier returns it.
// Outside the grader, MAKEFUN_OUTPUT_DIR stands in for /output.
import { cpSync, existsSync, mkdirSync, readdirSync, readFileSync, statSync, writeFileSync } from "node:fs";
import { basename, dirname, join, relative } from "node:path";
import { fileURLToPath } from "node:url";
import {
  buildDossier,
  DOSSIER_MAX_BYTES,
  DOSSIER_MAX_IMAGES,
  DossierError,
  GAME_PATH_MAX_BYTES,
  INDEX_HTML_MAX_BYTES,
  type DossierCaps,
} from "./vendor/makefun-game.ts";

const CAPS: DossierCaps = {
  text_max_bytes: 163840,
  screenshots: { max: 4, max_bytes: 262144 },
  game_max_files: 993,
  game_max_bytes: 50331648,
  game_path_max_bytes: 1000,
};

const ENTRY_DIR = dirname(fileURLToPath(import.meta.url));
const OUTPUT_DIR = process.env.MAKEFUN_OUTPUT_DIR || "/output";

function walkFiles(dir: string, out: string[] = []): string[] {
  for (const name of readdirSync(dir)) {
    const p = join(dir, name);
    if (statSync(p).isDirectory()) walkFiles(p, out);
    else out.push(p);
  }
  return out;
}

// Lists the cap violations a refusal would be about, for the error report.
function listViolations(gameDir: string, shotsDir: string): string[] {
  const problems: string[] = [];
  const files = walkFiles(gameDir);
  if (files.length > CAPS.game_max_files) {
    problems.push(`game/: ${files.length} files, over the ${CAPS.game_max_files} file cap`);
  }
  let bytes = 0;
  for (const f of files) {
    const size = statSync(f).size;
    bytes += size;
    const rel = relative(gameDir, f);
    if (rel.length > GAME_PATH_MAX_BYTES) {
      problems.push(`game/${rel}: path is ${rel.length} bytes, over ${GAME_PATH_MAX_BYTES}`);
    }
    if (basename(f) === "index.html" && size > INDEX_HTML_MAX_BYTES) {
      problems.push(`game/index.html: ${size} bytes, over ${INDEX_HTML_MAX_BYTES}`);
    }
  }
  if (bytes > CAPS.game_max_bytes) {
    problems.push(`game/: ${bytes} bytes, over the ${CAPS.game_max_bytes} byte cap`);
  }
  if (existsSync(shotsDir)) {
    const shots = readdirSync(shotsDir).filter((n) => /\.(jpe?g|png)$/i.test(n));
    if (shots.length > DOSSIER_MAX_IMAGES) {
      problems.push(`screenshots/: ${shots.length} images, over the ${DOSSIER_MAX_IMAGES} image cap`);
    }
    for (const n of shots) {
      const size = statSync(join(shotsDir, n)).size;
      if (size > CAPS.screenshots.max_bytes) {
        problems.push(`screenshots/${n}: ${size} bytes, over ${CAPS.screenshots.max_bytes}`);
      }
    }
  }
  return problems;
}

async function main(): Promise<void> {
  const gameDir = join(ENTRY_DIR, "game");
  const shotsDir = join(ENTRY_DIR, "screenshots");
  const outGame = join(OUTPUT_DIR, "game");
  const outShots = join(OUTPUT_DIR, "screenshots");
  const outPath = join(OUTPUT_DIR, "dossier.json");

  mkdirSync(OUTPUT_DIR, { recursive: true });
  cpSync(gameDir, outGame, { recursive: true });
  if (existsSync(shotsDir)) cpSync(shotsDir, outShots, { recursive: true });

  let result: unknown;
  try {
    result = await buildDossier(OUTPUT_DIR, CAPS);
  } catch (err) {
    for (const p of listViolations(outGame, outShots)) {
      console.error(`refusal: ${p}`);
    }
    console.error(err instanceof Error ? err.message : String(err));
    process.exitCode = 1;
    return;
  }

  if (result instanceof Uint8Array) {
    writeFileSync(outPath, result);
  } else if (typeof result === "string") {
    writeFileSync(outPath, result);
  } else if (result && typeof result === "object") {
    writeFileSync(outPath, JSON.stringify(result));
  } else if (!existsSync(outPath)) {
    console.error("buildDossier returned nothing and wrote no dossier.json");
    process.exitCode = 1;
    return;
  }

  const bytes = statSync(outPath).size;
  if (bytes > DOSSIER_MAX_BYTES) {
    console.error(`refusal: dossier.json is ${bytes} bytes, over the ${DOSSIER_MAX_BYTES} cap`);
    process.exitCode = 1;
    return;
  }
  // Guard against a silent wrong-shape call: the dossier must name the game.
  // The bytes are still written verbatim — the gate compares them byte for byte.
  const dossierText = readFileSync(outPath, "utf8");
  if (!dossierText.includes("index.html")) {
    console.error("warning: dossier.json does not mention index.html; the game may not be inside it");
  }
  console.log(`dossier.json written: ${bytes} bytes`);
}

main().catch((err: unknown) => {
  console.error(err instanceof Error ? err.message : String(err));
  process.exitCode = 1;
});
