// The esbuild pick (native first, esbuild-wasm as fallback) happens once per
// process, so each case runs in its own plain-node child. esb.ts is compiled
// to a temp dir first — not loaded through tsx, which runs on esbuild itself
// and would break along with the native binary in the failure cases.
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { after, test } from 'node:test';
import ts from 'typescript';

const ROOT = path.resolve(__dirname, '..');
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'cc2js-esb-'));
after(() => fs.rmSync(tmp, { recursive: true, force: true }));

const src = fs.readFileSync(path.join(ROOT, 'src/esb.ts'), 'utf8');
const js = ts.transpileModule(src, {
  compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 }
});
fs.writeFileSync(path.join(tmp, 'esb.js'), js.outputText);

// Prints what the child saw: whether importing alone loaded esbuild, which
// build was picked, and a real transform + bundle through it.
fs.writeFileSync(
  path.join(tmp, 'probe.js'),
  `const esb = require('./esb.js');
const eager = Object.keys(require.cache).some((k) => /[\\\\/]esbuild(-wasm)?[\\\\/]/.test(k));
(async () => {
  const p = esb.ensureReady();
  const same = p === esb.ensureReady();
  const esbuild = await p;
  const t = await esbuild.transform('const a = null ?? 1; export { a }', { format: 'cjs', target: 'node18' });
  const b = await esbuild.build({
    stdin: { contents: 'import { a } from "./a"; console.log(a)', resolveDir: __dirname },
    plugins: [{ name: 'v', setup(bld) {
      bld.onResolve({ filter: /^\\.\\/a$/ }, () => ({ path: 'a', namespace: 'v' }));
      bld.onLoad({ filter: /.*/, namespace: 'v' }, () => ({ contents: 'export const a = 42' }));
    } }],
    bundle: true, write: false, format: 'cjs', platform: 'node'
  });
  console.log(JSON.stringify({ eager, same, flavor: esb.esbuildFlavor(), transform: t.code, bundle: b.outputFiles[0].text }));
})().catch((e) => { console.error(e); process.exit(1); });
`
);

function run(env: Record<string, string | undefined>, nodePath = path.join(ROOT, 'node_modules')) {
  const childEnv: NodeJS.ProcessEnv = { ...process.env, NODE_PATH: nodePath };
  delete childEnv.CC2JS_FORCE_WASM;
  delete childEnv.ESBUILD_BINARY_PATH;
  for (const [k, v] of Object.entries(env)) if (v !== undefined) childEnv[k] = v;
  const out = execFileSync(process.execPath, [path.join(tmp, 'probe.js')], {
    env: childEnv,
    encoding: 'utf8',
    timeout: 60_000,
    stdio: ['ignore', 'pipe', 'pipe']
  });
  const r = JSON.parse(out.trim().split('\n').pop() as string);
  assert.equal(r.eager, false, 'importing esb must not load esbuild');
  assert.equal(r.same, true, 'ensureReady() returns one shared promise');
  assert.match(r.transform, /exports/);
  assert.match(r.bundle, /42/);
  return r.flavor as string;
}

test('esb: native esbuild by default', () => {
  assert.equal(run({}), 'native');
});

test('esb: only CC2JS_FORCE_WASM=1 forces esbuild-wasm', () => {
  assert.equal(run({ CC2JS_FORCE_WASM: '1' }), 'wasm');
  for (const v of ['', '0', 'false', 'true']) assert.equal(run({ CC2JS_FORCE_WASM: v }), 'native', JSON.stringify(v));
});

test('esb: falls back to esbuild-wasm when the native binary cannot run', () => {
  // An existing executable that is not esbuild: it exits on the service flags.
  assert.equal(run({ ESBUILD_BINARY_PATH: process.execPath }), 'wasm');
});

test('esb: falls back to esbuild-wasm when the native package is not installed', () => {
  const nm = path.join(tmp, 'node_modules');
  fs.mkdirSync(nm);
  fs.symlinkSync(path.join(ROOT, 'node_modules/esbuild-wasm'), path.join(nm, 'esbuild-wasm'), 'junction');
  assert.equal(run({}, nm), 'wasm');
});
