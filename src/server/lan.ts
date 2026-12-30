import { networkInterfaces } from 'node:os';

const VIRTUAL = /vethernet|wsl|hyper-v|virtualbox|vbox|vmware|vmnet|docker|br-|veth|tailscale|zerotier|vpn|tun|tap|loopback|bluetooth/i;
const WIFI = /wi-?fi|wlan|wireless|^en\d|^wl/i;

export interface Address { ip: string; label: string }

/**
 * Laptops often have virtual network adapters that phones can't reach.
 * Put the likeliest real address first. The TV can switch to another one.
 */
export function rankAddresses(all: { name: string; ip: string }[]): Address[] {
  const score = ({ name, ip }: { name: string; ip: string }) =>
    (VIRTUAL.test(name) ? -100 : 0) + (WIFI.test(name) ? 10 : 0) +
    (ip.startsWith('192.168.') ? 5 : ip.startsWith('10.') ? 4 : /^172\.(1[6-9]|2\d|3[01])\./.test(ip) ? 3 : 0) +
    (ip.startsWith('169.254.') ? -200 : 0);
  return [...all].sort((a, b) => score(b) - score(a)).map(({ name, ip }) => ({ ip, label: name }));
}

export function lanAddresses(): Address[] {
  const all = Object.entries(networkInterfaces()).flatMap(([name, list]) =>
    (list ?? []).filter((i) => i.family === 'IPv4' && !i.internal).map((i) => ({ name, ip: i.address })));
  return rankAddresses(all);
}
