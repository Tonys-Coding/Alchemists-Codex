# Final Challenge

This last lab puts all ten lessons to work at once. You're protecting a small app: its stored files, passwords, connections, messages, updates, and keys. Everything starts out at its weakest setting.

Ten attacks follow, one from each lesson, in a random order. Before each attack you can change one setting. Choose the protection that stops it, and see why it works or why it doesn't.

```sandbox
type: crypto-ten-thieves
```

None of the ten attacks breaks AES, SHA-256, or X25519. Each one uses a gap around them: data that was never encrypted, a repeated pattern, a fast hash, an unchecked name, a key in the wrong place. Real break-ins look the same. When you review a system, look for those gaps first.

If an attack got through, the lab tells you which lesson it belongs to.
