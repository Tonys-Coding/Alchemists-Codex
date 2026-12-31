/** Modern AI, lesson 10: decide how much of a photo is sent, and see exactly what is left of it. */
import { pictureTokens } from './ai-engine.mjs?v=1';
import { redraw } from './lab-pieces.mjs?v=2';
import { backRoom, clamp, group, label, makeStage, onDrag, set, shape } from './lab-scene.mjs?v=2';

const PHOTO = { width: 1400, height: 1900 };
/** Larger pictures are shrunk to this before the model sees them. */
const LONGEST = 1100;
const READABLE = 9; // pixels a line needs, from the bottom of a letter to its top
const LEFT = { x: 12, y: 32, scale: 0.1 };
const RIGHT = { x: 166, y: 32, width: 182, height: 190 };
/** Where the two lines are on the photo, and how tall their letters are. */
const LINES = {
  total: { left: 330, right: 1070, top: 1130, bottom: 1200, tall: 36, text: '$47.80', wrong: '$41.30' },
  returns: { left: 330, right: 1070, top: 1610, bottom: 1660, tall: 15, text: '14 January', wrong: '11 January' },
};

/** The photo itself: a long receipt on a wooden table. */
function takePhoto() {
  const canvas = Object.assign(document.createElement('canvas'), PHOTO);
  const pen = canvas.getContext('2d');
  pen.fillStyle = '#6b4427';
  pen.fillRect(0, 0, PHOTO.width, PHOTO.height);
  pen.fillStyle = '#5c3920';
  for (let y = 0; y < PHOTO.height; y += 190) pen.fillRect(0, y, PHOTO.width, 8);
  pen.fillStyle = '#f4efe2';
  pen.fillRect(280, 90, 840, 1700);
  const write = (text, x, y, tall, align = 'left') => {
    pen.fillStyle = '#2b2620';
    pen.font = `600 ${Math.round(tall / 0.7)}px "IBM Plex Mono", monospace`;
    pen.textAlign = align;
    pen.fillText(text, x, y);
  };
  write('THE BOOT SHOP', 700, 230, 58, 'center');
  write('Harbor Street 4', 700, 310, 30, 'center');
  const items = [['Winter boots', '39.00'], ['Laces, brown', '3.80'], ['Polish', '5.00'], ['Bag', '0.00']];
  items.forEach(([name, price], i) => {
    write(name, 340, 480 + i * 110, 34);
    write(price, 1060, 480 + i * 110, 34, 'right');
  });
  pen.fillRect(340, 960, 720, 5);
  write('Total', 340, 1190, 36);
  write('$47.80', 1060, 1190, 36, 'right');
  write('Paid by card', 340, 1300, 30);
  for (let i = 0; i < 46; i += 1) pen.fillRect(400 + i * 13, 1370, i % 3 ? 5 : 9, 140);
  write('Returns until 14 January', 700, 1645, 15, 'center');
  return canvas;
}

function build(room) {
  const stage = makeStage({ height: 326, name: 'A photo of a receipt, and what the model gets of it' });
  const photo = takePhoto();
  const small = document.createElement('canvas');
  const seen = shape('image', { class: 'is-pixels' });
  const body = shape('rect', { class: 'crop-frame' });
  const corner = group({}, shape('circle', { r: 20, fill: 'transparent' }), shape('rect', { x: -7, y: -7, width: 14, height: 14, class: 'tool-brass' }));
  const under = group({});
  const picture = document.createElement('canvas');
  picture.width = 420;
  picture.height = 570;
  picture.getContext('2d').drawImage(photo, 0, 0, 420, 570);
  stage.append(
    backRoom({ height: 326, light: [90, 120, 200] }),
    label('Your photo', LEFT.x, 20, { class: 's-small', 'text-anchor': 'start' }),
    label('What the model gets', RIGHT.x, 20, { class: 's-small', 'text-anchor': 'start' }),
    shape('image', { x: LEFT.x, y: LEFT.y, width: 140, height: 190, href: picture.toDataURL('image/jpeg', 0.9) }),
    shape('rect', { x: RIGHT.x, y: RIGHT.y, width: RIGHT.width, height: RIGHT.height, class: 'result-board' }),
    seen,
    body,
    corner,
    under
  );
  room.stage.append(stage);

  const frame = { x: 0, y: 0, width: PHOTO.width, height: PHOTO.height };
  let size = 100;
  let isWaiting = false;

  const measure = () => {
    const longest = Math.max(frame.width, frame.height) * (size / 100);
    const scale = (size / 100) * Math.min(1, LONGEST / longest);
    const [width, height] = [Math.max(1, Math.round(frame.width * scale)), Math.max(1, Math.round(frame.height * scale))];
    return { scale, width, height, tokens: pictureTokens(width, height), isShrunk: longest > LONGEST };
  };
  /** 'right', 'wrong' when the letters are too small, or 'gone' when the line isn't in the frame. */
  const read = ({ left, right, top, bottom, tall }) => {
    if (frame.x > left || frame.y > top || frame.x + frame.width < right || frame.y + frame.height < bottom) return 'gone';
    return tall * measure().scale >= READABLE ? 'right' : 'wrong';
  };

  function showSeen() {
    isWaiting = false;
    const { width, height } = measure();
    Object.assign(small, { width, height });
    const pen = small.getContext('2d');
    pen.imageSmoothingQuality = 'high';
    pen.drawImage(photo, frame.x, frame.y, frame.width, frame.height, 0, 0, width, height);
    const by = Math.min((RIGHT.width - 6) / width, (RIGHT.height - 6) / height);
    set(seen, { href: small.toDataURL(), width: width * by, height: height * by, x: RIGHT.x + (RIGHT.width - width * by) / 2, y: RIGHT.y + (RIGHT.height - height * by) / 2 });
  }

  function show() {
    const { width, height, tokens } = measure();
    const limit = [null, 150, 300][room.task()];
    set(body, { x: LEFT.x + frame.x * LEFT.scale, y: LEFT.y + frame.y * LEFT.scale, width: frame.width * LEFT.scale, height: frame.height * LEFT.scale });
    set(corner, { transform: `translate(${LEFT.x + (frame.x + frame.width) * LEFT.scale} ${LEFT.y + (frame.y + frame.height) * LEFT.scale})` });
    const answer = (name, line, x) => {
      const state = read(line);
      return group(
        { transform: `translate(${x} 266)` },
        shape('rect', { width: 164, height: 48, class: `tag-paper ${{ right: 'is-sound', wrong: 'is-torn', gone: '' }[state]}` }),
        label(name, 82, 17, { class: 's-ink is-small' }),
        label({ right: line.text, wrong: line.wrong, gone: 'null' }[state], 82, 36, { class: 's-ink is-strong' })
      );
    };
    redraw(
      under,
      label(`${width} × ${height} pixels`, 12, 248, { class: 's-small', 'text-anchor': 'start' }),
      label(`${tokens.toLocaleString('en-US')} tokens${limit ? ` of ${limit}` : ''}`, 348, 248, { class: `s-label ${limit && tokens > limit ? 'is-over' : ''}`, 'text-anchor': 'end' }),
      answer('total', LINES.total, 12),
      answer('return by', LINES.returns, 184)
    );
    if (!isWaiting) {
      isWaiting = true;
      requestAnimationFrame(showSeen);
    }
  }

  function judge() {
    const { tokens, isShrunk } = measure();
    const [total, returns] = [read(LINES.total), read(LINES.returns)];
    if (room.task() === 0) {
      if (total === 'wrong') {
        room.reach(0);
        room.say('The total is only a few pixels high now, and the model says $41.30. It doesn’t warn you. It fills in something that looks like a price.', 'is-good');
      } else if (total === 'gone') room.say('The total isn’t in the frame, so the model has nothing to read. Take in the whole receipt for now.');
      else room.say(`The total is still readable.${returns === 'wrong' ? ' The small print is already lost, though.' : ''} Make the picture smaller.`);
      return;
    }
    const limit = room.task() === 1 ? 150 : 300;
    const isRight = total === 'right' && (room.task() === 1 || returns === 'right');
    if (isRight && tokens <= limit) {
      room.reach(room.task());
      room.say(
        room.task() === 1
          ? `$47.80, with ${tokens} tokens. The whole photo needs more than 200 before the total can be read. The table and the barcode don’t help anyone.`
          : `Both lines are right, for ${tokens} tokens. In the whole photo, the small print is lost at any size, because a photo that large gets shrunk on arrival.`,
        'is-good'
      );
    } else if (isRight) room.say(`Everything is readable, but ${tokens} tokens are too many. Send less of the picture, or make it smaller.`, 'is-bad');
    else if (total === 'gone' || (room.task() === 2 && returns === 'gone')) room.say('A line that you need isn’t completely inside the frame.', 'is-bad');
    else room.say(`${isShrunk ? 'The picture is too large and gets shrunk on arrival. ' : ''}The letters are too small to read. ${size < 100 ? 'Send a smaller part, but larger.' : 'Cut out a smaller part.'}`, 'is-bad');
  }

  const change = () => {
    frame.width = clamp(frame.width, 200, PHOTO.width - frame.x);
    frame.height = clamp(frame.height, 120, PHOTO.height - frame.y);
    show();
    judge();
  };
  const moveBy = (x, y) => {
    frame.x = clamp(frame.x + x, 0, PHOTO.width - frame.width);
    frame.y = clamp(frame.y + y, 0, PHOTO.height - frame.height);
    change();
  };
  const growBy = (x, y) => {
    frame.width += x;
    frame.height += y;
    change();
  };
  for (const [part, name, act] of [[body, 'Frame. Arrow keys move it', moveBy], [corner, 'Corner of the frame. Arrow keys change its size', growBy]]) {
    onDrag(stage, part, { move: (at, { last }) => act((at.x - last.x) / LEFT.scale, (at.y - last.y) / LEFT.scale), end: () => room.sound('tick') });
    set(part, { tabindex: 0, role: 'button', 'aria-label': name });
    part.addEventListener('keydown', (event) => {
      const by = { ArrowLeft: [-50, 0], ArrowRight: [50, 0], ArrowUp: [0, -50], ArrowDown: [0, 50] }[event.key];
      if (!by) return;
      event.preventDefault();
      act(...by);
    });
  }

  room.bench.slide({ name: 'Size when sent', min: 10, max: 100, step: 5, value: 100, read: (value) => `${value}%`, change: (value) => { size = value; change(); } });
  room.bench.buttons([['Whole photo again', () => { Object.assign(frame, { x: 0, y: 0, width: PHOTO.width, height: PHOTO.height }); change(); }]]);

  room.onTask = (task) => {
    show();
    if (task === 0) room.say('The model is asked for the total and for the last day to return the boots. Its answers are at the bottom. Send the photo smaller and smaller.');
    if (task === 1) room.say('Now pull the corner of the frame inward, and drag the frame to the part that matters. Then set the size again.');
    if (task === 2) room.say('The last day for returns is in tiny print near the bottom. Get both lines into one picture that isn’t too expensive.');
  };
  document.fonts?.ready.then(() => show());
  room.onTask(0);
}

const emblem = () =>
  group({}, shape('path', { d: 'M-22 -44H22V40l-7 -6l-7 6l-8 -6l-7 6l-8 -6l-7 6z', class: 'tag-paper' }), shape('path', { d: 'M-13 -32h26M-13 -20h26M-13 -8h16', class: 'tool-lines' }), shape('rect', { x: -32, y: 4, width: 64, height: 22, class: 'crop-frame' }), shape('path', { d: 'M-14 15h28', class: 'tool-lines' }));

export const pictureLab = {
  title: 'What the model sees',
  invite: 'Shrink and crop the photo of a receipt, look at what’s really left of it, and find out when the model starts to make things up.',
  emblem,
  goals: ['Shrink the photo until the model gets the total wrong', 'Get the right total with 150 tokens at most', 'Read the small print as well, with 300 tokens at most'],
  build,
};
