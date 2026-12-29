// Hands GLAZEWAY in: copies game/ and screenshots/ to /output and writes the dossier the judge reads.
// On your own computer:  MAKEFUN_OUTPUT_DIR=out node main.ts
import { cpSync, mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { buildDossier, type DossierCaps } from './vendor/makefun-game.ts';

const repository = import.meta.dirname;
const output = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';

/** The gate's own limits, from the bounty's rules. */
const gateLimits: DossierCaps = {
  text_max_bytes: 160 * 1024,
  screenshots: { max: 4, max_bytes: 256 * 1024 },
  game_max_files: 993,
  game_max_bytes: 48 * 1024 * 1024,
  game_path_max_bytes: 1000,
};

mkdirSync(output, { recursive: true });
for (const folder of ['game', 'screenshots']) cpSync(join(repository, folder), join(output, folder), { recursive: true });
writeFileSync(join(output, 'dossier.json'), buildDossier(output, gateLimits));
