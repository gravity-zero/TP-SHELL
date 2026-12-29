import { lookup } from 'dns/promises';
import { BlockList, isIP } from 'net';
import { config } from '../config';

const internal = new BlockList();
internal.addSubnet('0.0.0.0', 8);
internal.addSubnet('10.0.0.0', 8);
internal.addSubnet('100.64.0.0', 10);
internal.addSubnet('127.0.0.0', 8);
internal.addSubnet('169.254.0.0', 16);
internal.addSubnet('172.16.0.0', 12);
internal.addSubnet('192.168.0.0', 16);
internal.addSubnet('::', 127, 'ipv6'); // :: et ::1
internal.addSubnet('fc00::', 7, 'ipv6');
internal.addSubnet('fe80::', 10, 'ipv6');

/**
 * Résout l'hôte fourni par l'élève et refuse les adresses internes : le
 * correcteur ne doit pas servir à sonder le réseau privé de la machine qui
 * l'héberge. Renvoie l'IP à laquelle se connecter.
 */
export async function resolvePublicHost(host: string): Promise<string> {
  let address: string;
  let family: number;
  try {
    ({ address, family } = await lookup(host));
  } catch {
    throw new Error(`Hôte introuvable : ${host}`);
  }

  if (!isIP(address)) throw new Error(`Hôte introuvable : ${host}`);

  if (!config.allowPrivateHosts && internal.check(address, family === 6 ? 'ipv6' : 'ipv4')) {
    throw new Error(`L'adresse ${address} est une adresse privée : indiquez l'adresse publique de votre serveur`);
  }

  return address;
}
