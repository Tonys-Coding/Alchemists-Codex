/** Encryption, lesson 4: draw a picture, lock it with real AES, and see what still shows. */
import { expandKey, lockCounted, lockTiles } from './cipher-core.mjs?v=1';
import { group, randomBytes, shape } from './lab-scene.mjs?v=1';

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
/** Locked bytes are drawn in the greys and browns of old iron. */
const LOCKED = Array.from({ length: 256 }, (_, byte) => [46 + byte * 0.62, 40 + byte * 0.56, 38 + byte * 0.48]);

const STAMPS = {
  key: ['..............######..', '.............##....##.', '###############....##.', '..##.##......##....##.', '..##.##.......######..'],
  ship: ['..........#...........', '........#.###.........', '.......##.#####.......', '......###.######......', '..........#...........', '.##################...', '...##############.....', '.....##########.......'],
};

/** The picture is cut into tiles of 4 by 4 dots, because AES locks 16 bytes at a time. */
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

function build(room) {
  room.stage.innerHTML = `
    <div class="stage tiles">
      <figure><figcaption>Your picture</figcaption><canvas width="${WIDTH}" height="${HEIGHT}" aria-label="A sheet to draw on" role="img"></canvas></figure>
      <figure><figcaption></figcaption><canvas width="${WIDTH}" height="${HEIGHT}" role="img"></canvas></figure>
    </div>`;
  const [sheet, plate] = room.stage.querySelectorAll('canvas');
  const caption = room.stage.querySelectorAll('figcaption')[1];

  const rawKey = randomBytes(16);
  const roundKeys = expandKey(rawKey);
  let realKey = null;
  let nonce = randomBytes(12);
  let picture = new Uint8Array(WIDTH * HEIGHT);
  let lock = 'tile';
  let ink = 2;
  let scratches = new Map(); // where in the locked bytes, and what was flipped
  let isChecked = false;
  let stage = 'draw'; // draw, overlay, or scratch
  let overlay = null;
  let opened = null;

  const locked = () => (lock === 'tile' ? lockTiles(toTiles(picture), roundKeys) : lockCounted(toTiles(picture), roundKeys, nonce));
  const drawnDots = () => picture.reduce((sum, dot) => sum + (dot ? 1 : 0), 0);

  function draw() {
    paint(sheet, opened || toTiles(picture), (dot) => INKS[dot & 7]);
    if (overlay) {
      paint(plate, overlay, (byte) => (byte ? (byte < 8 ? INKS[4] : LOCKED[byte]) : [30, 22, 18]));
      return;
    }
    const bytes = locked();
    for (const [at, flip] of scratches) bytes[at] ^= flip;
    // Each dot is tinted by its tile, so that equal tiles are easy to pick out by eye.
    paint(plate, bytes, (byte, at) => {
      const tint = LOCKED[bytes[at - (at % 16)]];
      return LOCKED[byte].map((value, i) => value * 0.55 + tint[i] * 0.45);
    });
    for (const at of scratches.keys()) {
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
        room.say('The picture is finished for now. Work on the locked one below it.');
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
      if (stage !== 'scratch') return false;
      const [column, row] = [Math.floor(x / TILE), Math.floor(y / TILE)];
      if (column < 0 || row < 0 || column >= WIDTH / TILE || row >= HEIGHT / TILE) return true;
      const tile = (row * WIDTH) / TILE + column;
      const flip = 1 + (tile % 6);
      for (let i = 0; i < 16; i += 1) if (!scratches.has(tile * 16 + i)) scratches.set(tile * 16 + i, flip);
      opened = null;
      return true;
    },
    () => stage === 'scratch' && scratches.size && room.say('Scratched. You have no key and can’t read any of it, but you have changed it. Now open it.')
  );

  function afterDrawing() {
    if (stage !== 'draw' || drawnDots() < 60) return;
    if (lock === 'tile') {
      room.reach(0);
      room.say('The lower picture is locked with real AES, and your drawing is still there. Tiles that look the same are locked the same way, so the shape survives.', 'is-good');
    } else {
      room.say('Every tile gets its own number, so even two blank tiles come out differently. Nothing of the drawing is left.', 'is-good');
    }
  }

  const sheetTools = room.bench.part('room-buttons');
  sheetTools.innerHTML = '<button type="button" class="room-button">Draw me a ship</button><button type="button" class="room-button">Wipe it clean</button>';
  const [shipButton, wipeButton] = sheetTools.children;
  shipButton.addEventListener('click', () => {
    room.sound('select');
    picture.fill(0);
    stampInto(picture, 'ship', ink, 20, 10, 4);
    draw();
    afterDrawing();
  });
  wipeButton.addEventListener('click', () => {
    room.sound('select');
    picture.fill(0);
    draw();
  });

  const lockChoice = room.bench.choice({
    name: 'The lock',
    options: [['tile', 'Tile by tile'], ['counted', 'Numbered tiles']],
    value: lock,
    pick: (value) => {
      lock = value;
      draw();
      if (lock === 'counted' && drawnDots() > 60) {
        room.reach(1);
        room.say('Gone. Now each tile is locked together with its own number, so no two tiles come out alike, not even blank ones.', 'is-good');
      } else if (lock === 'counted') {
        room.say('Draw something first, so there is something to hide.');
      } else afterDrawing();
    },
  });

  const nonceChoice = room.bench.choice({
    name: 'Lock a second picture with',
    options: [['new', 'A new number'], ['same', 'The same number']],
    value: '',
    pick: (value) => {
      const second = new Uint8Array(WIDTH * HEIGHT);
      stampInto(second, 'key', 1, 18, 18, 4);
      const first = locked();
      const other = lockCounted(toTiles(second), roundKeys, value === 'same' ? nonce : randomBytes(12));
      overlay = first.map((byte, i) => byte ^ other[i]);
      caption.textContent = 'One locked picture on top of the other';
      draw();
      if (value === 'new') {
        room.say('Two locked pictures, one laid on the other, and it’s all noise. Two different numbers give two different covers. Now try it with the same number.');
        return;
      }
      room.reach(2);
      room.say('Both drawings show, and nobody used the key. The covers were identical, so laying one on the other cancels them out. One number, used once. Always.', 'is-good');
    },
  });

  const checkChoice = room.bench.choice({
    name: 'Before opening',
    options: [['no', 'Just open it'], ['yes', 'Check the seal']],
    value: 'no',
    pick: (value) => {
      isChecked = value === 'yes';
      room.say(isChecked ? 'AES-GCM keeps a seal, called the tag, that depends on every locked byte. Open it now.' : 'The lock will open whatever it is given.');
    },
  });
  const [openButton] = room.bench.buttons([['Open it with the key', open, 'is-main']]);

  async function open() {
    if (!scratches.size) {
      room.say('Drag a finger across the locked picture first, to damage it.');
      return;
    }
    // The browser's own AES-GCM makes the seal, and decides for itself whether to open the damaged copy.
    realKey ??= await crypto.subtle.importKey('raw', rawKey, 'AES-GCM', false, ['encrypt', 'decrypt']);
    const sealed = new Uint8Array(await crypto.subtle.encrypt({ name: 'AES-GCM', iv: nonce }, realKey, toTiles(picture)));
    for (const [at, flip] of scratches) sealed[at] ^= flip;
    if (!isChecked) {
      opened = lockCounted(sealed.slice(0, -16), roundKeys, nonce);
      draw();
      room.sound('scroll');
      room.say('It opened without a word, and your picture has changed. You couldn’t read it, yet you decided what its owner sees. Now have the seal checked first.', 'is-bad');
      return;
    }
    const didOpen = await crypto.subtle.decrypt({ name: 'AES-GCM', iv: nonce }, realKey, sealed).then(() => true, () => false);
    if (didOpen) return;
    opened = null;
    draw();
    room.sound('crack');
    room.reach(3);
    room.say('Refused. The seal didn’t match, so nothing was opened at all. That is the G in GCM: it hides the picture and guards it too.', 'is-good');
  }

  room.onTask = (index) => {
    stage = ['draw', 'draw', 'overlay', 'scratch'][index];
    const isDrawing = stage === 'draw';
    sheetTools.hidden = !isDrawing;
    lockChoice.el.hidden = !isDrawing;
    nonceChoice.el.hidden = stage !== 'overlay';
    checkChoice.el.hidden = stage !== 'scratch';
    openButton.parentElement.hidden = stage !== 'scratch';
    overlay = null;
    caption.textContent = 'What a thief sees';
    plate.classList.toggle('is-open', stage === 'scratch');
    if (!isDrawing) lock = 'counted';
    if (index === 1) room.say('Choose the other lock, and watch the lower picture.');
    if (index === 2) room.say('Your picture is locked with a number. A second picture, of a key, is waiting. Which number should it get?');
    if (index === 3) room.say('This time you’re the thief, with no key. Drag a finger across the locked picture.');
    draw();
  };
  room.onTask(0);
  room.say('Draw on the upper sheet with your finger. The lower one is the same picture, locked as you draw.');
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

export const tilesLab = {
  title: 'The locked picture',
  sign: 'The locksmith’s bench',
  invite: 'Draw something, lock it with an unbroken cipher, and find out why it can still be seen.',
  emblem,
  size: { width: 128, height: 146 },
  goals: ['Draw something, then find it in the locked picture', 'Change the lock until your drawing disappears', 'Lock two pictures with one number, and lay them together', 'Damage the locked picture, and make the lock notice'],
  build,
};
