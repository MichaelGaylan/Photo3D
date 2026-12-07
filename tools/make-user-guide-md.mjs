// USER-GUIDE.md from the in-app Help text (js/help-text.js, P3D-019).
//   node tools/make-user-guide-md.mjs
import { writeFileSync } from 'node:fs';
import { resolve, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { guideMarkdown } from '../js/help-text.js';
import { VERSION } from '../js/config.js';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
writeFileSync(resolve(root, 'USER-GUIDE.md'), '<!-- Made by tools/make-user-guide-md.mjs from js/help-text.js. Edit that file, not this one. -->\n' + guideMarkdown(VERSION));
console.log('USER-GUIDE.md written for ' + VERSION);
