/*
 * The shared esbuild service. Both pipelines need it — transpile() for the old
 * single-bundle shape, bundleGraph() for the code-split ESM shape — so the
 * choice of build and the one-time setup live here.
 *
 * Native esbuild first, esbuild-wasm as the fallback. The native Go binary is
 * an optional dependency: it is fast and not bound by the 4 GiB a 32-bit
 * WebAssembly instance can address (only by the machine's own memory), which
 * matters since re-bundling a recent code-split release (3500+ modules) needs
 * more than that, so esbuild-wasm dies with "out of memory". But the native
 * binary may be missing (optional deps skipped, unsupported platform) or unable
 * to run — on older macOS (10.15–11) it refuses to load since it links macOS
 * 12+ symbols. Then esbuild-wasm keeps cc2js working anywhere Node 18+ runs,
 * just slower and only for releases that fit in its memory.
 *
 * The choice is made on first use, not at import, so commands that never touch
 * esbuild (--help, ls, clean, …) don't pay for starting it. The probe is a
 * synchronous transformSync('1'): it throws (rather than crashing the process,
 * as the async service can on a binary/host version mismatch) when the binary
 * is missing, broken or cannot run. It runs on esbuild's sync worker thread,
 * which keeps its own esbuild process alive, so stop() it once the probe is
 * done — the real work goes through the async service.
 *
 * Both packages have the same API. esbuild-wasm needs a one-time initialize()
 * (once per process); in Node it auto-loads its own bundled esbuild.wasm — the
 * wasmURL/wasmModule/worker options are browser-only and throw here.
 *
 * CC2JS_FORCE_WASM=1 skips the native build, e.g. to test the fallback.
 */
type Esbuild = typeof import('esbuild-wasm');

export type EsbuildFlavor = 'native' | 'wasm';

let picked: { esbuild: Esbuild; flavor: EsbuildFlavor } | undefined;

function pick(): { esbuild: Esbuild; flavor: EsbuildFlavor } {
  if (picked) return picked;
  if (process.env.CC2JS_FORCE_WASM !== '1') {
    let native: Esbuild | undefined;
    try {
      native = require('esbuild') as Esbuild;
      native.transformSync('1'); // throws if the binary is missing or cannot run
      void native.stop(); // only ends the probe's worker thread + process
      picked = { esbuild: native, flavor: 'native' };
      return picked;
    } catch {
      void native?.stop().catch(() => {});
    }
  }
  picked = { esbuild: require('esbuild-wasm') as Esbuild, flavor: 'wasm' };
  return picked;
}

/** which esbuild build is in use: the native binary or the WebAssembly fallback */
export function esbuildFlavor(): EsbuildFlavor {
  return pick().flavor;
}

let ready: Promise<Esbuild> | undefined;

/** The esbuild to use, set up once (initialize() for esbuild-wasm only). */
export function ensureReady(): Promise<Esbuild> {
  if (!ready) {
    ready = (async () => {
      const { esbuild, flavor } = pick();
      if (flavor === 'wasm') await esbuild.initialize({});
      return esbuild;
    })();
  }
  return ready;
}
