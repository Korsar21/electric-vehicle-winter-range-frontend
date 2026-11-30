import { createHash } from 'node:crypto';
import { readFile, readdir, writeFile } from 'node:fs/promises';
import { resolve, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const pages = process.argv.includes('--pages');
const output = resolve(root, pages ? 'dist-pages' : 'dist');
const base = pages ? '/electric-vehicle-winter-range-frontend/' : '/';
const manifest = {
    id: base, name: 'Электрические нагрузки автомобиля', short_name: 'Электронагрузки',
    description: 'Электрические нагрузки электромобиля зимой: лента и фильтрация',
    lang: 'ru', start_url: base + (pages ? '#/tile' : 'tile'), scope: base,
    display: 'standalone', orientation: 'portrait-primary',
    background_color: '#f5f7fa', theme_color: '#1e1f54',
    icons: [
        { src: base + 'icons/icon-192.png', sizes: '192x192', type: 'image/png', purpose: 'any' },
        { src: base + 'icons/icon-512.png', sizes: '512x512', type: 'image/png', purpose: 'any' },
        { src: base + 'icons/maskable-512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
    ],
};
await writeFile(resolve(output, 'manifest.webmanifest'), JSON.stringify(manifest, null, 2));
await writeFile(resolve(output, '.nojekyll'), '');
await writeFile(resolve(output, 'pwa-build.json'), JSON.stringify({ dataMode: pages ? 'mock' : 'api', base, router: pages ? 'hash' : 'browser' }, null, 2));
async function walk(dir, prefix = '') {
    const paths = [];
    for (const entry of await readdir(dir, { withFileTypes: true })) {
        const path = prefix + entry.name;
        if (entry.isDirectory()) paths.push(...await walk(resolve(dir, entry.name), path + '/'));
        else if (entry.name !== 'sw.js') paths.push(path);
    }
    return paths.sort();
}
const files = await walk(output);
const hash = createHash('sha256');
for (const file of files) { hash.update(file); hash.update(await readFile(resolve(output, file))); }
const template = await readFile(resolve(root, 'scripts/sw-template.js'), 'utf8');
hash.update(template);
const version = hash.digest('hex').slice(0, 16);
const worker = template.replace('__CACHE_NAME__', JSON.stringify(`ev-winter-${pages ? 'pages' : 'api'}-${version}`))
    .replace('__CACHE_PREFIX__', JSON.stringify(`ev-winter-${pages ? 'pages' : 'api'}-`))
    .replace('__BASE__', JSON.stringify(base))
    .replace('__PRECACHE__', JSON.stringify(files.map(file => base + file)));
await writeFile(resolve(output, 'sw.js'), worker);
console.log(`PWA ${pages ? 'Pages/mock' : 'LAN/API'}: ${files.length} assets precached, version ${version}, scope ${base}`);
