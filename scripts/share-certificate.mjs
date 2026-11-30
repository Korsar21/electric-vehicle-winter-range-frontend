import { createServer } from 'node:http';
import { X509Certificate } from 'node:crypto';
import { readFile } from 'node:fs/promises';

const ca = await readFile(new URL('../.local/https-lr7/ca.crt', import.meta.url));
const certificate = new X509Certificate(ca);
const info = JSON.parse(await readFile(new URL('../.local/https-lr7/network.json', import.meta.url), 'utf8'));
const page = Buffer.from(`<!doctype html><html lang="ru"><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>Сертификат ЛР7</title><body style="font:18px system-ui;max-width:460px;margin:32px auto;padding:16px"><h1>Соединение с ноутбуком работает</h1><p>Сертификат для локальной демонстрации ЛР7.</p><p><a href="/lr7-ca.cer">Скачать учебный сертификат</a></p><p>После установки профиля включите доверие учебному CA в настройках iPhone.</p></body></html>`);
const server = createServer((request, response) => {
    const path = new URL(request.url, 'http://localhost').pathname;
    console.log(`${new Date().toISOString()} REQUEST ${request.socket.remoteAddress} ${request.method} ${path}`);
    if (!['GET', 'HEAD'].includes(request.method)) { response.writeHead(405); response.end(); return; }
    let content, type, filename;
    if (path === '/') { content = page; type = 'text/html; charset=utf-8'; }
    else if (path === '/lr7-ca.crt') { content = ca; type = 'application/x-x509-ca-cert'; filename = 'lr7-ca.crt'; }
    else if (path === '/lr7-ca.cer') { content = certificate.raw; type = 'application/x-x509-ca-cert'; filename = 'lr7-ca.cer'; }
    else { response.writeHead(404); response.end(); return; }
    const headers = { 'content-type': type, 'cache-control': 'no-store', 'content-length': content.length };
    if (filename) headers['content-disposition'] = `attachment; filename="${filename}"`;
    response.writeHead(200, headers);
    response.end(request.method === 'HEAD' ? undefined : content);
});
server.on('connection', socket => console.log(`${new Date().toISOString()} CONNECT ${socket.remoteAddress}`));
server.on('clientError', (error, socket) => { console.error(`${new Date().toISOString()} CLIENT_ERROR ${socket.remoteAddress} ${error.code}`); socket.destroy(); });
server.listen(8082, '0.0.0.0', () => console.log(`Проверка соединения: http://${info.ip}:8082/\nПубличный CA: ${info.certificateUrl}\nSHA-256: ${certificate.fingerprint256}\nРаздаются только страница проверки и публичный CA. После установки остановите сервер Ctrl+C.`));
