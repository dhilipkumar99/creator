// Copies and resizes art from the source repos into public/. Reads them, never writes to them.
//   node tools/build_assets.mjs <DivineDungeoner> <folder with clones of dnd3d, understandingfood, prolocbrain>
import fs from 'node:fs';
import zlib from 'node:zlib';
import sharp from 'sharp';
const [dd, repos] = process.argv.slice(2);
const art = `${dd}/assets/packs/monster-art/images/`;
const looks = JSON.parse(fs.readFileSync('src/data/looks.json', 'utf8'));
const { SUBCLASSES } = await import('../src/data/classes.ts');
const mk = (d) => fs.mkdirSync(d, { recursive: true });
['looks', 'thumbs', 'spirits', 'bg', 'floor', 'data'].forEach((d) => mk(`public/${d}`));

for (const [id, l] of Object.entries(looks)) {
  let src = `${art}${l.src}.full.avif`;
  if (l.src === 'dross-brothers') {
    // cut away the second brother (contact-sheet pixels, see looks.py)
    const px = (x) => ((x + 65) / 460) * 1291, py = (y) => (y / 420) * 1178;
    const poly = [[-65, 0], [180, 0], [181, 120], [192, 150], [197, 215], [200, 300], [206, 345], [206, 362], [232, 368], [232, 420], [-65, 420]].map(([x, y]) => `${px(x)},${py(y)}`).join(' ');
    const mask = Buffer.from(`<svg width="1291" height="1178"><polygon points="${poly}" fill="#fff"/></svg>`);
    const cut = await sharp(src).ensureAlpha().composite([{ input: mask, blend: 'dest-in' }]).png().toBuffer();
    src = await sharp(cut).extract({ left: 0, top: 0, width: 833, height: 1178 }).png().toBuffer();
    await sharp(src).avif({ quality: 60 }).toFile(`public/looks/${id}.avif`);
  } else fs.copyFileSync(src, `public/looks/${id}.avif`);
  await sharp(src).resize({ height: 300 }).webp({ quality: 78 }).toFile(`public/thumbs/${id}.webp`);
}
const spirits = new Set(SUBCLASSES.flatMap((s) => [s.loom, s.pet]).filter(Boolean));
for (const s of spirits) fs.copyFileSync(`${art}${s}.card.avif`, `public/spirits/${s}.avif`);
for (const f of fs.readdirSync(`${dd}/backgrounds`)) if (/\.(jpg|png)$/.test(f)) await sharp(`${dd}/backgrounds/${f}`).resize({ width: 1600, withoutEnlargement: true }).webp({ quality: 74 }).toFile(`public/bg/${f.replace(/\.\w+$/, '').replaceAll('_', '-')}.webp`);

const content = JSON.parse(fs.readFileSync('src/data/content.json', 'utf8'));
for (const m of new Set(content.backgrounds.map((b) => b.floor))) await sharp(`${repos}/dnd3d/public/maps/${m}.jpg`).resize(256, 256, { fit: 'cover' }).jpeg({ quality: 82 }).toFile(`public/floor/${m}.jpg`);

fs.copyFileSync(`${repos}/understandingfood/public/data/body.bin`, 'public/data/body.bin');
// brain: every nth vertex of prolocbrain's cortex, cerebellum and brainstem meshes (MNI mm), Int16 x10
const pts = [];
for (const [f, step] of [['lh', 40], ['rh', 40], ['cerebellum', 24], ['brainstem', 30]]) {
  const b = zlib.gunzipSync(fs.readFileSync(`${repos}/prolocbrain/web/public/data/brain/surface-${f}.mesh.gz`));
  const n = b.readUInt32LE(4), lo = [12, 16, 20].map((o) => b.readFloatLE(o)), hi = [24, 28, 32].map((o) => b.readFloatLE(o));
  for (let i = 0; i < n; i += step) for (let d = 0; d < 3; d++) pts.push(Math.round((lo[d] + (b.readUInt16LE(36 + i * 6 + d * 2) / 65535) * (hi[d] - lo[d])) * 10));
}
fs.writeFileSync('public/data/brain.bin', Buffer.from(new Int16Array(pts).buffer));
console.log('looks', Object.keys(looks).length, 'spirits', spirits.size, 'brain points', pts.length / 3);
