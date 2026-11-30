import http from 'node:http';
import https from 'node:https';
import { createReadStream } from 'node:fs';
import { readFile, stat } from 'node:fs/promises';
import { dirname, extname, isAbsolute, relative, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const project = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const mime = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8', '.json': 'application/json', '.webmanifest': 'application/manifest+json', '.svg': 'image/svg+xml', '.png': 'image/png', '.jpg': 'image/jpeg', '.mp4': 'video/mp4', '.ico': 'image/x-icon', '.txt': 'text/plain; charset=utf-8' };

export function rangeFor(header, size) {
    if (!header) return null;
    const match = /^bytes=(\d*)-(\d*)$/.exec(header);
    if (!match || (!match[1] && !match[2])) return false;
    const start = match[1] ? Number(match[1]) : Math.max(0, size - Number(match[2]));
    const end = match[1] && match[2] ? Math.min(Number(match[2]), size - 1) : size - 1;
    return Number.isSafeInteger(start) && Number.isSafeInteger(end) && start >= 0 && start <= end && start < size ? { start, end } : false;
}

export function upstreamFor(pathname, targets = {}) {
    if (pathname.startsWith('/api/')) return { origin: targets.api || 'http://[::1]:8080', path: pathname };
    if (pathname === '/s3' || pathname.startsWith('/s3/')) return { origin: targets.media || 'http://127.0.0.1:9000', path: pathname.slice(3) || '/' };
    if (pathname.startsWith('/api-static/')) return { origin: targets.api || 'http://[::1]:8080', path: '/static/' + pathname.slice('/api-static/'.length) };
    return null;
}

export function createProxy({ key, cert, directory = resolve(project, 'dist'), targets = {}, hostname = '0.0.0.0', port = 3443 } = {}) {
    const server = https.createServer({ key, cert }, async (request, response) => {
        const url = new URL(request.url, 'https://localhost');
        const target = upstreamFor(url.pathname, targets);
        if (target) {
            const upstream = new URL(target.path + url.search, target.origin);
            const proxy = http.request(upstream, { method: request.method, headers: { ...request.headers, host: upstream.host, 'x-forwarded-proto': 'https', 'x-forwarded-for': request.socket.remoteAddress }, timeout: 10000 }, result => {
                response.writeHead(result.statusCode || 502, { ...result.headers, 'cache-control': 'no-store' });
                result.pipe(response);
            });
            proxy.on('timeout', () => proxy.destroy(new Error('Upstream timeout')));
            proxy.on('error', () => {
                if (!response.headersSent) { response.writeHead(503, { 'content-type': 'application/json', 'cache-control': 'no-store' }); response.end(JSON.stringify({ message: 'API upstream unavailable' })); }
                else response.destroy();
            });
            request.on('aborted', () => proxy.destroy());
            request.pipe(proxy);
            return;
        }
        if (!['GET', 'HEAD'].includes(request.method)) { response.writeHead(405); response.end(); return; }
        try {
            let pathname;
            try { pathname = decodeURIComponent(url.pathname); } catch { response.writeHead(400); response.end(); return; }
            let file = resolve(directory, '.' + pathname);
            const within = relative(directory, file);
            if (within.startsWith('..') || isAbsolute(within)) { response.writeHead(403); response.end(); return; }
            let info;
            try { info = await stat(file); if (info.isDirectory()) { file = resolve(file, 'index.html'); info = await stat(file); } }
            catch {
                if (extname(pathname) || !request.headers.accept?.includes('text/html')) { response.writeHead(404); response.end(); return; }
                file = resolve(directory, 'index.html'); info = await stat(file);
            }
            if (!info.isFile()) { response.writeHead(404); response.end(); return; }
            const range = rangeFor(request.headers.range, info.size);
            if (range === false) { response.writeHead(416, { 'content-range': `bytes */${info.size}` }); response.end(); return; }
            const headers = { 'content-type': mime[extname(file)] || 'application/octet-stream', 'accept-ranges': 'bytes', 'cache-control': /(?:index\.html|sw\.js|manifest\.webmanifest|pwa-build\.json)$/.test(file) ? 'no-cache' : 'public, max-age=86400', 'x-content-type-options': 'nosniff' };
            if (range) { headers['content-range'] = `bytes ${range.start}-${range.end}/${info.size}`; headers['content-length'] = String(range.end - range.start + 1); }
            else headers['content-length'] = String(info.size);
            response.writeHead(range ? 206 : 200, headers);
            if (request.method === 'HEAD') { response.end(); return; }
            createReadStream(file, range || undefined).on('error', () => response.destroy()).pipe(response);
        } catch { if (!response.headersSent) response.writeHead(500); response.end('Static bundle unavailable. Run npm run build.'); }
    });
    return { server, listen: () => new Promise((resolveListen, reject) => { server.once('error', reject); server.listen(port, hostname, () => resolveListen(server.address())); }) };
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
    const certificateDirectory = resolve(project, '.local/https-lr7');
    const key = await readFile(resolve(certificateDirectory, 'server.key'));
    const cert = await readFile(resolve(certificateDirectory, 'server.crt'));
    await stat(resolve(project, 'dist/index.html'));
    const info = JSON.parse(await readFile(resolve(certificateDirectory, 'network.json'), 'utf8'));
    const proxy = createProxy({ key, cert });
    await proxy.listen();
    console.log(`LR7 HTTPS: ${info.httpsUrl}\nAPI → http://[::1]:8080/api/\nS3 → http://127.0.0.1:9000/\nStatic → ${resolve(project, 'dist')}`);
}
