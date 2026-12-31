/** The rooms of the Encryption course, by the name each lesson uses for its lab. */
import { boxesLab } from './lab-boxes.mjs?v=1';
import { crankLab } from './lab-crank.mjs?v=1';
import { inkLab } from './lab-ink.mjs?v=1';
import { paintLab } from './lab-paint.mjs?v=1';
import { ratchetLab } from './lab-ratchet.mjs?v=1';
import { sealLab } from './lab-seal.mjs?v=1';
import { thievesLab } from './lab-thieves.mjs?v=2';
import { tilesLab } from './lab-tiles.mjs?v=1';
import { vaultLab } from './lab-vault.mjs?v=1';
import { wheelLab } from './lab-wheel.mjs?v=1';
import { wireLab } from './lab-wire.mjs?v=1';

export const ENCRYPTION_LABS = {
  'crypto-three-pillars': boxesLab,
  'crypto-classical-breaker': wheelLab,
  'crypto-aes-avalanche': inkLab,
  'crypto-ecb-vs-gcm': tilesLab,
  'crypto-hash-salt-hmac': crankLab,
  'crypto-diffie-hellman': paintLab,
  'crypto-ecdsa-signature': sealLab,
  'crypto-tls-handshake': wireLab,
  'crypto-ratchet-pfs': ratchetLab,
  'crypto-envelope-kms': vaultLab,
  'crypto-ten-thieves': thievesLab,
};
