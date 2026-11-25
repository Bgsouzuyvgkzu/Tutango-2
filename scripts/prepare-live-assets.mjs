import { copyFile, mkdir, readdir, readFile } from 'node:fs/promises';
import { resolve, dirname } from 'node:path';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
const require = createRequire(import.meta.url);
const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const target = resolve(root, 'apps/web/public/voice-assets');
async function packageRoot(name) {
  let directory = dirname(require.resolve(name));
  while (dirname(directory) !== directory) {
    try { if (JSON.parse(await readFile(resolve(directory, 'package.json'), 'utf8')).name === name) return directory; } catch { /* Entry points may be nested below the package root. */ }
    directory = dirname(directory);
  }
  throw new Error('Installed speech package was not found: ' + name);
}
await mkdir(target, { recursive: true });
await copyFile(resolve(await packageRoot('phonemizer'), 'dist/phonemizer.js'), resolve(target, 'phonemizer.js'));
await mkdir(resolve(target, 'licenses'), { recursive: true });
for (const library of ['phonemizer', 'kokoro-js', '@huggingface/transformers']) {
  const source = await packageRoot(library);
  await copyFile(resolve(source, 'LICENSE'), resolve(target, 'licenses', library.replace(/[\/@]/g, '-') + '.txt'));
}
await copyFile(resolve(root, 'docs/third-party/vad-LICENSE.txt'), resolve(target, 'licenses/vad.txt'));
const hindi = await packageRoot('@echogarden/espeak-ng-emscripten');
await mkdir(resolve(target, 'espeak-ng'), { recursive: true });
for (const file of ['espeak-ng.js', 'espeak-ng.data']) await copyFile(resolve(hindi, file), resolve(target, 'espeak-ng', file));
await copyFile(resolve(hindi, 'COPYING'), resolve(target, 'licenses/espeak-ng.txt'));
const vadRoot = await packageRoot('@ricky0123/vad-web');
for (const file of ['silero_vad_v5.onnx', 'vad.worklet.bundle.min.js']) {
  await copyFile(resolve(vadRoot, 'dist', file), resolve(target, file));
}
for (const [subdir, source] of [
  ['vad', dirname(createRequire(require.resolve('@ricky0123/vad-web')).resolve('onnxruntime-web/wasm'))],
  ['transformers', dirname(createRequire(require.resolve('@huggingface/transformers')).resolve('onnxruntime-web'))],
]) {
  const dest = resolve(target, subdir);
  await mkdir(dest, { recursive: true });
  for (const file of await readdir(source)) {
    if (/^ort-wasm.*\.(wasm|mjs)$/.test(file)) await copyFile(resolve(source, file), resolve(dest, file));
  }
}
// One canonical protocol; the embedded board uses exactly the core validator's helpers.
for (const name of ['teaching-turns.js', 'teaching-cues.js', 'speech-text.js']) {
  await copyFile(resolve(root, 'packages/core/src/whiteboard/runtime', name), resolve(root, 'apps/web/public/whiteboard-v17', name));
}
console.info('Local speech and board assets prepared. Model weights are cached by the browser on first use.');
