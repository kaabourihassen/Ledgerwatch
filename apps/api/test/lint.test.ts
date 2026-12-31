import { fileURLToPath } from 'node:url';
import { ESLint } from 'eslint';
import { describe, expect, it } from 'vitest';

const root = fileURLToPath(new URL('../../..', import.meta.url));

async function lint(code: string, filePath: string) {
  const eslint = new ESLint({ cwd: root });
  const [result] = await eslint.lintText(code, { filePath: `${root}${filePath}` });
  return result!.messages.filter((m) => m.ruleId === 'no-restricted-syntax');
}

const file = 'apps/api/src/routes/x.ts';

describe('ADR-002 route registration lint rule', () => {
  it.each(['get', 'post', 'put', 'patch', 'delete', 'all', 'route'])(
    'reports app.%s outside routeTable.ts',
    async (verb) => {
      const msgs = await lint(`app.${verb}('/x', h);\n`, file);
      expect(msgs).toHaveLength(1);
      expect(msgs[0]!.message).toContain('ADR-002');
    },
  );

  it.each([
    `router.get('/x', h);`,
    `v1Router.get('/x', h);`,
    `api.post('/x', h);`,
    `server.get('/x', h);`,
    `this.app.get('/x', h);`,
    `this.router.get('/x', h);`,
    `app['post']('/x', h);`,
    `app.route('/x');`,
  ])('reports %s', async (code) => {
    expect(await lint(`${code}\n`, file)).toHaveLength(1);
  });

  it.each([
    `v1.get('/x', h);`,
    `admin.post('/x', h);`,
    `r.get('/x', h);`,
    `r.get(\`/x\`, h);`,
    `express.Router().get('/x', h);`,
    `express.Router().get(path, h);`,
    `app.use('/v1', v1);`,
    `foo.use('/v1', v1);`,
  ])('reports %s regardless of the variable name', async (code) => {
    const msgs = await lint(`${code}\n`, file);
    expect(msgs).toHaveLength(1);
    expect(msgs[0]!.message).toContain('ADR-002');
  });

  it('does not flag unrelated calls', async () => {
    expect(await lint(`map.get('key');\ncache.get(id);\napp.use(mw);\n`, file)).toHaveLength(0);
  });

  it('allows reading a setting with app.get(name)', async () => {
    expect(await lint(`app.get('trust proxy');\n`, file)).toHaveLength(0);
  });

  it('allows direct verbs inside routeTable.ts', async () => {
    expect(await lint(`app.get('/x', h);\n`, 'apps/api/src/http/routeTable.ts')).toHaveLength(0);
  });
});
