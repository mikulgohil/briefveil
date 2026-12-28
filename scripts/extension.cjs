'use strict';
const fs = require('node:fs');
const path = require('node:path');
const root = path.join(__dirname, '..');
const folder = path.join(root, '.build', 'extension');
const sources = ['extension/manifest.json', 'extension/guard.js', 'src/mask.js', 'team/language.js'];
fs.mkdirSync(folder, { recursive: true });
const targets = sources.map(file => path.basename(file));
if (fs.readdirSync(folder).some(file => !targets.includes(file))) {
  throw Error('Unexpected extension files. Inspect .build/extension before continuing.');
}
for (const src of sources) {
  fs.copyFileSync(path.join(root, src), path.join(folder, path.basename(src)));
}
console.log('Prepared .build/extension for an approved pilot. Nothing was installed.');
