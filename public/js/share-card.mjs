/** The learner's card as a picture, for showing to a friend: their room, who they are, and what they've done. Made on the device. */
import { number } from './panels.mjs?v=1';
import { stillRoom } from './room.mjs?v=1';
import { GUILD_MARK, PORTRAITS, stamp } from './sprites.mjs?v=1';

export const SIZE = [1080, 1350];
const ROOM = [1000, 560]; // the room, 200 by 112, five times as large
const FACE = 14; // the size of one pixel of the portrait
const INK = '#2a1a10';
const SOFT = '#67503c';
const CRIMSON = '#6f1f1a';
const BRASS = '#d9a441';
const OAK = '#6b4126';

const DISPLAY = (size) => `700 ${size}px Fraunces, Georgia, serif`;
const BODY = (size) => `400 ${size}px Newsreader, Georgia, serif`;

/** The same pixels, `size` times as large. */
function enlarge(rows, size, inks) {
  const small = Object.assign(document.createElement('canvas'), { width: rows[0].length, height: rows.length });
  stamp(small.getContext('2d'), rows, 0, 0, inks);
  return { small, width: rows[0].length * size, height: rows.length * size };
}

/** Write one line, in smaller letters if it would be too wide. */
function write(g, text, x, y, { font, size, color, most = Infinity, align = 'left' }) {
  let at = size;
  do {
    g.font = font(at);
    at -= 2;
  } while (g.measureText(text).width > most && at > 20);
  g.fillStyle = color;
  g.textAlign = align;
  g.fillText(text, x, y);
}

/** A panel with the oak and brass frame that everything in the guild has. */
function panel(g, x, y, width, height, paint) {
  for (const [inset, color] of [[0, OAK], [8, paint], [12, BRASS], [17, paint]]) {
    g.fillStyle = color;
    g.fillRect(x + inset, y + inset, width - inset * 2, height - inset * 2);
  }
}

/** What the picture says, also for someone who can't see it. */
export function cardWords({ profile, standing, lessons, daysStudied, weeksKept }) {
  return `${profile.name ? `${profile.name}, ` : ''}${standing.rank}, level ${standing.level}. ${number(lessons.done)} lessons, ${number(daysStudied)} days studied, ${number(weeksKept)} weeks kept.`;
}

/** `room` is what roomState gives. */
export async function drawShareCard(canvas, progress, room) {
  await Promise.all([document.fonts.load('700 72px Fraunces'), document.fonts.load('400 40px Newsreader')]).catch(() => {});
  const { profile, standing, lessons, daysStudied, weeksKept } = progress;
  const [width, height] = SIZE;
  Object.assign(canvas, { width, height });
  const g = canvas.getContext('2d');
  g.imageSmoothingEnabled = false;

  g.fillStyle = '#2b1a10';
  g.fillRect(0, 0, width, height);
  g.fillStyle = '#1f120a';
  for (let y = 72; y < height; y += 72) g.fillRect(0, y, width, 4);

  panel(g, 23, 23, ROOM[0] + 34, ROOM[1] + 34, '#1a0f08');
  g.drawImage(stillRoom(ROOM[0] / 5, room), 40, 40, ...ROOM);

  panel(g, 23, 640, width - 46, 600, '#f7ecd6');
  const face = enlarge((PORTRAITS[profile.portrait] || PORTRAITS.owl).rows, FACE);
  g.fillStyle = BRASS;
  g.fillRect(76, 692, face.width + 16, face.height + 16);
  g.fillStyle = '#6a543b';
  g.fillRect(82, 698, face.width + 4, face.height + 4);
  g.drawImage(face.small, 84, 700, face.width, face.height);

  const left = 356;
  const most = width - left - 80;
  write(g, profile.name || standing.rank, left, 778, { font: DISPLAY, size: 76, color: CRIMSON, most });
  write(g, profile.name ? `${standing.rank}, level ${standing.level}` : `Level ${standing.level}`, left, 840, { font: BODY, size: 46, color: INK, most });
  g.fillStyle = OAK;
  g.fillRect(left, 878, most, 38);
  g.fillStyle = '#24150c';
  g.fillRect(left + 5, 883, most - 10, 28);
  g.fillStyle = BRASS;
  g.fillRect(left + 5, 883, Math.round((most - 10) * standing.share), 28);

  g.fillStyle = '#d3bb92';
  g.fillRect(84, 984, width - 168, 3);
  const facts = [[lessons.done, 'lessons'], [daysStudied, 'days studied'], [weeksKept, 'weeks kept']];
  facts.forEach(([value, name], i) => {
    const x = 84 + ((width - 168) / 3) * (i + 0.5);
    write(g, number(value), x, 1104, { font: DISPLAY, size: 92, color: INK, align: 'center' });
    write(g, name, x, 1162, { font: BODY, size: 38, color: SOFT, align: 'center' });
  });

  const mark = enlarge(GUILD_MARK, 4);
  g.font = DISPLAY(40);
  const name = 'Alchemist’s Codex';
  const wide = g.measureText(name).width + mark.width + 20;
  g.drawImage(mark.small, (width - wide) / 2, 1296 - mark.height / 2, mark.width, mark.height);
  write(g, name, (width - wide) / 2 + mark.width + 20, 1310, { font: DISPLAY, size: 40, color: '#f3e6c8' });
}
