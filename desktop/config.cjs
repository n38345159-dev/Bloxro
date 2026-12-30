// Shared installer settings; player.config.cjs and studio.config.cjs use this.
const fs = require('fs'), path = require('path');
const root = path.join(__dirname, '..'), out = path.join(__dirname, 'vendor');
// The exact library files the pages load. Copied so the builder can't trim them away.
const NEED = ['three/build/three.module.js', 'three/build/three.core.js', 'three/examples/jsm/controls/OrbitControls.js', 'three/examples/jsm/controls/TransformControls.js',
  'blockly/blockly_compressed.js', 'blockly/msg/en.js', 'blockly/media', '@blockly/field-colour/dist/index.js',
  '@fontsource/lilita-one/files/lilita-one-latin-400-normal.woff2', '@fontsource/nunito/files/nunito-latin-600-normal.woff2', '@fontsource/nunito/files/nunito-latin-900-normal.woff2',
  'three/LICENSE', 'blockly/LICENSE', '@fontsource/lilita-one/LICENSE', '@fontsource/nunito/LICENSE'];
for (const f of NEED) {
  const to = path.join(out, f);
  if (!fs.existsSync(to) || !fs.statSync(to).isDirectory() && fs.statSync(to).size !== fs.statSync(path.join(root, 'node_modules', f)).size) fs.cpSync(path.join(root, 'node_modules', f), to, { recursive: true });
}
module.exports = (kind, name) => ({
  appId: `io.bloxro.${kind}`, productName: name, copyright: 'Bloxro',
  extraMetadata: { bloxroApp: kind, name: `bloxro-${kind}`, productName: name },
  directories: { output: `dist/${kind}` },
  files: ['desktop/*.js', 'desktop/preload.cjs', 'desktop/vendor', 'server', 'shared', 'public', 'package.json',
    '!node_modules/{three,blockly,@blockly,@fontsource}{,/**}'],
  electronLanguages: ['en-US'],
  icon: `public/img/${kind === 'studio' ? 'studio' : 'icon'}-512.png`,
  // where installed apps look for updates; writes player.yml / studio.yml next to the .exe
  publish: [{ provider: 'generic', url: 'https://github.com/n38345159-dev/Bloxro/releases/latest/download/', channel: kind }],
  win: { target: [{ target: 'nsis', arch: ['x64'] }] },
  nsis: { oneClick: true, perMachine: false, createDesktopShortcut: 'always', shortcutName: name, artifactName: `Bloxro-${kind === 'studio' ? 'Studio' : 'Player'}-Setup.exe`, runAfterFinish: true, differentialPackage: false },
});
