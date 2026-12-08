// Copies the MediaPipe vision WASM runtime into public/ so the app can run
// hand landmark detection fully offline, without loading code from a CDN.
import { copyFileSync, mkdirSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const src = join(root, 'node_modules', '@mediapipe', 'tasks-vision', 'wasm');
const dest = join(root, 'public', 'mediapipe');

mkdirSync(dest, { recursive: true });
for (const file of ['vision_wasm_internal.js', 'vision_wasm_internal.wasm']) {
  copyFileSync(join(src, file), join(dest, file));
}
console.log('MediaPipe WASM copied to public/mediapipe');
