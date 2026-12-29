import { execFileSync } from 'node:child_process';
import { existsSync, lstatSync, readdirSync, readFileSync } from 'node:fs';
import { dirname, join, relative, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');

// Pattern sources are written so that this file does not match its own patterns.
const SECRET_PATTERNS: ReadonlyArray<{ name: string; re: RegExp }> = [
  { name: 'anthropic-key-prefix', re: /sk-ant[-]/ },
  { name: 'sk-style-key', re: /sk-[A-Za-z0-9]{20,}/ },
  { name: 'google-api-key', re: /AIza[0-9A-Za-z_-]{35}/ },
  { name: 'google-oauth-client-secret', re: /GOCSPX[-]/ },
  { name: 'private-key-block', re: /-----BEGIN [^\n]*PRIVATE KEY[-]{5}/ },
  { name: 'github-token', re: /ghp_[A-Za-z0-9]+|github_pat_[A-Za-z0-9_]+/ },
];

// Explicit, narrow list: in package-lock.json only, the base64 `integrity` values are blanked
// before scanning, because a sha512 base64 run could by chance contain "AIza" + 35 characters.
// Everything else in the file (resolved URLs, names) is still scanned. uv.lock hashes are
// lowercase hex and cannot match any pattern, so uv.lock is not exempted.
const INTEGRITY_STRIPPED_FILES: readonly string[] = ['package-lock.json'];

function scanText(text: string, file = ''): string[] {
  const body = INTEGRITY_STRIPPED_FILES.includes(file)
    ? text.replace(/"integrity":\s*"[^"]*"/g, '"integrity": ""')
    : text;
  return SECRET_PATTERNS.filter(({ re }) => re.test(body)).map(({ name }) => name);
}

const SKIP_DIRS = new Set(['.git', 'node_modules', '.venv', 'dist', 'coverage', '__pycache__', '.pytest_cache']);

function walk(dir: string, out: string[]): void {
  for (const name of readdirSync(dir)) {
    if (SKIP_DIRS.has(name)) continue;
    const full = join(dir, name);
    const st = lstatSync(full);
    if (st.isSymbolicLink()) continue;
    if (st.isDirectory()) walk(full, out);
    else out.push(relative(root, full).split('\\').join('/'));
  }
}

function isUntrackedByRule(file: string): boolean {
  const base = file.split('/').pop() ?? file;
  return base === '.env' || /^\.env\.(?!example$)/.test(base) || base.endsWith('.log');
}

function listFiles(): string[] {
  try {
    const out = execFileSync('git', ['ls-files', '-z'], { cwd: root, encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] });
    const files = out.split('\0').filter(Boolean);
    if (files.length > 0) return files;
  } catch {
    // git unavailable or not a repository: fall back to a filesystem walk
  }
  const files: string[] = [];
  walk(root, files);
  return files.filter((f) => !isUntrackedByRule(f));
}

describe('repository hygiene', () => {
  it('git-ignores .env and .env.* except .env.example', () => {
    const rules = readFileSync(join(root, '.gitignore'), 'utf8')
      .split(/\r?\n/)
      .map((l) => l.trim());
    expect(rules, '.gitignore must ignore .env').toContain('.env');
    expect(rules, '.gitignore must ignore .env.*').toContain('.env.*');
    expect(rules, '.gitignore must re-include .env.example').toContain('!.env.example');
    expect(rules.indexOf('!.env.example')).toBeGreaterThan(rules.indexOf('.env.*'));
    const reincludes = rules.filter((r) => r.startsWith('!') && /\.env/.test(r) && r !== '!.env.example');
    expect(reincludes, 'no rule may re-include .env files other than .env.example').toEqual([]);
  });

  it('keeps only placeholder values in .env.example', () => {
    const lines = readFileSync(join(root, '.env.example'), 'utf8').split(/\r?\n/);
    const bad: string[] = [];
    lines.forEach((line, i) => {
      const t = line.trim();
      if (!t || t.startsWith('#')) return;
      const m = t.match(/^(?:export\s+)?([A-Za-z_][A-Za-z0-9_]*)=(.*)$/);
      if (!m) {
        bad.push(`line ${i + 1} (not KEY=value)`);
        return;
      }
      const value = (m[2] ?? '').trim().replace(/^(['"])(.*)\1$/, '$2');
      const ok = value === '' || /^changeme$/i.test(value) || /^<[^<>]+>$/.test(value);
      if (!ok) bad.push(`line ${i + 1} (${m[1]})`);
    });
    expect(bad, 'non-placeholder values in .env.example (values not shown)').toEqual([]);
  });

  it('has no secret-looking content in tracked files', () => {
    const findings: string[] = [];
    for (const file of listFiles()) {
      const abs = join(root, file);
      if (!existsSync(abs) || !lstatSync(abs).isFile()) continue;
      for (const name of scanText(readFileSync(abs, 'latin1'), file)) {
        findings.push(`${file}: matches pattern ${name}`);
      }
    }
    // Only file names and pattern names are reported, never the matched text.
    expect(findings, 'secret-like content found (values not shown)').toEqual([]);
  });

  it('pattern self-test: detects synthetic secrets, ignores integrity hashes', () => {
    const fakes: Array<[string, string]> = [
      ['anthropic-key-prefix', 'sk-' + 'ant-' + 'x'.repeat(10)],
      ['sk-style-key', 'sk-' + 'a'.repeat(24)],
      ['google-api-key', 'AIza' + 'A'.repeat(35)],
      ['google-oauth-client-secret', 'GOCSPX' + '-' + 'abc'],
      ['private-key-block', '-----BEGIN ' + 'RSA PRIVATE KEY' + '-----'],
      ['github-token', 'ghp_' + 'a'.repeat(36)],
    ];
    for (const [name, text] of fakes) {
      expect(scanText(text)).toContain(name);
    }
    const integrity = `"integrity": "sha512-${'AIza' + 'B'.repeat(35)}=="`;
    expect(scanText(integrity, 'package-lock.json')).toEqual([]);
    expect(scanText('abcdef0123456789'.repeat(4), 'services/analytics/uv.lock')).toEqual([]);
    expect(isUntrackedByRule('apps/api/.env')).toBe(true);
    expect(isUntrackedByRule('.env.example')).toBe(false);
  });
});
