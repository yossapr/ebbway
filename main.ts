// Hands in EBBWAY: copies the playable game and its screenshots to /output, then writes the
// dossier the judge reads with make.fun's vendored library. Node 22, standard library only.
//
//   play it:   node serve.ts            then open http://localhost:8080
//   hand it in: MAKEFUN_OUTPUT_DIR=out node main.ts
import { cpSync, mkdirSync, readdirSync, rmSync, statSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildDossier, DossierError, type DossierCaps } from './vendor/makefun-game.ts';

const repository = fileURLToPath(new URL('.', import.meta.url));
const output = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';

/** The limits this competition's gate holds an entry to. */
const caps: DossierCaps = {
  text_max_bytes: 163840,
  screenshots: { max: 4, max_bytes: 262144 },
  game_max_files: 993,
  game_max_bytes: 50331648,
  game_path_max_bytes: 1000,
};

/** Copies one top folder of the repository into the output, leaving nothing from an earlier run. */
function handIn(folder: 'game' | 'screenshots'): void {
  rmSync(join(output, folder), { recursive: true, force: true });
  mkdirSync(join(output, folder), { recursive: true });
  cpSync(join(repository, folder), join(output, folder), { recursive: true });
}

/** Counts the files and bytes under a folder, for the line printed at the end. */
function measure(folder: string): { files: number; bytes: number } {
  let files = 0;
  let bytes = 0;
  for (const entry of readdirSync(folder, { withFileTypes: true, recursive: true })) {
    if (!entry.isFile()) continue;
    files++;
    bytes += statSync(join(entry.parentPath, entry.name)).size;
  }
  return { files, bytes };
}

handIn('game');
handIn('screenshots');
try {
  const dossier = buildDossier(output, caps);
  writeFileSync(join(output, 'dossier.json'), dossier);
  const { files, bytes } = measure(join(output, 'game'));
  console.log(`EBBWAY handed in: ${files} game files, ${(bytes / 1024).toFixed(0)} KiB, dossier ${dossier.length} characters`);
} catch (problem) {
  if (!(problem instanceof DossierError)) throw problem;
  console.error(`No dossier written: ${problem.message}`);
  process.exitCode = 1;
}
