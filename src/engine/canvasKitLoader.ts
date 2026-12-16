/**
 * Standalone CanvasKit WASM Loader (`canvasKitLoader.ts`)
 *
 * Resolves `canvaskit-wasm/bin/full` cleanly whether running inside the
 * monorepo workspace OR after exporting `character-mascots/` into its own
 * standalone repository (`cp -r character-mascots ~/dev/mascot-forge && npm i`).
 */

import path from 'path';

let cachedCanvasKit: any = null;

export async function loadCanvasKit(): Promise<any> {
  if (cachedCanvasKit) return cachedCanvasKit;
  const entry = require.resolve('canvaskit-wasm/bin/full/canvaskit.js');
  const dir = path.dirname(entry);
  // eslint-disable-next-line @typescript-eslint/no-var-requires
  const CanvasKitInit = require(entry);
  cachedCanvasKit = await CanvasKitInit({
    locateFile: (file: string) => path.join(dir, file),
  });
  return cachedCanvasKit;
}
