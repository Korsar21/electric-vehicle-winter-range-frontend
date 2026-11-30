import { networkInterfaces, hostname } from 'node:os';
export function lanAddresses() {
    return Object.entries(networkInterfaces()).flatMap(([name, addresses]) =>
        (addresses || []).filter(address => address.family === 'IPv4' && !address.internal && !/vpn|tun\d|wsl|vethernet|virtual|radmin|zerotier/i.test(name) && address.mac !== '00:00:00:00:00:00' && !address.mac.startsWith('0a:00:27:')).map(address => ({ name, ip: address.address })));
}
export function chooseLanIp(explicit) {
    const choices = lanAddresses();
    if (explicit) {
        if (!choices.some(item => item.ip === explicit)) throw new Error('Указанный IP отсутствует на физических сетевых интерфейсах ноутбука');
        return explicit;
    }
    const wifi = choices.filter(item => /wi-?fi|wlan|беспровод/i.test(item.name));
    if (wifi.length === 1) return wifi[0].ip;
    if (choices.length === 1) return choices[0].ip;
    throw new Error('Выберите адрес: npm run setup:lan -- --ip <IPv4>. Найдены: ' + JSON.stringify(choices));
}
export { hostname };
