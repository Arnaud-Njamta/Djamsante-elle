import { BlockList, isIP } from 'node:net';
import type { NetworkInterfaceInfo } from 'node:os';

const PRIVEES = new BlockList();
for (const [a, n] of [['127.0.0.0', 8], ['10.0.0.0', 8], ['172.16.0.0', 12], ['192.168.0.0', 16], ['169.254.0.0', 16]] as const) PRIVEES.addSubnet(a, n, 'ipv4');
PRIVEES.addAddress('::1', 'ipv6');
PRIVEES.addSubnet('fe80::', 10, 'ipv6');
PRIVEES.addSubnet('fc00::', 7, 'ipv6');

/** Vrai pour cet ordinateur et le réseau local ; faux pour toute adresse d'Internet ou illisible. */
export function estAdressePrivee(adresse: string | undefined): boolean {
  const a = (adresse ?? '').replace(/^::ffff:(?=\d+\.)/i, '');
  const v = isIP(a);
  return v !== 0 && PRIVEES.check(a, v === 4 ? 'ipv4' : 'ipv6');
}

export function adressesLocales(interfaces: NodeJS.Dict<NetworkInterfaceInfo[]>): string[] {
  return Object.values(interfaces)
    .flatMap((l) => l ?? [])
    .filter((i) => i.family === 'IPv4' && !i.internal && estAdressePrivee(i.address))
    .map((i) => i.address);
}
