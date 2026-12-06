import { build } from 'esbuild';
import { readFileSync, writeFileSync } from 'node:fs';

const common = { bundle: true, minify: true, target: 'es2020', format: 'iife', legalComments: 'none' };
await build({ ...common, entryPoints: ['src/app.js'], outfile: 'public/app.js' });
await build({ ...common, entryPoints: ['src/sw.js'], outfile: 'public/sw.js' });
// 배포마다 캐시 이름을 바꿔 새 버전이 확실히 반영되도록 함
const sw = readFileSync('public/sw.js', 'utf8').replace('__BUILD__', Date.now().toString(36));
writeFileSync('public/sw.js', sw);
console.log('build ok');
