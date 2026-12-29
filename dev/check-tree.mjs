// Checks the files at every change of section:  node dev/check-tree.mjs
import { execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { cpSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { buildDossier } from '../vendor/makefun-game.ts';

const FEWEST = 90;
const MOST = 110;
const MEBIBYTE = 1024 * 1024;
const JUDGE_READS = 160 * 1024;
/** sha256 of starter/vendor/makefun-game.ts in the kit of best-curling-game-20261228-2125. */
const KIT_LIBRARY = process.argv[2] ?? readFileSync(join(import.meta.dirname, '../../kit/best-curling-game-20261228-2125-kit/kit.json'), 'utf8')
  .match(/"path": "starter\/vendor\/makefun-game\.ts",\s*"sha256": "([0-9a-f]{64})"/)[1];
/** sha256 of the same files in the npm package three 0.180.0, byte for byte. */
const THREE = {
  'game/vendor/three.module.min.js': 'e2b5ee6bccd38fd6d8a2428546b83c5f2426d84b152ef82be8055556e3b40eb6',
  'game/vendor/three.core.min.js': '61ba0df005b05991361d040d8ff670e1aadfd0ce7aeebd1fdb0725957a8957de',
};

const repository = join(import.meta.dirname, '..');
const read = (path) => readFileSync(join(repository, path));
const sha256 = (path) => createHash('sha256').update(read(path)).digest('hex');
const files = execFileSync('git', ['ls-files', '--cached', '--others', '--exclude-standard', '--deduplicate'], { cwd: repository, encoding: 'utf8' }).split('\n').filter(Boolean);
const game = files.filter((path) => path.startsWith('game/'));
const vendored = game.filter((path) => path.startsWith('game/vendor/'));
const own = game.filter((path) => !vendored.includes(path));
const sources = own.filter((path) => path.endsWith('.js'));
const stubs = sources.filter((path) => read(path).includes('// STUB'));
const bytesOf = (paths) => paths.reduce((sum, path) => sum + read(path).length, 0);
const textBytes = bytesOf(own.filter((path) => /\.(html|js|css|json)$/.test(path)));
const words = (path) => read(path).toString();

/** Every file that a source file imports, or the import map names, must be there. */
const missing = sources.flatMap((path) => [...words(path).matchAll(/from '(\.[^']+)'/g)]
  .map(([, asked]) => join(path, '..', asked).replaceAll('\\', '/'))
  .filter((asked) => !game.includes(asked))
  .map((asked) => `${path} asks for ${asked}`));

/** What the judge gets is the source plus a heading and a fence for each file, so it is measured on a real dossier with a blank picture. */
function dossierBytes() {
  const folder = mkdtempSync(join(tmpdir(), 'glazeway-dossier-'));
  try {
    cpSync(join(repository, 'game'), join(folder, 'game'), { recursive: true });
    mkdirSync(join(folder, 'screenshots'));
    writeFileSync(join(folder, 'screenshots', 'blank.png'), Buffer.from('89504e470d0a1a0a', 'hex'));
    return Buffer.byteLength(JSON.parse(new TextDecoder().decode(buildDossier(folder, { text_max_bytes: 4 * MEBIBYTE }))).text);
  } finally {
    rmSync(folder, { recursive: true, force: true });
  }
}
const judged = dossierBytes();

const checks = [
  [judged <= JUDGE_READS, `the judge reads every file: ${judged} of ${JUDGE_READS} bytes of dossier text`],
  [game.length >= FEWEST && game.length <= MOST, `${game.length} files in game/ (${FEWEST} to ${MOST})`],
  [files.length <= MOST, `${files.length} files in the whole repository (at most ${MOST})`],
  [sha256('vendor/makefun-game.ts') === KIT_LIBRARY, 'vendor/makefun-game.ts is the kit\'s copy, unchanged'],
  [Object.entries(THREE).every(([path, hash]) => sha256(path) === hash), 'three.js 0.180.0 is the npm package\'s copy, unchanged'],
  [vendored.every((path) => /(\.min\.js|licence\.txt)$/.test(path)), `game/vendor/ holds only *.min.js and their licence (${(bytesOf(vendored) / 1024).toFixed(0)} KiB)`],
  [bytesOf(game) < 48 * MEBIBYTE && Math.max(...game.map((path) => read(path).length)) < 25 * MEBIBYTE, `game/ weighs ${(bytesOf(game) / MEBIBYTE).toFixed(2)} MiB (at most 48, and 25 a file)`],
  [sources.every((path) => !/["'`](https?:)?\/\/[a-z]/i.test(words(path))), 'no source file names an address on the network'],
  [sources.every((path) => /^[a-z0-9-]+\.js$/.test(path.split('/').at(-1))), 'every source file is named in plain words'],
  [missing.length === 0, `every import leads to a file in game/ ${missing.join('; ')}`],
];
for (const [good, sentence] of checks) console.log(`${good ? 'ok  ' : 'FAIL'} ${sentence}`);
console.log(`     ${sources.length - stubs.length} source files work, ${stubs.length} are still stubs; ${textBytes} bytes of source text`);
process.exitCode = checks.every(([good]) => good) ? 0 : 1;
