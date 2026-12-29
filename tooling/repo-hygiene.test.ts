import { execFileSync } from 'node:child_process';
import { existsSync, readdirSync, readFileSync, statSync } from 'node:fs';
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
  { name: 'private-key-block', re: /-----BEGIN [A-Z ]*PRIVATE KEY[-]{5}/ },
  { name: 'github-token', re: /ghp_[A-Za-z0-9]+|github_pat_[A-Za-z0-9_]+/ },
];

// Explicit ignore list: lockfiles carry integrity hashes and long package names that can
// false-positive on the two generic patterns only. Every other pattern still applies to them.
const LOCKFILE_IGNORES: Readonly<Record<string, readonly string[]>> = {
  'package-lock.json': ['sk-style-key', 'google-api-key'],
  'services/analytics/uv.lock': ['sk-style-key', 'google-api-key'],
};

const SKIP_DIRS = new Set(['.git', 'node_modules', '.venv', 'dist', 'coverage', '__pycache__', '.pytest_cache']);

function walk(dir: string, out: string[]): void {
  for (const name of readdirSync(dir)) {
    if (SKIP_DIRS.has(name)) continue;
    const full = join(dir, name);
    if (statSync(full).isDirectory()) walk(full, out);
    else out.push(relative(root, full).split('\\').join('/'));
  }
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
  return files.filter((f) => f !== '.env' && !/^\.env\.(?!example$)/.test(f));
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
  });

  it('keeps only placeholder values in .env.example', () => {
    const lines = readFileSync(join(root, '.env.example'), 'utf8').split(/\r?\n/);
    const bad: string[] = [];
    lines.forEach((line, i) => {
      const t = line.trim();
      if (!t || t.startsWith('#')) return;
      const m = /^(?:export\s+)?([A-Za-z_][A-Za-z0-9_]*)=(.*)$/.exec(t);
      if (!m) return;
      const value = (m[2] ?? '').trim().replace(/^(['"])(.*)\1$/, '$2');
      const ok = value === '' || /changeme/i.test(value) || /^<[^<>]+>$/.test(value);
      if (!ok) bad.push(`line ${i + 1} (${m[1]})`);
    });
    expect(bad, 'non-placeholder values in .env.example (values not shown)').toEqual([]);
  });

  it('has no secret-looking content in tracked files', () => {
    const findings: string[] = [];
    for (const file of listFiles()) {
      const abs = join(root, file);
      if (!existsSync(abs) || !statSync(abs).isFile()) continue;
      const text = readFileSync(abs, 'latin1');
      const ignored = LOCKFILE_IGNORES[file] ?? [];
      for (const { name, re } of SECRET_PATTERNS) {
        if (ignored.includes(name)) continue;
        if (re.test(text)) findings.push(`${file}: matches pattern ${name}`);
      }
    }
    // Only file names and pattern names are reported, never the matched text.
    expect(findings, 'secret-like content found (values not shown)').toEqual([]);
  });
});
