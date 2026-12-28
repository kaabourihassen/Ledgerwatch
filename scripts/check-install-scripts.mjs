// Fails when package-lock.json adds or changes a `hasInstallScript: true` entry
// compared with a base lockfile. Usage: node scripts/check-install-scripts.mjs <base-lock.json>
// Exit 0: no new or changed install-script packages. Exit 1: list printed, security review needed.
// Exit 2: usage or read error.
import { readFileSync } from 'node:fs';

const basePath = process.argv[2];
if (!basePath) {
  console.error('usage: node scripts/check-install-scripts.mjs <base-package-lock.json>');
  process.exit(2);
}

function load(path) {
  try {
    const lock = JSON.parse(readFileSync(path, 'utf8'));
    if (typeof lock.packages !== 'object' || lock.packages === null) {
      throw new Error('no "packages" object (lockfileVersion 2 or 3 required)');
    }
    return lock.packages;
  } catch (error) {
    console.error(`check-install-scripts: cannot read ${path}: ${error.message}`);
    process.exit(2);
  }
}

const base = load(basePath);
const head = load('package-lock.json');

const flagged = [];
for (const [path, entry] of Object.entries(head)) {
  if (entry.hasInstallScript !== true) continue;
  const before = base[path];
  const unchanged =
    before?.hasInstallScript === true &&
    before.version === entry.version &&
    before.integrity === entry.integrity &&
    before.resolved === entry.resolved;
  if (!unchanged) flagged.push(`${path || '(root)'}@${entry.version ?? '?'}`);
}

if (flagged.length > 0) {
  console.error('Install-script packages added or changed; security review required:');
  for (const item of flagged) console.error(`  - ${item}`);
  process.exit(1);
}
console.log('check-install-scripts: no new or changed install-script packages.');
