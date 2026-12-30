# The thief's pocket guide

Everything from the ten lessons, in the order you'll need it: first what you notice, then what to do about it.

## What gives a bad lock away

| You see | It tells you |
|---|---|
| Text that ends in `==` | Probably Base64. No key, so anyone can read it. |
| Two rows with the same locked bytes | Locked tile by tile, or with a repeated number. |
| A shop that can email you your password | It isn't hashed. |
| The same hash for two guests | No salt. |
| SHA-256 on passwords | Too fast. 22 billion guesses a second. |
| `===` on a secret | How long it takes gives the secret away. |
| `Math.random()` near a key | The next key can be worked out. |
| `rejectUnauthorized: false` | You could be talking to anyone. |
| A key in the code | It's on every laptop that ever had the code. |

## Which lock for which job

| You want to | Use |
|---|---|
| Hide something and read it later | AES-GCM, with a new number every time |
| Check a password | Argon2id, with a salt for each guest |
| Notice whether a file has changed | SHA-256 |
| Show that a message comes from someone you share a secret with | HMAC |
| Show the whole world who made something | A signature, such as Ed25519 |
| Agree on a key with a stranger | X25519, and a certificate to know who it is |
| Keep the keys themselves | A KMS, with a data key for each record |

## Ten locks, one line each

1. **The Painted Box.** Unreadable isn't the same as locked. Ask where the key is.
2. **The Brass Wheel.** The thief knows the method. Only the key is secret.
3. **The Iron Grid.** AES holds. Nobody guesses its keys.
4. **The Mosaic.** A new number for every message, and a seal on every result.
5. **The One-way Stamp.** Hashes get guessed, so salt them and make them slow.
6. **The Paint Pots.** Strangers can agree on a key in public.
7. **The Wax Seal.** Check two things: does it fit, and whose is it?
8. **The Front Door.** TLS protects the road. It ends at the house.
9. **The Ratchet.** A key that's gone can't be stolen.
10. **The Vault.** Plan for the day a key leaks. It will come.

## Sizes worth remembering

- **16 bytes**: a tile of AES, and also the tag of AES-GCM
- **12 bytes**: the number (nonce) for AES-GCM
- **32 bytes**: a SHA-256 hash, and also an AES-256 key
- **190 bytes**: about the most an ordinary RSA padlock can lock

## Where to go from here

- **Signing in with Google, tokens, and OAuth** put lessons 1, 7, and 8 to work.
- **Quantum computers** will one day be able to unmix the paint and split RSA's number. AES stands. Browsers already mix in a second key exchange, ML-KEM, that is built to withstand them.
