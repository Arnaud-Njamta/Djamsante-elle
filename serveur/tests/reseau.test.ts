import assert from 'node:assert/strict';
import { test } from 'node:test';
import { adressesLocales, estAdressePrivee } from '../src/commun/reseau.ts';

test('réseau : seules les adresses privées ou de l’ordinateur sont acceptées', () => {
  for (const a of ['127.0.0.1', '10.0.0.4', '172.16.0.1', '172.31.255.1', '192.168.1.20', '169.254.1.1', '::1', '::ffff:192.168.1.20', 'fe80::1', 'fd12::1'])
    assert.equal(estAdressePrivee(a), true, a);
  for (const a of ['8.8.8.8', '172.32.0.1', '172.15.0.1', '193.168.1.1', '::ffff:8.8.8.8', '2001:db8::1', '', undefined, '192.168.1', '10.evil.com', 'fd-exemple.com'])
    assert.equal(estAdressePrivee(a), false, String(a));
});

test('réseau : adresses proposées pour l’iPad', () => {
  const v4 = (address: string, internal = false) => ({ address, internal, family: 'IPv4' as const, netmask: '', mac: '', cidr: null });
  assert.deepEqual(adressesLocales({ lo: [v4('127.0.0.1', true)], wifi: [v4('192.168.1.20')], vpn: [v4('8.8.8.8')], vide: undefined }), ['192.168.1.20']);
});
