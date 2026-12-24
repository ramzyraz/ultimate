// Collects everything the site serves into dist/, so local and hosted copies are identical.
import { cp, mkdir, rm } from 'node:fs/promises';
const nm = 'node_modules/', out = 'dist/', mp = nm + '@mediapipe/tasks-vision/';
await rm(out, { recursive: true, force: true });
await mkdir(out + 'vendor/wasm', { recursive: true });
for (const f of ['index.html', 'style.css', 'src', 'models']) await cp(f, out + f, { recursive: true });
await cp('og.jpg', out + 'og.jpg').catch(() => {});
await cp(mp + 'vision_bundle.mjs', out + 'vendor/vision_bundle.mjs');
for (const v of ['vision_wasm_internal', 'vision_wasm_module_internal']) for (const x of ['.js', '.wasm']) await cp(mp + 'wasm/' + v + x, out + 'vendor/wasm/' + v + x);
for (const f of ['dela-gothic-one', 'zen-kaku-gothic-new']) await cp(nm + '@fontsource/' + f, out + 'vendor/' + f, { recursive: true, filter: s => !/\.(json|md|scss|woff)$/.test(s) });
