// npm run zip:store: the zip to upload to the Chrome Web Store.
//
// Builds with TABI_STORE=1 (lib/build.ts: run_code left out), checks the
// build for what a reviewer would reject, saves the zip as
// .output/tabi-<version>-chrome-store.zip, then rebuilds the ordinary build so
// the unpacked extension in .output/chrome-mv3 is the GitHub one again.

import { execSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const OUT = path.join(ROOT, '.output');
const BUILD = path.join(OUT, 'chrome-mv3');
const run = (cmd, env = {}) => execSync(cmd, { cwd: ROOT, stdio: 'inherit', env: { ...process.env, ...env } });

const { version } = JSON.parse(fs.readFileSync(path.join(ROOT, 'package.json'), 'utf8'));
const zip = path.join(OUT, `tabi-${version}-chrome.zip`);
const storeZip = path.join(OUT, `tabi-${version}-chrome-store.zip`);
fs.rmSync(zip, { force: true });
fs.rmSync(storeZip, { force: true });

run('npx wxt zip', { TABI_STORE: '1' });

const files = fs.readdirSync(BUILD, { recursive: true }).map(String).filter((f) => fs.statSync(path.join(BUILD, f)).isFile());
const text = files.filter((f) => /\.(js|html|css|json)$/.test(f)).map((f) => fs.readFileSync(path.join(BUILD, f), 'utf8')).join('\n');
const manifest = JSON.parse(fs.readFileSync(path.join(BUILD, 'manifest.json'), 'utf8'));
const problems = [
  // Code the model wrote, run on a page: not in the store build
  /"action": "run_code"/.test(text) && 'the run_code action is still offered to the model',
  /Let the agent run its own code/.test(text) && 'the run-its-own-code setting is still in Settings',
  // Remotely hosted code: every script must come from the package
  /<script[^>]+src=["']https?:/i.test(text) && 'a page loads a script from the network',
  files.some((f) => f.endsWith('.map')) && 'source maps are in the package',
  manifest.version !== version && `the manifest says ${manifest.version}, package.json ${version}`,
  manifest.description.length > 132 && `the manifest description is ${manifest.description.length} characters (132 at most)`,
  !fs.existsSync(zip) && `no zip at ${zip}`,
].filter(Boolean);

if (!problems.length) fs.renameSync(zip, storeZip);
console.log('\nRebuilding the ordinary build in .output/chrome-mv3 …');
run('npx wxt build', { TABI_STORE: '' });
const ordinary = fs.readdirSync(BUILD, { recursive: true }).map(String).filter((f) => f.endsWith('.js'))
  .some((f) => fs.readFileSync(path.join(BUILD, f), 'utf8').includes('Let the agent run its own code'));
if (!ordinary) problems.push('the ordinary build lost the run-its-own-code setting too');

if (problems.length) {
  console.error(`\nThe store build isn't ready:\n- ${problems.join('\n- ')}`);
  process.exit(1);
}
const kb = Math.round(fs.statSync(storeZip).size / 1024);
console.log(`\nStore zip: ${path.relative(ROOT, storeZip)} (${kb} KB, ${files.length} files, version ${version}).`);
console.log('Upload it at https://chrome.google.com/webstore/devconsole, with the listing in store/LISTING.md.');
