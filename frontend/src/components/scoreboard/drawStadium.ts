import { fade, mix } from '@/utils/color';

/** The picture is composed at this size, then scaled to cover its box from the top centre. */
const WIDTH = 1440;
const HEIGHT = 820;
const CENTRE = WIDTH / 2;
const NIGHT = '#080d18';
const LIGHT = '#eaf3ff';
const FIELD = { y: 868, rx: 1130, ry: 392 };
const TOWERS = [{ x: 44, y: 120, size: 1.25 }, { x: 392, y: 128, size: 0.8 }, { x: 1048, y: 128, size: 0.8 }, { x: 1396, y: 120, size: 1.25 }];

const bend = (x: number): number => ((x - CENTRE) / CENTRE) ** 2;
const rimY = (x: number): number => 262 - 92 * bend(x);
const balconyY = (x: number): number => 366 - 22 * bend(x);
const fieldY = (x: number): number => FIELD.y - FIELD.ry * Math.sqrt(1 - ((x - CENTRE) / FIELD.rx) ** 2);

/** Small seeded generator, so the same crowd turns up on every redraw. */
function seeded(seed: number): () => number {
  let state = seed;
  return () => {
    state = (state + 0x6d2b79f5) | 0;
    let value = Math.imul(state ^ (state >>> 15), 1 | state);
    value = (value + Math.imul(value ^ (value >>> 7), 61 | value)) ^ value;
    return ((value ^ (value >>> 14)) >>> 0) / 4_294_967_296;
  };
}

type Context = CanvasRenderingContext2D;

function glow(ctx: Context, x: number, y: number, radius: number, stops: [number, string][]): void {
  const gradient = ctx.createRadialGradient(x, y, 0, x, y, radius);
  stops.forEach(([at, color]) => gradient.addColorStop(at, color));
  ctx.fillStyle = gradient;
  ctx.fillRect(x - radius, y - radius, radius * 2, radius * 2);
}

function vertical(ctx: Context, from: number, to: number, stops: [number, string][]): CanvasGradient {
  const gradient = ctx.createLinearGradient(0, from, 0, to);
  stops.forEach(([at, color]) => gradient.addColorStop(at, color));
  return gradient;
}

/** Fills the band between two curves across the whole width. */
function band(ctx: Context, top: (x: number) => number, bottom: (x: number) => number, fill: string | CanvasGradient): void {
  ctx.beginPath();
  for (let x = 0; x <= WIDTH; x += 24) ctx.lineTo(x, top(x));
  for (let x = WIDTH; x >= 0; x -= 24) ctx.lineTo(x, bottom(x));
  ctx.closePath();
  ctx.fillStyle = fill;
  ctx.fill();
}

/** A soft dot painted once, then stamped: far cheaper than a new gradient for every light. */
function sprite(stops: [number, string][]): HTMLCanvasElement {
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = 48;
  glow(canvas.getContext('2d')!, 24, 24, 24, stops);
  return canvas;
}

/** The part of the picture that ends up on screen; a phone shows only the middle. */
interface View {
  left: number;
  right: number;
}

function drawCrowd(ctx: Context, color: string, accent: string, view: View): void {
  const random = seeded(11);
  const shirts = [color, color, color, accent, '#dfe6f3', '#7d8aa3', '#4a566d', '#3a455b'];
  const tiers = [
    { top: (x: number) => rimY(x) + 22, bottom: (x: number) => balconyY(x) - 9, rows: 13 },
    { top: (x: number) => balconyY(x) + 16, bottom: (x: number) => fieldY(x) - 26, rows: 15 },
  ];
  // Fans sharing a shirt and a brightness are filled together, in one path.
  const groups = new Map<string, Path2D>();
  for (const { top, bottom, rows } of tiers) {
    for (let row = 0; row < rows; row += 1) {
      const depth = row / (rows - 1);
      for (let seat = 0; seat < WIDTH; seat += 6.4) {
        const [sway, empty, rise, shirt, shine, size] = [random(), random(), random(), random(), random(), random()];
        const x = seat + (sway - 0.5) * 3;
        // Aisles fan out from the middle of the ground.
        const aisle = Math.abs((((x - CENTRE) * (1 - depth * 0.05) + 2000) % 122) - 61);
        if (aisle < 3.5 || empty < 0.07 || x < view.left || x > view.right) continue;
        const y = top(x) + (bottom(x) - top(x)) * depth + (rise - 0.5) * 2;
        const lit = 0.5 + 0.5 * Math.sin(x * 0.011 + row * 0.3) ** 2;
        const alpha = Math.ceil((0.22 + shine * 0.62) * lit * 7) / 7;
        const fill = fade(shirts[Math.floor(shirt * shirts.length)]!, alpha);
        const group = groups.get(fill) ?? new Path2D();
        const radius = 1.3 + size * 1.1 + bend(x) * 0.7;
        group.moveTo(x + radius, y);
        group.arc(x, y, radius, 0, Math.PI * 2);
        groups.set(fill, group);
      }
    }
  }
  groups.forEach((path, fill) => {
    ctx.fillStyle = fill;
    ctx.fill(path);
  });
}

/** Phone torches, softly out of focus. */
function drawTorches(ctx: Context, accent: string): void {
  const random = seeded(29);
  const lights = [LIGHT, accent].map((core) => sprite([[0, fade(core, 0.75)], [0.35, fade(accent, 0.28)], [1, fade(accent, 0)]]));
  for (let index = 0; index < 90; index += 1) {
    const x = random() * WIDTH;
    const y = rimY(x) + 26 + random() * (fieldY(x) - rimY(x) - 60);
    const radius = 3 + random() * 7;
    ctx.drawImage(lights[index % 2]!, x - radius, y - radius, radius * 2, radius * 2);
  }
}

function drawField(ctx: Context, color: string): void {
  ctx.save();
  ctx.beginPath();
  ctx.ellipse(CENTRE, FIELD.y, FIELD.rx, FIELD.ry, 0, 0, Math.PI * 2);
  ctx.clip();
  ctx.fillStyle = vertical(ctx, 470, HEIGHT, [[0, '#0f7355'], [0.35, '#0b5240'], [1, '#07261f']]);
  ctx.fillRect(0, 440, WIDTH, HEIGHT);
  // Mown stripes run away from the camera and cross in rings.
  for (let stripe = -9; stripe < 9; stripe += 2) {
    ctx.beginPath();
    ctx.moveTo(CENTRE + stripe * 58, 470);
    ctx.lineTo(CENTRE + (stripe + 1) * 58, 470);
    ctx.lineTo(CENTRE + (stripe + 1) * 210, HEIGHT);
    ctx.lineTo(CENTRE + stripe * 210, HEIGHT);
    ctx.fillStyle = 'rgb(255 255 255 / 0.04)';
    ctx.fill();
  }
  glow(ctx, CENTRE, 560, 560, [[0, 'rgb(190 255 224 / 0.24)'], [0.5, 'rgb(120 230 190 / 0.07)'], [1, 'rgb(120 230 190 / 0)']]);
  ctx.beginPath();
  ctx.ellipse(CENTRE, FIELD.y, FIELD.rx - 42, FIELD.ry - 22, 0, 0, Math.PI * 2);
  ctx.lineWidth = 2.5;
  ctx.strokeStyle = 'rgb(255 255 255 / 0.55)';
  ctx.stroke();
  // The pitch, its creases and the far stumps.
  ctx.beginPath();
  ctx.moveTo(694, 540); ctx.lineTo(746, 540); ctx.lineTo(790, 700); ctx.lineTo(650, 700);
  ctx.fillStyle = vertical(ctx, 540, 700, [[0, 'rgb(226 205 158 / 0.62)'], [1, 'rgb(190 164 112 / 0.3)']]);
  ctx.fill();
  ctx.strokeStyle = 'rgb(255 255 255 / 0.8)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(684, 553); ctx.lineTo(756, 553);
  for (const x of [714, 720, 726]) { ctx.moveTo(x, 546); ctx.lineTo(x, 524); }
  ctx.stroke();
  ctx.restore();

  // Glowing boards around the rope.
  ctx.save();
  ctx.lineWidth = 13;
  ctx.strokeStyle = '#070b14';
  ctx.beginPath();
  ctx.ellipse(CENTRE, FIELD.y, FIELD.rx, FIELD.ry + 6, 0, Math.PI, Math.PI * 2);
  ctx.stroke();
  ctx.lineWidth = 6.5;
  ctx.setLineDash([104, 7]);
  ctx.strokeStyle = mix(color, '#ffffff', 0.15);
  ctx.stroke();
  ctx.setLineDash([]);
  for (const [lineWidth, alpha] of [[18, 0.16], [32, 0.09], [52, 0.05]] as const) {
    ctx.lineWidth = lineWidth;
    ctx.strokeStyle = fade(color, alpha);
    ctx.stroke();
  }
  ctx.restore();
}

/** Beams are drawn tiny and stretched, which softens their edges without a blur filter. */
function drawBeams(ctx: Context): void {
  const shrink = 1 / 16;
  const canvas = document.createElement('canvas');
  canvas.width = WIDTH * shrink;
  canvas.height = Math.ceil(HEIGHT * shrink);
  const small = canvas.getContext('2d')!;
  small.scale(shrink, shrink);
  small.globalCompositeOperation = 'lighter';
  for (const { x, y, size } of TOWERS) {
    const lean = x < CENTRE ? 1 : -1;
    const beam = small.createLinearGradient(x, y, CENTRE + (x - CENTRE) * 0.2, 640);
    beam.addColorStop(0, fade(LIGHT, 0.17)); beam.addColorStop(0.55, fade(LIGHT, 0.05)); beam.addColorStop(1, fade(LIGHT, 0));
    small.fillStyle = beam;
    small.beginPath();
    small.moveTo(x - 24 * size, y); small.lineTo(x + 24 * size, y);
    small.lineTo(x + lean * 660, 660); small.lineTo(x + lean * 200, 720);
    small.fill();
  }
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  ctx.imageSmoothingQuality = 'high';
  ctx.drawImage(canvas, 0, 0, WIDTH, canvas.height / shrink);
  ctx.restore();
}

function drawTower(ctx: Context, { x, y, size }: (typeof TOWERS)[number]): void {
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  glow(ctx, x, y, 210 * size, [[0, fade(LIGHT, 0.62)], [0.12, fade('#cfe4ff', 0.3)], [0.45, fade('#a9cdff', 0.07)], [1, fade('#a9cdff', 0)]]);
  // Lens streak, short enough to stay clear of the line above the score.
  const reach = 150 * size ** 2;
  const streak = ctx.createLinearGradient(x - reach, 0, x + reach, 0);
  streak.addColorStop(0, fade(LIGHT, 0)); streak.addColorStop(0.5, fade(LIGHT, 0.5)); streak.addColorStop(1, fade(LIGHT, 0));
  ctx.fillStyle = streak;
  ctx.fillRect(x - reach, y - 1, reach * 2, 2);
  ctx.restore();
  for (let lamp = 0; lamp < 15; lamp += 1) {
    ctx.beginPath();
    ctx.arc(x + ((lamp % 5) - 2) * 10 * size, y + (Math.floor(lamp / 5) - 1) * 10 * size, 3.6 * size, 0, Math.PI * 2);
    ctx.fillStyle = '#ffffff';
    ctx.fill();
  }
}

/** Paints the ground at night, dressed in the batting team's colours, seen from behind the bowler's arm. */
export function drawStadium(canvas: HTMLCanvasElement, color: string, accent: string): void {
  const ctx = canvas.getContext('2d');
  const { clientWidth: width, clientHeight: height } = canvas;
  if (!ctx || width === 0) return;
  const ratio = Math.min(window.devicePixelRatio || 1, 1.5);
  canvas.width = Math.round(width * ratio);
  canvas.height = Math.round(height * ratio);
  const scale = Math.max(width / WIDTH, height / HEIGHT);
  const reach = width / scale / 2 + 10;
  ctx.setTransform(ratio * scale, 0, 0, ratio * scale, (ratio * (width - WIDTH * scale)) / 2, 0);

  ctx.fillStyle = vertical(ctx, 0, 480, [[0, '#050811'], [0.55, mix(NIGHT, color, 0.2)], [1, mix(NIGHT, color, 0.34)]]);
  ctx.fillRect(0, 0, WIDTH, HEIGHT);
  glow(ctx, CENTRE, 270, 620, [[0, fade(color, 0.34)], [0.5, fade(color, 0.1)], [1, fade(color, 0)]]);

  band(ctx, (x) => rimY(x), fieldY, vertical(ctx, 170, 500, [[0, mix('#0a101d', color, 0.08)], [1, mix('#0a101d', color, 0.2)]]));
  drawCrowd(ctx, color, accent, { left: CENTRE - reach, right: CENTRE + reach });
  drawTorches(ctx, accent);
  band(ctx, (x) => balconyY(x) - 3, (x) => balconyY(x) + 9, '#070b14');
  band(ctx, (x) => rimY(x) - 12, (x) => rimY(x) + 9, vertical(ctx, 160, 280, [[0, '#26324a'], [1, '#131b2b']]));
  const lamp = sprite([[0, fade(LIGHT, 0.95)], [0.3, fade(LIGHT, 0.35)], [1, fade(LIGHT, 0)]]);
  for (let x = 8; x < WIDTH; x += 30) ctx.drawImage(lamp, x - 9, rimY(x), 18, 18);

  drawField(ctx, color);
  drawBeams(ctx);
  TOWERS.forEach((tower) => drawTower(ctx, tower));
  // Haze over the far stand, and darkness behind the score and the team names.
  glow(ctx, CENTRE, 440, 700, [[0, fade(color, 0.16)], [1, fade(color, 0)]]);
  ctx.save();
  ctx.translate(CENTRE, 300);
  ctx.scale(1.9, 1);
  glow(ctx, 0, 0, 210, [[0, fade(NIGHT, 0.72)], [0.6, fade(NIGHT, 0.42)], [1, fade(NIGHT, 0)]]);
  ctx.restore();
  for (const x of [300, 1140]) {
    ctx.save();
    ctx.translate(x, 410);
    ctx.scale(2.1, 1);
    glow(ctx, 0, 0, 92, [[0, fade(NIGHT, 0.8)], [0.55, fade(NIGHT, 0.55)], [1, fade(NIGHT, 0)]]);
    ctx.restore();
  }
}
