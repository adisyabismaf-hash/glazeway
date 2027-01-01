// Checks the files at every change of section:  node dev/check-tree.mjs
import { execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { cpSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { buildDossier } from '../vendor/makefun-game.ts';

const FEWEST = 90;
const MOST = 110;
/** The rules of the bounty allow 993 files in game/; this is our own limit for everything together. */
const MOST_IN_ALL = 113;
const MEBIBYTE = 1024 * 1024;
const JUDGE_READS = 160 * 1024;
/** Only scenery, sound and the finish of the picture may lie past that, where the judge gets their number and not their text. */
const MAY_BE_CUT = /^src\/(world|picture|sound)\/(?!twelve-rinks)/;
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

/** Every file that a source file imports must be there. */
const missing = sources.flatMap((path) => [...words(path).matchAll(/(?:from|import) '(\.[^']+)'/g)]
  .map(([, asked]) => join(path, '..', asked).replaceAll('\\', '/'))
  .filter((asked) => !game.includes(asked))
  .map((asked) => `${path} asks for ${asked}`));

/** What the judge gets is the source plus a heading and a fence for each file, so it is read from real dossiers with a blank picture. */
function dossierTexts(...caps) {
  const folder = mkdtempSync(join(tmpdir(), 'glazeway-dossier-'));
  try {
    cpSync(join(repository, 'game'), join(folder, 'game'), { recursive: true });
    mkdirSync(join(folder, 'screenshots'));
    writeFileSync(join(folder, 'screenshots', 'blank.png'), Buffer.from('89504e470d0a1a0a', 'hex'));
    return caps.map((most) => JSON.parse(new TextDecoder().decode(buildDossier(folder, { text_max_bytes: most }))).text);
  } finally {
    rmSync(folder, { recursive: true, force: true });
  }
}
const [everything, judged] = dossierTexts(4 * MEBIBYTE, JUDGE_READS);
const headings = (text) => [...text.matchAll(/^### game\/(\S+) \(\d+ lines?, (\d+) bytes\)$/gm)].map(([, path, bytes]) => ({ path, bytes: +bytes }));
const inOrder = headings(everything);
const isCutShort = / of this file's \d+ lines not shown\.\]/.test(judged);
const readWhole = headings(judged).length - (isCutShort ? 1 : 0);
const past = inOrder.slice(readWhole);
const kilobytes = (bytes) => `${(bytes / 1024).toFixed(1)} KiB`;

const checks = [
  [past.every(({ path }) => MAY_BE_CUT.test(path)), `the judge reads every file that is not scenery: ${readWhole} of ${inOrder.length} files whole${past.filter(({ path }) => !MAY_BE_CUT.test(path)).map(({ path }) => `; ${path} is past the cap`).join('')}`],
  [game.length >= FEWEST && game.length <= MOST, `${game.length} files in game/ (${FEWEST} to ${MOST})`],
  [files.length <= MOST_IN_ALL, `${files.length} files in the whole repository (at most ${MOST_IN_ALL})`],
  [sha256('vendor/makefun-game.ts') === KIT_LIBRARY, 'vendor/makefun-game.ts is the kit\'s copy, unchanged'],
  [Object.entries(THREE).every(([path, hash]) => sha256(path) === hash), 'three.js 0.180.0 is the npm package\'s copy, unchanged'],
  [vendored.every((path) => /(\.min\.js|licence\.txt)$/.test(path)), `game/vendor/ holds only *.min.js and their licence (${(bytesOf(vendored) / 1024).toFixed(0)} KiB)`],
  [bytesOf(game) < 48 * MEBIBYTE && Math.max(...game.map((path) => read(path).length)) < 25 * MEBIBYTE, `game/ weighs ${(bytesOf(game) / MEBIBYTE).toFixed(2)} MiB (at most 48, and 25 a file)`],
  [sources.every((path) => !/["'`](https?:)?\/\/[a-z]/i.test(words(path))), 'no source file names an address on the network'],
  [sources.every((path) => /^[a-z0-9-]+\.js$/.test(path.split('/').at(-1))), 'every source file is named in plain words'],
  [files.every((path) => !/double.?curl/i.test(`${path} ${/\.(woff2|png|jpg)$/.test(path) ? '' : words(path)}`)), 'no file carries the name of another curling game'],
  [missing.length === 0, `every import leads to a file in game/ ${missing.join('; ')}`],
];
for (const [good, sentence] of checks) console.log(`${good ? 'ok  ' : 'FAIL'} ${sentence}`);
const afterTheGame = inOrder[inOrder.findLastIndex(({ path }) => !MAY_BE_CUT.test(path)) + 1].path;
const gameEnds = Buffer.byteLength(everything.slice(0, everything.indexOf(`### game/${afterTheGame} `)));
console.log(`     dossier text: ${Buffer.byteLength(everything)} bytes, cap ${JUDGE_READS}; the last file that is not scenery ends at ${gameEnds}, so the game can still grow by ${JUDGE_READS - gameEnds} bytes`);
console.log(`     past the cap: ${past.map(({ path, bytes }, i) => `${path} (${kilobytes(bytes)}${i === 0 && isCutShort ? ', its first part is read' : ''})`).join(', ') || 'nothing'}`);
console.log(`     ${sources.length - stubs.length} source files work, ${stubs.length} are still stubs; ${textBytes} bytes of source text`);
process.exitCode = checks.every(([good]) => good) ? 0 : 1;
