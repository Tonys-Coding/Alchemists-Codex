/** The rooms of the Encryption course, by the name each lesson uses for its lab. */
import { aesLab } from './lab-aes.mjs?v=1';
import { attacksLab } from './lab-attacks.mjs?v=1';
import { basicsLab } from './lab-basics.mjs?v=1';
import { envelopeLab } from './lab-envelope.mjs?v=1';
import { hashingLab } from './lab-hashing.mjs?v=1';
import { keyExchangeLab } from './lab-key-exchange.mjs?v=1';
import { lettersLab } from './lab-letters.mjs?v=1';
import { modesLab } from './lab-modes.mjs?v=1';
import { ratchetLab } from './lab-ratchet.mjs?v=2';
import { signatureLab } from './lab-signature.mjs?v=1';
import { tlsLab } from './lab-tls.mjs?v=1';

export const ENCRYPTION_LABS = {
  'crypto-three-pillars': basicsLab,
  'crypto-classical-breaker': lettersLab,
  'crypto-aes-avalanche': aesLab,
  'crypto-ecb-vs-gcm': modesLab,
  'crypto-hash-salt-hmac': hashingLab,
  'crypto-diffie-hellman': keyExchangeLab,
  'crypto-ecdsa-signature': signatureLab,
  'crypto-tls-handshake': tlsLab,
  'crypto-ratchet-pfs': ratchetLab,
  'crypto-envelope-kms': envelopeLab,
  'crypto-ten-thieves': attacksLab,
};
