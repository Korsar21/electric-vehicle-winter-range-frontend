import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile, readdir, mkdtemp, writeFile, rm } from 'node:fs/promises';
import { existsSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { resolve, dirname, relative, isAbsolute } from 'node:path';
import { fileURLToPath } from 'node:url';
import vm from 'node:vm';
import http from 'node:http';
import https from 'node:https';
import forge from 'node-forge';
import { rangeFor, upstreamFor, createProxy } from '../https-proxy.mjs';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '../..');
test('byte ranges support complete, open and suffix requests', () => {
    assert.deepEqual(rangeFor('bytes=0-9', 100), { start: 0, end: 9 });
    assert.deepEqual(rangeFor('bytes=90-', 100), { start: 90, end: 99 });
    assert.deepEqual(rangeFor('bytes=-10', 100), { start: 90, end: 99 });
    assert.deepEqual(rangeFor('bytes=0-999', 100), { start: 0, end: 99 });
});
test('invalid byte ranges are rejected', () => {
    for (const range of ['bytes=100-101', 'bytes=9-1', 'bytes=-', 'bytes=0-1,4-5', 'not-a-range']) assert.equal(rangeFor(range, 100), false);
    assert.equal(rangeFor(undefined, 100), null);
});
test('proxy keeps API on IPv6 and maps both media routes', () => {
    assert.deepEqual(upstreamFor('/api/electric-car-loads'), { origin: 'http://[::1]:8080', path: '/api/electric-car-loads' });
    assert.deepEqual(upstreamFor('/s3/ev-winter-assets/a.mp4'), { origin: 'http://127.0.0.1:9000', path: '/ev-winter-assets/a.mp4' });
    assert.deepEqual(upstreamFor('/api-static/videos/default.mp4'), { origin: 'http://[::1]:8080', path: '/static/videos/default.mp4' });
    assert.equal(upstreamFor('/tile'), null);
});

for (const [directory, mode, base] of [['dist', 'api', '/'], ['dist-pages', 'mock', '/electric-vehicle-winter-range-frontend/']]) {
    test(`${directory}: manifest, local media and icon sizes are valid`, async () => {
        const output = resolve(root, directory);
        assert.ok(existsSync(resolve(output, 'index.html')), `Build ${directory} first`);
        const manifest = JSON.parse(await readFile(resolve(output, 'manifest.webmanifest'), 'utf8'));
        const metadata = JSON.parse(await readFile(resolve(output, 'pwa-build.json'), 'utf8'));
        assert.equal(metadata.dataMode, mode); assert.equal(metadata.base, base);
        assert.equal(manifest.display, 'standalone'); assert.equal(manifest.scope, base);
        assert.equal(manifest.start_url, base + (mode === 'mock' ? '#/tile' : 'tile'));
        for (const icon of manifest.icons) {
            const bytes = await readFile(resolve(output, icon.src.slice(base.length)));
            const size = Number(icon.sizes.split('x')[0]);
            assert.equal(bytes.readUInt32BE(16), size); assert.equal(bytes.readUInt32BE(20), size);
        }
        assert.ok((await readFile(resolve(output, 'default.mp4'))).length > 1000);
        assert.ok((await readFile(resolve(output, 'default.jpg'))).length > 1000);
        const html = await readFile(resolve(output, 'index.html'), 'utf8');
        assert.ok(html.includes(`${base}manifest.webmanifest`));
        assert.ok(html.includes(`${base}icons/apple-touch-icon.png`));
    });
    test(`${directory}: worker supports offline shell, cached video ranges and excludes API`, async () => {
        const output = resolve(root, directory);
        const source = await readFile(resolve(output, 'sw.js'), 'utf8');
        const hooks = {};
        const items = new Map();
        const cache = {
            addAll: async urls => { for (const url of urls) items.set(url, new Response(await readFile(resolve(output, url.slice(base.length))), { headers: { 'content-type': url.endsWith('.mp4') ? 'video/mp4' : 'text/plain' } })); },
            match: async path => items.get(path)?.clone(),
        };
        vm.runInNewContext(source, {
            self: { addEventListener: (name, callback) => { hooks[name] = callback; }, skipWaiting: async () => {}, clients: { claim: async () => {} }, location: { origin: 'https://test.local' } },
            caches: { open: async () => cache, keys: async () => [], delete: async () => true },
            fetch: async () => { throw new Error('Offline test'); }, URL, Response, Headers,
        });
        let installed; hooks.install({ waitUntil: promise => { installed = promise; } }); await installed;
        assert.ok(items.has(base + 'index.html')); assert.ok(items.has(base + 'default.mp4'));
        let navigation;
        hooks.fetch({ request: { url: 'https://test.local' + base + 'loads/1', method: 'GET', mode: 'navigate', headers: new Headers() }, respondWith: promise => { navigation = promise; } });
        assert.equal((await navigation).status, 200);
        let partial;
        hooks.fetch({ request: { url: 'https://test.local' + base + 'default.mp4', method: 'GET', mode: 'cors', headers: new Headers({ Range: 'bytes=0-99' }) }, respondWith: promise => { partial = promise; } });
        const response = await partial; assert.equal(response.status, 206); assert.equal((await response.arrayBuffer()).byteLength, 100);
        for (const path of ['/api/electric-car-loads', '/s3/private/video.mp4', '/api-static/a.jpg']) {
            let intercepted = false;
            hooks.fetch({ request: { url: 'https://test.local' + path, method: 'GET', headers: new Headers({ Authorization: 'Bearer test' }) }, respondWith: () => { intercepted = true; } });
            assert.equal(intercepted, false);
        }
    });
}

test('HTTPS proxy validates TLS, serves SPA/ranges, preserves JSON/multipart/JWT and reports upstream failures', async t => {
    const directory = await mkdtemp(resolve(tmpdir(), 'rip-lr7-test-'));
    await writeFile(resolve(directory, 'index.html'), '<h1>Test shell</h1>');
    await writeFile(resolve(directory, 'video.mp4'), Buffer.from('0123456789'));
    const keys = forge.pki.rsa.generateKeyPair(2048), certificate = forge.pki.createCertificate();
    certificate.publicKey = keys.publicKey; certificate.serialNumber = '01';
    certificate.validity.notBefore = new Date(Date.now() - 60000); certificate.validity.notAfter = new Date(Date.now() + 3600000);
    const name = [{ name: 'commonName', value: 'localhost' }]; certificate.setSubject(name); certificate.setIssuer(name);
    certificate.setExtensions([{ name: 'basicConstraints', cA: true }, { name: 'subjectAltName', altNames: [{ type: 7, ip: '127.0.0.1' }] }]);
    certificate.sign(keys.privateKey, forge.md.sha256.create());
    const cert = forge.pki.certificateToPem(certificate), key = forge.pki.privateKeyToPem(keys.privateKey);
    const upstream = http.createServer((request, response) => {
        const chunks = []; request.on('data', chunk => chunks.push(chunk));
        request.on('end', () => { response.setHeader('content-type', 'application/json'); response.end(JSON.stringify({ url: request.url, method: request.method, authorization: request.headers.authorization, contentType: request.headers['content-type'], body: Buffer.concat(chunks).toString() })); });
    });
    await new Promise(resolveListen => upstream.listen(0, '127.0.0.1', resolveListen));
    const origin = `http://127.0.0.1:${upstream.address().port}`;
    const proxy = createProxy({ key, cert, directory, hostname: '127.0.0.1', port: 0, targets: { api: origin, media: origin } });
    const address = await proxy.listen();
    t.after(async () => {
        await Promise.all([new Promise(done => proxy.server.close(done)), new Promise(done => upstream.close(done))]);
        const within = relative(resolve(tmpdir()), directory);
        assert.ok(within && !within.startsWith('..') && !isAbsolute(within));
        await rm(directory, { recursive: true, force: true });
    });
    const send = (path, method = 'GET', headers = {}, body) => new Promise((resolveResponse, reject) => {
        const request = https.request({ hostname: '127.0.0.1', port: address.port, path, method, headers, ca: cert, rejectUnauthorized: true }, response => { const chunks = []; response.on('data', chunk => chunks.push(chunk)); response.on('end', () => resolveResponse({ status: response.statusCode, headers: response.headers, body: Buffer.concat(chunks).toString() })); });
        request.on('error', reject); request.end(body);
    });
    assert.equal((await send('/loads/1', 'GET', { Accept: 'text/html' })).body, '<h1>Test shell</h1>');
    assert.equal((await send('/missing.js')).status, 404);
    assert.equal((await send('/video.mp4', 'GET', { Range: 'bytes=2-5' })).body, '2345');
    assert.equal((await send('/video.mp4', 'GET', { Range: 'bytes=99-' })).status, 416);
    const json = JSON.parse((await send('/api/electric-car-loads/9?test=1', 'PUT', { Authorization: 'Bearer test', 'Content-Type': 'application/json' }, '{"power_draw_w":90}')).body);
    assert.equal(json.authorization, 'Bearer test'); assert.equal(json.method, 'PUT'); assert.equal(json.body, '{"power_draw_w":90}'); assert.ok(json.url.includes('?test=1'));
    const multipart = '--demo\r\nContent-Disposition: form-data; name="name"\r\n\r\nTest\r\n--demo--';
    const posted = JSON.parse((await send('/api/electric-car-loads', 'POST', { 'Content-Type': 'multipart/form-data; boundary=demo' }, multipart)).body);
    assert.equal(posted.body, multipart); assert.equal(posted.contentType, 'multipart/form-data; boundary=demo');
    assert.equal(JSON.parse((await send('/s3/bucket/video.mp4')).body).url, '/bucket/video.mp4');
    await new Promise(done => upstream.close(done));
    assert.equal((await send('/api/electric-car-loads')).status, 503);
});
