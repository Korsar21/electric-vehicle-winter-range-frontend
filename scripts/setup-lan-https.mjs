import forge from 'node-forge';
import { randomBytes, X509Certificate } from 'node:crypto';
import { mkdir, readFile, writeFile, access } from 'node:fs/promises';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { chooseLanIp, hostname } from './network.mjs';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const dir = resolve(root, '.local/https-lr7');
const flag = process.argv.indexOf('--ip');
const ip = chooseLanIp(flag >= 0 ? process.argv[flag + 1] : undefined);
await mkdir(dir, { recursive: true });
const serial = () => '01' + randomBytes(15).toString('hex');
let ca, caKey;
try {
    ca = forge.pki.certificateFromPem(await readFile(resolve(dir, 'ca.crt'), 'utf8'));
    caKey = forge.pki.privateKeyFromPem(await readFile(resolve(dir, 'ca.key'), 'utf8'));
    if (ca.validity.notAfter < new Date()) throw new Error('Учебный CA истёк; его замену нужно согласовать отдельно');
} catch (error) {
    if (error.code !== 'ENOENT') throw error;
    const present = await Promise.all(['ca.crt', 'ca.key'].map(file => access(resolve(dir, file)).then(() => true, () => false)));
    if (present.some(Boolean)) throw new Error('Неполная пара ca.crt/ca.key. Существующий CA не заменён; восстановите недостающий файл из собственной копии.');
    const keys = forge.pki.rsa.generateKeyPair(2048);
    caKey = keys.privateKey;
    ca = forge.pki.createCertificate(); ca.publicKey = keys.publicKey; ca.serialNumber = serial();
    ca.validity.notBefore = new Date(Date.now() - 300000); ca.validity.notAfter = new Date(Date.now() + 2 * 365 * 86400000);
    const name = [{ name: 'commonName', value: 'RIP LR7 Local Teaching CA' }];
    ca.setSubject(name); ca.setIssuer(name);
    ca.setExtensions([{ name: 'basicConstraints', cA: true }, { name: 'keyUsage', keyCertSign: true, cRLSign: true }, { name: 'subjectKeyIdentifier' }]);
    ca.sign(caKey, forge.md.sha256.create());
    await writeFile(resolve(dir, 'ca.key'), forge.pki.privateKeyToPem(caKey), { mode: 0o600 });
    await writeFile(resolve(dir, 'ca.crt'), forge.pki.certificateToPem(ca));
}
const keys = forge.pki.rsa.generateKeyPair(2048);
const leaf = forge.pki.createCertificate(); leaf.publicKey = keys.publicKey; leaf.serialNumber = serial();
leaf.validity.notBefore = new Date(Date.now() - 300000); leaf.validity.notAfter = new Date(Date.now() + 90 * 86400000);
leaf.setSubject([{ name: 'commonName', value: hostname() }]); leaf.setIssuer(ca.subject.attributes);
leaf.setExtensions([
    { name: 'basicConstraints', cA: false }, { name: 'keyUsage', digitalSignature: true, keyEncipherment: true },
    { name: 'extKeyUsage', serverAuth: true },
    { name: 'subjectAltName', altNames: [{ type: 7, ip }, { type: 7, ip: '127.0.0.1' }, { type: 2, value: 'localhost' }, { type: 2, value: hostname() }] },
]);
leaf.sign(caKey, forge.md.sha256.create());
const pem = forge.pki.certificateToPem(leaf);
await writeFile(resolve(dir, 'server.key'), forge.pki.privateKeyToPem(keys.privateKey), { mode: 0o600 });
await writeFile(resolve(dir, 'server.crt'), pem);
const cert = new X509Certificate(pem);
const info = { hostname: hostname(), ip, httpsUrl: `https://${ip}:3443`, certificateUrl: `http://${ip}:8082/lr7-ca.crt`, subject: cert.subject, SAN: cert.subjectAltName, validTo: cert.validTo, fingerprint256: cert.fingerprint256, caFingerprint256: new X509Certificate(forge.pki.certificateToPem(ca)).fingerprint256 };
await writeFile(resolve(dir, 'network.json'), JSON.stringify(info, null, 2));
console.log(JSON.stringify(info, null, 2));
console.log('Созданы учебные сертификаты. Доверие в Windows/iPhone автоматически не изменялось. Передавать на телефон только ca.crt, не приватные ключи.');
