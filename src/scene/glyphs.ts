import * as THREE from 'three';
import icons from '../data/icons.json';
export const ICONS = icons as Record<string, string>;
export const icon = (n: string, cls = '') => `<svg class="ic ${cls}" viewBox="0 0 512 512" aria-hidden="true"><path d="${ICONS[n] ?? ICONS['sparkles']}"/></svg>`;

const cache = new Map<string, THREE.Texture>();
function make(key: string, size: number, draw: (g: CanvasRenderingContext2D, s: number) => void) {
  let t = cache.get(key);
  if (!t) {
    const c = document.createElement('canvas'); c.width = c.height = size;
    draw(c.getContext('2d')!, size);
    t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4;
    cache.set(key, t);
  }
  return t;
}
const path = (g: CanvasRenderingContext2D, name: string, x: number, y: number, s: number) => { g.save(); g.translate(x, y); g.scale(s / 512, s / 512); g.fill(new Path2D(ICONS[name] ?? ICONS['sparkles'])); g.restore(); };

/** White particle sprite: a soft dot, simple shapes, or any icon by name. */
const RUNE: Record<string, number[][][]> = { rune: [[[24, 8], [24, 56]], [[24, 12], [44, 28], [24, 40]]], rune2: [[[32, 8], [32, 56]], [[14, 24], [32, 8], [50, 24]]], rune3: [[[18, 8], [18, 56]], [[18, 14], [44, 30]], [[18, 32], [44, 48]], [[44, 30], [44, 56]]] };
export const glyph = (name: string) => make(`g:${name}`, 64, (g, s) => {
  g.fillStyle = g.strokeStyle = '#fff'; const m = s / 2;
  if (name === 'dot' || name === 'smoke') { const r = g.createRadialGradient(m, m, 0, m, m, m); r.addColorStop(0, '#fff'); r.addColorStop(name === 'dot' ? 0.25 : 0.01, name === 'dot' ? 'rgba(255,255,255,.7)' : 'rgba(255,255,255,.5)'); r.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = r; g.fillRect(0, 0, s, s); }
  else if (name === 'petal') { g.beginPath(); g.ellipse(m, m, m * 0.35, m * 0.8, 0.5, 0, 7); g.fill(); }
  else if (name === 'ring') { g.lineWidth = 4; g.beginPath(); g.arc(m, m, m - 6, 0, 7); g.stroke(); g.beginPath(); g.arc(m - 9, m - 9, 5, 0, 7); g.fill(); }
  else if (name === 'streak') { const r = g.createLinearGradient(0, 0, s, 0); r.addColorStop(0, 'rgba(255,255,255,0)'); r.addColorStop(0.5, '#fff'); r.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = r; g.fillRect(0, m - 2, s, 4); }
  else if (name === 'star') { g.beginPath(); for (let i = 0; i < 8; i++) { const r = i % 2 ? m * 0.16 : m, a = (i * Math.PI) / 4; g.lineTo(m + Math.sin(a) * r, m - Math.cos(a) * r); } g.fill(); }
  else if (name === 'rock') { g.beginPath(); [[.2, .4], [.45, .15], [.8, .3], [.85, .65], [.5, .85], [.2, .7]].forEach(([x, y]) => g.lineTo(x * s, y * s)); g.fill(); }
  else if (name.startsWith('rune') && RUNE[name]) { g.lineWidth = 6; g.lineCap = 'round'; g.beginPath(); RUNE[name].forEach((l) => l.forEach(([x, y], k) => (k ? g.lineTo(x, y) : g.moveTo(x, y)))); g.stroke(); }
  else path(g, name, 4, 4, s - 8);
});

/** Big glowing emblem that hangs behind the hero. */
export const emblem = (name: string) => make(`e:${name}`, 512, (g, s) => {
  g.fillStyle = '#fff'; g.shadowColor = '#fff'; g.shadowBlur = 26; g.globalAlpha = 0.9; path(g, name, 128, 128, s - 256);
});

const RUNES = 'ᚠᚢᚦᚨᚱᚲᚷᚹᚺᚾᛁᛃᛇᛈᛉᛊᛏᛒᛖᛗᛚᛜᛞᛟ';
/** Rune circle, for the floor and the ring around the emblem. */
export const circle = (seed: number) => make(`c:${seed}`, 1024, (g, s) => {
  const m = s / 2; g.translate(m, m); g.strokeStyle = g.fillStyle = '#fff'; g.shadowColor = '#fff'; g.shadowBlur = 10;
  const ring = (r: number, w: number, dash: number[] = []) => { g.lineWidth = w; g.setLineDash(dash); g.beginPath(); g.arc(0, 0, r, 0, 7); g.stroke(); g.setLineDash([]); };
  ring(490, 5); ring(474, 2); ring(404, 3); ring(388, 2, [18, 10]); ring(250, 2);
  g.font = '46px serif'; g.textAlign = 'center'; g.textBaseline = 'middle';
  for (let i = 0; i < 28; i++) { g.save(); g.rotate((i / 28) * Math.PI * 2); g.fillText(RUNES[(i * 7 + seed * 5) % RUNES.length], 0, -439); g.restore(); }
  const k = 3 + (seed % 5); g.lineWidth = 2.5;
  for (let o = 0; o < 2; o++) { g.beginPath(); for (let i = 0; i <= k; i++) { const a = ((i + o * 0.5) / k) * Math.PI * 2; g.lineTo(Math.sin(a) * 388, -Math.cos(a) * 388); } g.stroke(); }
  for (let i = 0; i < k * 2; i++) { const a = (i / (k * 2)) * Math.PI * 2; g.beginPath(); g.arc(Math.sin(a) * 388, -Math.cos(a) * 388, 13, 0, 7); g.fill(); }
});

/** Coin-like medallion for a feat or spell. */
export const medal = (name: string, color: string) => make(`m:${name}:${color}`, 192, (g, s) => {
  const m = s / 2; const r = g.createRadialGradient(m, m * 0.7, 4, m, m, m);
  r.addColorStop(0, '#3a3024'); r.addColorStop(0.75, '#14100c'); r.addColorStop(1, '#000'); g.fillStyle = r; g.beginPath(); g.arc(m, m, m - 10, 0, 7); g.fill();
  g.strokeStyle = color; g.lineWidth = 7; g.stroke(); g.lineWidth = 2; g.beginPath(); g.arc(m, m, m - 22, 0, 7); g.stroke();
  g.fillStyle = color; path(g, name, 46, 46, s - 92);
});
