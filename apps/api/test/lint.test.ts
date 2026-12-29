import { fileURLToPath } from 'node:url';
import { ESLint } from 'eslint';
import { describe, expect, it } from 'vitest';

const root = fileURLToPath(new URL('../../..', import.meta.url));

async function lint(code: string, filePath: string) {
  const eslint = new ESLint({ cwd: root });
  const [result] = await eslint.lintText(code, { filePath: `${root}${filePath}` });
  return result!.messages.filter((m) => m.ruleId === 'no-restricted-syntax');
}

describe('ADR-002 route registration lint rule', () => {
  it.each(['get', 'post', 'put', 'patch', 'delete', 'all', 'route'])(
    'reports app.%s outside routeTable.ts',
    async (verb) => {
      const msgs = await lint(`app.${verb}('/x', h);\n`, 'apps/api/src/routes/x.ts');
      expect(msgs).toHaveLength(1);
      expect(msgs[0]!.message).toContain('ADR-002');
    },
  );

  it('reports router.get', async () => {
    expect(await lint(`router.get('/x', h);\n`, 'apps/api/src/routes/x.ts')).toHaveLength(1);
  });

  it('allows direct verbs inside routeTable.ts', async () => {
    expect(await lint(`app.get('/x', h);\n`, 'apps/api/src/http/routeTable.ts')).toHaveLength(0);
  });
});
