// Builds site/: a copy of Bloxro made of plain files, for GitHub Pages.
// GitHub Pages can't run the server, so that copy is play-alone. Run: npm run site
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
const ROOT = path.join(path.dirname(fileURLToPath(import.meta.url)), '..'), OUT = path.join(ROOT, 'site'), NM = path.join(ROOT, 'node_modules');
const VENDOR = {
  'three/build/three.module.js': 'three/build/three.module.js', 'three/build/three.core.js': 'three/build/three.core.js', 'three/LICENSE': 'three/LICENSE',
  'three/examples/jsm/controls/OrbitControls.js': 'three/examples/jsm/controls/OrbitControls.js', 'three/examples/jsm/controls/TransformControls.js': 'three/examples/jsm/controls/TransformControls.js',
  'blockly/blockly_compressed.js': 'blockly/blockly_compressed.js', 'blockly/msg/en.js': 'blockly/msg/en.js', 'blockly/media': 'blockly/media', 'blockly/LICENSE': 'blockly/LICENSE',
  'field-colour/index.js': '@blockly/field-colour/dist/index.js',
  'fonts/lilita-one/files/lilita-one-latin-400-normal.woff2': '@fontsource/lilita-one/files/lilita-one-latin-400-normal.woff2', 'fonts/lilita-one/LICENSE': '@fontsource/lilita-one/LICENSE',
  'fonts/nunito/files/nunito-latin-600-normal.woff2': '@fontsource/nunito/files/nunito-latin-600-normal.woff2', 'fonts/nunito/files/nunito-latin-900-normal.woff2': '@fontsource/nunito/files/nunito-latin-900-normal.woff2', 'fonts/nunito/LICENSE': '@fontsource/nunito/LICENSE',
};
const walk = (dir, base = dir) => fs.readdirSync(dir, { withFileTypes: true }).flatMap(e => (e.isDirectory() ? walk(path.join(dir, e.name), base) : [path.relative(base, path.join(dir, e.name))]));
function files() {
  const out = new Map(), add = (to, from) => { if (fs.statSync(from).isDirectory()) for (const f of walk(from)) out.set(path.join(to, f), fs.readFileSync(path.join(from, f))); else out.set(path.normalize(to), fs.readFileSync(from)); };
  const { version } = JSON.parse(fs.readFileSync(path.join(ROOT, 'package.json'), 'utf8'));
  add('', path.join(ROOT, 'public')); add('shared', path.join(ROOT, 'shared'));
  for (const [to, from] of Object.entries(VENDOR)) add('vendor/' + to, path.join(NM, from));
  for (const [f, data] of out) if (f.endsWith('.html')) out.set(f, Buffer.from(data.toString().replace('<head>', `<head><script>window.BLOXRO_STATIC='${version}'</script>`)));
  return out;
}
export function stale() {
  const want = files(), bad = [...want].filter(([f, d]) => { try { return !fs.readFileSync(path.join(OUT, f)).equals(d); } catch { return true; } }).map(([f]) => f);
  return bad.concat(fs.existsSync(OUT) ? walk(OUT).filter(f => !want.has(f)) : []);
}
if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  fs.rmSync(OUT, { recursive: true, force: true });
  for (const [f, d] of files()) { fs.mkdirSync(path.dirname(path.join(OUT, f)), { recursive: true }); fs.writeFileSync(path.join(OUT, f), d); }
  console.log('Built site/');
}
