// Checks the files at every change of section:  node dev/check-tree.mjs
import { execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';

const FEWEST = 90;
const MOST = 110;
/** sha256 of starter/vendor/makefun-game.ts in the kit of best-curling-game-20261228-2125. */
const KIT_LIBRARY = process.argv[2] ?? readFileSync(join(import.meta.dirname, '../../kit/best-curling-game-20261228-2125-kit/kit.json'), 'utf8')
  .match(/"path": "starter\/vendor\/makefun-game\.ts",\s*"sha256": "([0-9a-f]{64})"/)[1];

const repository = join(import.meta.dirname, '..');
const read = (path) => readFileSync(join(repository, path));
const files = execFileSync('git', ['ls-files', '--cached', '--others', '--exclude-standard', '--deduplicate'], { cwd: repository, encoding: 'utf8' }).split('\n').filter(Boolean);
const game = files.filter((path) => path.startsWith('game/'));
const sources = game.filter((path) => path.endsWith('.js'));
const stubs = sources.filter((path) => read(path).includes('// STUB'));
const textBytes = game.filter((path) => /\.(html|js|css|json)$/.test(path)).reduce((sum, path) => sum + read(path).length, 0);

const checks = [
  [game.length >= FEWEST && game.length <= MOST, `${game.length} files in game/ (${FEWEST} to ${MOST})`],
  [files.length <= MOST, `${files.length} files in the whole repository (at most ${MOST})`],
  [createHash('sha256').update(read('vendor/makefun-game.ts')).digest('hex') === KIT_LIBRARY, 'vendor/makefun-game.ts is the kit\'s copy, unchanged'],
  [sources.every((path) => !/["'`](https?:)?\/\/[a-z]/i.test(read(path).toString())), 'no source file names an address on the network'],
  [sources.every((path) => /^[a-z0-9-]+\.js$/.test(path.split('/').at(-1))), 'every source file is named in plain words'],
];
for (const [good, words] of checks) console.log(`${good ? 'ok  ' : 'FAIL'} ${words}`);
console.log(`     ${sources.length - stubs.length} source files work, ${stubs.length} are still stubs; ${textBytes} of 163840 bytes of source text`);
process.exitCode = checks.every(([good]) => good) ? 0 : 1;
