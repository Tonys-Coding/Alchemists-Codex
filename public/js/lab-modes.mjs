/** Encryption, lesson 4: encrypt a drawing in different block modes, and see what each one gives away. */
import { encryptCbc, encryptCtr, encryptEcb, expandKey } from './cipher-core.mjs?v=2';
import { group, randomBytes, shape } from './lab-scene.mjs?v=2';

const WIDTH = 128;
const HEIGHT = 64;
const TILE = 4;
const BRUSH = 3.4;

/** What each number in a picture stands for. A tampered picture can hold any of them. */
const INKS = [
  [238, 222, 190],
  [58, 38, 26],
  [168, 48, 38],
  [66, 110, 72],
  [214, 160, 62],
  [98, 148, 166],
  [122, 86, 132],
  [150, 116, 84],
];
/** Encrypted bytes are drawn in the greys and browns of old iron. */
const SHADES = Array.from({ length: 256 }, (_, byte) => [46 + byte * 0.62, 40 + byte * 0.56, 38 + byte * 0.48]);

const STAMPS = {
  key: ['..............######..', '.............##....##.', '###############....##.', '..##.##......##....##.', '..##.##.......######..'],
  ship: ['..........#...........', '........#.###.........', '.......##.#####.......', '......###.######......', '..........#...........', '.##################...', '...##############.....', '.....##########.......'],
};

/** The picture is cut into blocks of 4 by 4 dots, because AES encrypts 16 bytes at a time. */
const placeInTiles = (() => {
  const order = new Uint16Array(WIDTH * HEIGHT);
  for (let y = 0; y < HEIGHT; y += 1) {
    for (let x = 0; x < WIDTH; x += 1) {
      const tile = Math.floor(y / TILE) * (WIDTH / TILE) + Math.floor(x / TILE);
      order[y * WIDTH + x] = tile * 16 + (y % TILE) * TILE + (x % TILE);
    }
  }
  return order;
})();
const toTiles = (picture) => {
  const out = new Uint8Array(picture.length);
  placeInTiles.forEach((to, from) => {
    out[to] = picture[from];
  });
  return out;
};

function paint(canvas, bytes, colorOf) {
  const context = canvas.getContext('2d');
  const image = context.createImageData(WIDTH, HEIGHT);
  placeInTiles.forEach((from, at) => {
    const [r, g, b] = colorOf(bytes[from], from);
    image.data.set([r, g, b, 255], at * 4);
  });
  context.putImageData(image, 0, 0);
}

function stampInto(picture, name, ink, left, top, size) {
  STAMPS[name].forEach((row, y) => {
    [...row].forEach((mark, x) => {
      if (mark !== '#') return;
      for (let dy = 0; dy < size; dy += 1) for (let dx = 0; dx < size; dx += 1) picture[(top + y * size + dy) * WIDTH + left + x * size + dx] = ink;
    });
  });
}

const MODES = {
  ecb: { name: 'ECB', encrypt: (bytes, { keys }) => encryptEcb(bytes, keys) },
  cbc: { name: 'CBC', encrypt: (bytes, { keys, iv }) => encryptCbc(bytes, keys, iv) },
  ctr: { name: 'CTR', encrypt: (bytes, { keys, nonce }) => encryptCtr(bytes, keys, nonce) },
};

function build(room) {
  room.stage.innerHTML = `
    <div class="stage tiles">
      <figure><figcaption>Plaintext: your picture</figcaption><canvas width="${WIDTH}" height="${HEIGHT}" aria-label="A sheet to draw on" role="img"></canvas></figure>
      <figure><figcaption></figcaption><canvas width="${WIDTH}" height="${HEIGHT}" role="img"></canvas></figure>
    </div>`;
  const [sheet, plate] = room.stage.querySelectorAll('canvas');
  const [sheetCaption, plateCaption] = room.stage.querySelectorAll('figcaption');

  const rawKey = randomBytes(16);
  const setup = { keys: expandKey(rawKey), nonce: randomBytes(12), iv: randomBytes(16) };
  let realKey = null;
  let picture = new Uint8Array(WIDTH * HEIGHT);
  let mode = 'ecb';
  let ink = 2;
  let flips = new Map(); // where in the ciphertext, and what was flipped
  let hasTag = false;
  let stage = 'draw'; // draw, overlay, or tamper
  let overlay = null;
  let opened = null;
  const seen = new Set();

  const encrypted = () => MODES[mode].encrypt(toTiles(picture), setup);
  const hasDrawing = () => picture.reduce((sum, dot) => sum + (dot ? 1 : 0), 0) >= 60;

  function draw() {
    paint(sheet, opened || toTiles(picture), (dot) => INKS[dot & 7]);
    sheetCaption.textContent = opened ? 'What decrypting gives now' : 'Plaintext: your picture';
    if (overlay) {
      plateCaption.textContent = 'Ciphertext 1 XOR ciphertext 2';
      paint(plate, overlay, (byte) => (byte ? (byte < 8 ? INKS[4] : SHADES[byte]) : [30, 22, 18]));
      return;
    }
    plateCaption.textContent = `Ciphertext: AES in ${stage === 'tamper' ? 'GCM' : MODES[mode].name} mode`;
    const bytes = encrypted();
    for (const [at, flip] of flips) bytes[at] ^= flip;
    // Each dot is tinted by its block, so that equal blocks are easy to pick out by eye.
    paint(plate, bytes, (byte, at) => {
      const tint = SHADES[bytes[at - (at % 16)]];
      return SHADES[byte].map((value, i) => value * 0.55 + tint[i] * 0.45);
    });
    for (const at of flips.keys()) {
      const tile = Math.floor(at / 16);
      const context = plate.getContext('2d');
      context.fillStyle = 'rgb(226 92 60 / 0.35)';
      context.fillRect((tile % (WIDTH / TILE)) * TILE, Math.floor(tile / (WIDTH / TILE)) * TILE, TILE, TILE);
    }
  }

  /** Follow a finger across a canvas, filling in the gaps between the places it reports. */
  function follow(canvas, dab, done) {
    const at = (event) => {
      const box = canvas.getBoundingClientRect();
      return [((event.clientX - box.left) / box.width) * WIDTH, ((event.clientY - box.top) / box.height) * HEIGHT];
    };
    canvas.addEventListener('touchstart', (event) => event.preventDefault(), { passive: false });
    canvas.addEventListener('pointerdown', (event) => {
      if (event.button) return;
      canvas.setPointerCapture(event.pointerId);
      let last = at(event);
      if (dab(...last) === false) return;
      draw();
      const listening = new AbortController();
      canvas.addEventListener(
        'pointermove',
        (moved) => {
          const to = at(moved);
          const steps = Math.ceil(Math.hypot(to[0] - last[0], to[1] - last[1]) / 1.5);
          for (let i = 1; i <= steps; i += 1) dab(last[0] + ((to[0] - last[0]) * i) / steps, last[1] + ((to[1] - last[1]) * i) / steps);
          last = to;
          draw();
        },
        { signal: listening.signal }
      );
      const finish = () => {
        listening.abort();
        done();
      };
      for (const type of ['pointerup', 'pointercancel']) canvas.addEventListener(type, finish, { signal: listening.signal });
    });
  }

  follow(
    sheet,
    (x, y) => {
      if (stage !== 'draw') {
        room.say('The plaintext is finished for now. Work with the ciphertext below it.');
        return false;
      }
      for (let dy = -BRUSH; dy <= BRUSH; dy += 1) {
        for (let dx = -BRUSH; dx <= BRUSH; dx += 1) {
          const [px, py] = [Math.round(x + dx), Math.round(y + dy)];
          if (Math.hypot(dx, dy) <= BRUSH && px >= 0 && py >= 0 && px < WIDTH && py < HEIGHT) picture[py * WIDTH + px] = ink;
        }
      }
      return true;
    },
    afterDrawing
  );

  follow(
    plate,
    (x, y) => {
      if (stage !== 'tamper') return false;
      const [column, row] = [Math.floor(x / TILE), Math.floor(y / TILE)];
      if (column < 0 || row < 0 || column >= WIDTH / TILE || row >= HEIGHT / TILE) return true;
      const tile = (row * WIDTH) / TILE + column;
      const flip = 1 + (tile % 6);
      for (let i = 0; i < 16; i += 1) if (!flips.has(tile * 16 + i)) flips.set(tile * 16 + i, flip);
      opened = null;
      return true;
    },
    () => stage === 'tamper' && flips.size && room.say('You flipped some bits of the ciphertext, without the key and without being able to read it. Now decrypt it.')
  );

  const ABOUT = {
    ecb: 'The ciphertext is real AES, and your drawing is still there. ECB encrypts equal blocks to equal blocks, so the shape survives.',
    cbc: 'Nothing left to see. CBC mixes each block with the encrypted one before it, so equal blocks come out different.',
    ctr: 'Nothing left to see. CTR encrypts a counter and XORs the result with your data, so every block gets its own cover.',
  };

  function afterDrawing() {
    if (stage !== 'draw' || !hasDrawing()) return;
    if (mode === 'ecb') room.reach(0);
    else seen.add(mode);
    room.say(ABOUT[mode], 'is-good');
    if (seen.size < 2 || room.isMet(1)) return;
    room.reach(1);
    room.say(`${ABOUT[mode]} Both modes hide the pattern. The difference is that CTR blocks don’t depend on each other, so a computer can do many at once.`, 'is-good');
  }

  const sheetTools = room.bench.part('room-buttons');
  sheetTools.innerHTML = '<button type="button" class="room-button">Draw a ship for me</button><button type="button" class="room-button">Clear</button>';
  const [shipButton, clearButton] = sheetTools.children;
  shipButton.addEventListener('click', () => {
    room.sound('select');
    picture.fill(0);
    stampInto(picture, 'ship', ink, 20, 10, 4);
    draw();
    afterDrawing();
  });
  clearButton.addEventListener('click', () => {
    room.sound('select');
    picture.fill(0);
    draw();
  });

  const modeChoice = room.bench.choice({
    name: 'Block mode',
    options: Object.entries(MODES).map(([id, { name }]) => [id, name]),
    value: mode,
    pick: (value) => {
      mode = value;
      draw();
      if (hasDrawing()) afterDrawing();
      else room.say('Draw something first, so there’s something to hide.');
    },
  });

  const nonceChoice = room.bench.choice({
    name: 'Encrypt a second picture with',
    options: [['new', 'A new nonce'], ['same', 'The same nonce']],
    value: '',
    pick: (value) => {
      const second = new Uint8Array(WIDTH * HEIGHT);
      stampInto(second, 'key', 1, 18, 18, 4);
      const first = encrypted();
      const other = encryptCtr(toTiles(second), setup.keys, value === 'same' ? setup.nonce : randomBytes(12));
      overlay = first.map((byte, i) => byte ^ other[i]);
      draw();
      if (value === 'new') {
        room.say('This is one ciphertext XORed with the other, and it’s noise. Two nonces give two different key streams. Now try it with the same nonce.');
        return;
      }
      room.reach(2);
      room.say('Both pictures show, and nobody used the key. The same nonce gave the same key stream, and XOR cancels it out. Never use a nonce twice with one key.', 'is-good');
    },
  });

  const tagChoice = room.bench.choice({
    name: 'When decrypting',
    options: [['no', 'Ignore the tag'], ['yes', 'Check the tag']],
    value: 'no',
    pick: (value) => {
      hasTag = value === 'yes';
      room.say(hasTag ? 'GCM calculates a 16-byte tag from every byte of the ciphertext. If anything changed, it won’t match. Decrypt it now.' : 'Without the tag this is plain CTR, which decrypts whatever it’s given.');
    },
  });
  const [decryptButton] = room.bench.buttons([['Decrypt', decrypt, 'is-main']]);

  async function decrypt() {
    if (!flips.size) {
      room.say('Drag across the ciphertext first, to flip some of its bits.');
      return;
    }
    // The browser's own AES-GCM makes the tag, and decides for itself whether to accept the changed copy.
    realKey ??= await crypto.subtle.importKey('raw', rawKey, 'AES-GCM', false, ['encrypt', 'decrypt']);
    const sealed = new Uint8Array(await crypto.subtle.encrypt({ name: 'AES-GCM', iv: setup.nonce }, realKey, toTiles(picture)));
    for (const [at, flip] of flips) sealed[at] ^= flip;
    if (!hasTag) {
      opened = encryptCtr(sealed.slice(0, -16), setup.keys, setup.nonce);
      draw();
      room.sound('scroll');
      room.say('It decrypted without an error, and the plaintext has changed. Encryption alone hides data, but doesn’t protect it from being changed. Now check the tag.', 'is-bad');
      return;
    }
    const wasAccepted = await crypto.subtle.decrypt({ name: 'AES-GCM', iv: setup.nonce }, realKey, sealed).then(() => true, () => false);
    if (wasAccepted) return;
    opened = null;
    draw();
    room.sound('crack');
    room.reach(3);
    room.say('Refused. The tag didn’t match, so AES-GCM returned an error and no plaintext. This is authenticated encryption: it hides the data and notices every change.', 'is-good');
  }

  room.onTask = (index) => {
    stage = ['draw', 'draw', 'overlay', 'tamper'][index];
    const isDrawing = stage === 'draw';
    sheetTools.hidden = !isDrawing;
    modeChoice.el.hidden = !isDrawing;
    nonceChoice.el.hidden = stage !== 'overlay';
    tagChoice.el.hidden = stage !== 'tamper';
    decryptButton.parentElement.hidden = stage !== 'tamper';
    overlay = null;
    plate.classList.toggle('is-open', stage === 'tamper');
    if (!isDrawing) mode = 'ctr';
    if (index === 1) room.say('Same key, same picture. Choose another mode and watch the ciphertext.');
    if (index === 2) room.say('Your picture is encrypted in CTR mode, with a nonce. Now a second picture, of a key, gets encrypted too. Which nonce should it use?');
    if (index === 3) room.say('You’re the attacker now. You don’t have the key, but you can change the ciphertext. Drag across it.');
    draw();
  };
  room.onTask(0);
  room.say('Draw on the plaintext with your finger. Below it is the same picture, encrypted with AES as you draw.');
}

const emblem = () =>
  group(
    { transform: 'translate(-40 -38)' },
    ...Array.from({ length: 48 }, (_, i) => {
      const [x, y] = [i % 8, Math.floor(i / 8)];
      const isShip = ['...#....', '..###...', '..####..', '...#....', '.######.', '..####..'][y][x] === '#';
      return shape('rect', { x: x * 10, y: y * 10, width: 10, height: 10, fill: isShip ? 'var(--r-wax)' : ['var(--r-iron)', 'var(--r-iron-dark)'][(x + y) % 2] });
    })
  );

export const modesLab = {
  title: 'Encrypt a picture',
  invite: 'Draw something, encrypt it in ECB, CBC, and CTR mode, and see what each one gives away.',
  emblem,
  size: { width: 128, height: 146 },
  goals: ['Draw something, then find it in the ECB ciphertext', 'Encrypt the same picture with CBC and with CTR', 'Encrypt two pictures with one nonce, and XOR them', 'Change the ciphertext, and have GCM notice it'],
  build,
};
