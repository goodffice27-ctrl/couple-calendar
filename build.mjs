import { build } from 'esbuild';
import { readFileSync, writeFileSync, mkdirSync, copyFileSync } from 'node:fs';

const pkg = JSON.parse(readFileSync('package.json', 'utf8'));
// 버전: package.json의 앞 두 자리 + 배포 회차(GitHub Actions 실행 번호). 예) 1.0.12
const version = `${pkg.version.split('.').slice(0, 2).join('.')}.${process.env.GITHUB_RUN_NUMBER || '0'}`;
const k = new Date(Date.now() + 9 * 3600000).toISOString(); // 한국 시간
const built = `${k.slice(0, 10).replace(/-/g, '.')} ${k.slice(11, 16)}`;
const common = { bundle: true, minify: true, target: 'es2020', format: 'iife', legalComments: 'none' };
await build({ ...common, entryPoints: ['src/app.js'], outfile: 'public/app.js', define: { __APP_VERSION__: JSON.stringify(version), __APP_BUILT__: JSON.stringify(built) } });
writeFileSync('public/version.json', JSON.stringify({ version, built }));
await build({ ...common, entryPoints: ['src/sw.js'], outfile: 'public/sw.js' });
// 배포마다 캐시 이름을 바꿔 새 버전이 확실히 반영되도록 함
const sw = readFileSync('public/sw.js', 'utf8').replace('__BUILD__', Date.now().toString(36));
writeFileSync('public/sw.js', sw);
mkdirSync('public/vendor', { recursive: true });
copyFileSync('node_modules/leaflet/dist/leaflet.css', 'public/vendor/leaflet.css');
console.log(`build ok · v${version} · ${built}`);
