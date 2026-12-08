import * as THREE from 'three';
import { EffectComposer } from 'three/examples/jsm/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/examples/jsm/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/examples/jsm/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/examples/jsm/postprocessing/OutputPass.js';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import looksJson from '../data/looks.json';
import { ABILITIES, WEAPON, type Ability } from '../rules';
import * as S from './glsl';
import { circle, emblem, glyph, medal } from './glyphs';
import { buildShield, buildWeapon } from './weapons';

export interface Look { src: string; label: string; robe: boolean; fly: boolean; w: number; h: number; bones: number[] }
export const LOOKS = looksJson as Record<string, Look>;

/** Everything the stage needs to draw a hero. The stage diffs it against the last one. */
export interface Outfit {
  look: string; scale: number; tint?: string; level: number;
  c1: string; c2: string; power: number;
  emblem: string | null; fields: string[]; vein?: string; loom?: string; pet?: string; echo: boolean; bolt: boolean; hands: boolean; halo: boolean; blades: boolean;
  armor: string | null; shield: string | null; main: string | null; off: string | null;
  feats: { id: string; icon: string }[]; motes: string[]; shell: boolean;
  bg: string; floor: string;
}
/** Opacity of the class effects: magic circles, emblem and particles. The outline glow has its own AURA in glsl.ts. */
const AURA = 0.25;

export type Joint = 'head' | 'chest' | 'main' | 'off' | 'feet' | 'aura';
export const ABILITY_COLOR: Record<Ability, string> = { str: '#ff5a3c', dex: '#5be38a', con: '#ffb43c', int: '#58a8ff', wis: '#b58aff', cha: '#ff6fc0' };

const M = 0.2; // quad margin round the painting, in image heights
const H = 2.0; // a scale-1 hero's height
const VEIN: Record<string, number> = { fire: 1, scales: 2, stars: 3, runes: 4, shadow: 5, metal: 6, spores: 7 };
const ARMOR_STYLE: Record<string, number> = { padded: 0, leather: 1, 'studded-leather': 2, hide: 3, 'chain-shirt': 4, 'scale-mail': 5, breastplate: 6, 'half-plate': 7, 'ring-mail': 8, 'chain-mail': 9, splint: 10, plate: 11 };

/** particle weather: mode 0 rise 1 fall 2 orbit 3 helix 4 ground mist 5 hover */
type Emit = { mode: number; g: string; n: number; size: number; speed: number; r: number; h: number; gain?: number; spin?: number; dark?: boolean; tw?: number };
const dust: Emit = { mode: 5, g: 'dot', n: 60, size: 0.035, speed: 0.1, r: 1.3, h: 2.4, gain: 1.6 };
const FIELDS: Record<string, Emit[]> = {
  embers: [{ mode: 0, g: 'dot', n: 150, size: 0.045, speed: 0.34, r: 0.95, h: 2.5, gain: 2.6 }, { mode: 0, g: 'smoke', n: 26, size: 0.5, speed: 0.22, r: 0.6, h: 1.2, gain: 0.35 }],
  sparks: [{ mode: 0, g: 'dot', n: 70, size: 0.032, speed: 0.6, r: 1.0, h: 2.2, gain: 2.6 }, { mode: 5, g: 'star', n: 16, size: 0.1, speed: 0.2, r: 1.0, h: 2.2, gain: 1.8, tw: 1 }],
  holy: [{ mode: 0, g: 'dot', n: 100, size: 0.04, speed: 0.16, r: 1.0, h: 2.7, gain: 2.1 }, { mode: 0, g: 'star', n: 18, size: 0.12, speed: 0.12, r: 0.9, h: 2.5, gain: 1.8 }],
  notes: [{ mode: 3, g: 'musical-notes', n: 22, size: 0.17, speed: 0.09, r: 0.95, h: 2.4, gain: 1.5, spin: 0.15 }, dust],
  leaves: [{ mode: 2, g: 'maple-leaf', n: 34, size: 0.12, speed: 0.09, r: 1.0, h: 2.2, spin: 1, gain: 1 }, dust],
  petals: [{ mode: 2, g: 'petal', n: 54, size: 0.085, speed: 0.08, r: 1.0, h: 2.3, spin: 1, gain: 1.15 }, dust],
  chi: [{ mode: 3, g: 'dot', n: 170, size: 0.045, speed: 0.25, r: 0.8, h: 2.2, gain: 2 }, { mode: 2, g: 'dot', n: 60, size: 0.04, speed: 0.22, r: 0.9, h: 1.2, gain: 2 }],
  shadow: [{ mode: 4, g: 'smoke', n: 46, size: 1.0, speed: 0.12, r: 1.0, h: 1.4, dark: true }, { mode: 0, g: 'dot', n: 60, size: 0.04, speed: 0.18, r: 1.0, h: 1.9, gain: 1.8 }],
  arcane: [{ mode: 2, g: 'dot', n: 130, size: 0.045, speed: 0.16, r: 1.0, h: 2.2, gain: 2.2 }, { mode: 2, g: 'star', n: 20, size: 0.13, speed: 0.12, r: 1.0, h: 2.1, gain: 1.8 }],
  eldritch: [{ mode: 3, g: 'dot', n: 150, size: 0.05, speed: 0.15, r: 1.0, h: 2.5, gain: 2.1 }, { mode: 4, g: 'smoke', n: 26, size: 0.8, speed: 0.14, r: 1.0, h: 1.2, gain: 0.3 }],
  runes: [{ mode: 3, g: 'rune', n: 14, size: 0.14, speed: 0.07, r: 1.0, h: 2.4, gain: 1.8 }, { mode: 3, g: 'rune2', n: 14, size: 0.13, speed: 0.06, r: 1.0, h: 2.4, gain: 1.8 }, { mode: 3, g: 'rune3', n: 14, size: 0.14, speed: 0.07, r: 1.0, h: 2.4, gain: 1.8 }, dust],
  gears: [{ mode: 2, g: 'gears', n: 12, size: 0.24, speed: 0.06, r: 1.1, h: 2.0, gain: 1.1, spin: 1 }, { mode: 0, g: 'dot', n: 70, size: 0.035, speed: 0.4, r: 0.9, h: 1.9, gain: 2.2 }],
  ghosts: [{ mode: 0, g: 'smoke', n: 26, size: 0.5, speed: 0.11, r: 1.1, h: 2.5, gain: 0.5 }, { mode: 2, g: 'ghost', n: 7, size: 0.17, speed: 0.06, r: 1.15, h: 1.9, gain: 0.8 }],
  bones: [{ mode: 2, g: 'death-skull', n: 8, size: 0.24, speed: 0.07, r: 1.1, h: 1.9, gain: 0.9 }, { mode: 4, g: 'smoke', n: 30, size: 0.8, speed: 0.12, r: 1.0, h: 1.1, gain: 0.28 }],
  bubbles: [{ mode: 0, g: 'ring', n: 46, size: 0.1, speed: 0.16, r: 1.0, h: 2.5, gain: 1.4 }, dust],
  wind: [{ mode: 2, g: 'streak', n: 44, size: 0.26, speed: 0.4, r: 1.0, h: 2.2, gain: 0.6 }, dust],
  stars: [{ mode: 5, g: 'star', n: 60, size: 0.12, speed: 0.2, r: 1.5, h: 2.7, gain: 2, tw: 1 }, dust],
  spores: [{ mode: 5, g: 'dot', n: 150, size: 0.055, speed: 0.1, r: 1.1, h: 1.9, gain: 1.3 }, { mode: 4, g: 'smoke', n: 22, size: 0.7, speed: 0.1, r: 1.0, h: 1, gain: 0.25 }],
  swarm: [{ mode: 2, g: 'butterfly', n: 46, size: 0.085, speed: 0.3, r: 0.95, h: 2.1, gain: 1, spin: 1 }],
  stones: [{ mode: 5, g: 'rock', n: 26, size: 0.13, speed: 0.1, r: 1.1, h: 1.7, gain: 0.75, spin: 1 }, { mode: 0, g: 'dot', n: 60, size: 0.04, speed: 0.3, r: 0.9, h: 1.8, gain: 2.2 }],
  psi: [{ mode: 2, g: 'dot', n: 160, size: 0.04, speed: 0.24, r: 0.9, h: 2.3, gain: 2.2 }, { mode: 5, g: 'ring', n: 16, size: 0.22, speed: 0.1, r: 0.9, h: 2.1, gain: 0.9, tw: 1 }],
  sand: [{ mode: 1, g: 'dot', n: 190, size: 0.032, speed: 0.25, r: 0.9, h: 2.5, gain: 1.8 }],
  dust: [dust, { mode: 0, g: 'dot', n: 60, size: 0.03, speed: 0.14, r: 1.2, h: 1.6, gain: 1.4 }],
  feathers: [{ mode: 1, g: 'feather', n: 24, size: 0.15, speed: 0.09, r: 1.1, h: 2.7, gain: 1.1, spin: 1 }, { mode: 0, g: 'dot', n: 70, size: 0.04, speed: 0.16, r: 1.0, h: 2.6, gain: 2 }],
  coins: [{ mode: 1, g: 'coins', n: 18, size: 0.13, speed: 0.14, r: 0.9, h: 2.4, gain: 1.1, spin: 1 }, dust],
};

const loader = new THREE.TextureLoader();
const BASE = import.meta.env.BASE_URL;
/** Static hosts hiccup; try a few times before giving up. */
const retry = async <T>(f: () => Promise<T>, n = 3): Promise<T> => { try { return await f(); } catch (e) { if (!n) throw e; await new Promise((r) => setTimeout(r, 500 * (4 - n))); return retry(f, n - 1); } };
const tex = (url: string) => retry(() => new Promise<THREE.Texture>((res, rej) => loader.load(BASE + url, (t) => { t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; res(t); }, undefined, rej)));
const loadImage = (url: string) => retry(() => new Promise<HTMLImageElement>((res, rej) => { const i = new Image(); i.onload = () => res(i); i.onerror = rej; i.src = BASE + url; }));
const col = (c: string) => new THREE.Color(c);
const rnd = (a: number, b: number) => a + Math.random() * (b - a);
const ease = (t: number) => t * t * (3 - 2 * t);
const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;

function dispose(o: THREE.Object3D) {
  o.removeFromParent();
  o.traverse((m) => { const x = m as THREE.Mesh; x.geometry?.dispose?.(); const mt = x.material as THREE.ShaderMaterial | undefined; if (mt?.isShaderMaterial) mt.dispose(); });
}

/** Distance to the silhouette, outside (r) and inside (g), over the padded quad. Two-pass chamfer, plenty at this size. */
function silhouette(img: HTMLImageElement, aspect: number) {
  const h = 168, w = Math.round((h * (aspect + 2 * M)) / (1 + 2 * M)), px = h / (1 + 2 * M);
  const c = document.createElement('canvas'); c.width = w; c.height = h;
  const g = c.getContext('2d', { willReadFrequently: true })!;
  g.drawImage(img, M * px, M * px, aspect * px, px);
  const d = g.getImageData(0, 0, w, h).data, INF = 1e6;
  const run = (inside: boolean) => {
    const f = new Float32Array(w * h);
    for (let i = 0; i < f.length; i++) f[i] = d[i * 4 + 3] > 110 === inside ? INF : 0;
    const at = (x: number, y: number) => (x < 0 || y < 0 || x >= w || y >= h ? INF : f[y * w + x]);
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) f[y * w + x] = Math.min(at(x, y), at(x - 1, y) + 1, at(x, y - 1) + 1, at(x - 1, y - 1) + 1.414, at(x + 1, y - 1) + 1.414);
    for (let y = h - 1; y >= 0; y--) for (let x = w - 1; x >= 0; x--) f[y * w + x] = Math.min(at(x, y), at(x + 1, y) + 1, at(x, y + 1) + 1, at(x + 1, y + 1) + 1.414, at(x - 1, y + 1) + 1.414);
    return f;
  };
  // run(inside): distance, for pixels on that side, to the nearest pixel of the other side
  const inD = run(true), outD = run(false);
  const out = new Uint8Array(w * h * 4);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const i = y * w + x, o = ((h - 1 - y) * w + x) * 4;
    out[o] = Math.min(255, (outD[i] / px / 0.25) * 255); out[o + 1] = Math.min(255, (inD[i] / px / 0.14) * 255); out[o + 3] = 255;
  }
  const t = new THREE.DataTexture(out, w, h); t.minFilter = t.magFilter = THREE.LinearFilter; t.needsUpdate = true;
  return t;
}

export class Stage {
  readonly renderer: THREE.WebGLRenderer;
  private scene = new THREE.Scene();
  private cam = new THREE.PerspectiveCamera(28, 1, 0.1, 60);
  private composer: EffectComposer; private bloom: UnrealBloomPass;
  private timer = new THREE.Timer(); private t = 0;
  private uTime = { value: 0 }; private uScale = { value: 800 }; private uPR = { value: 1 };
  private c1 = { value: col('#e0b64a') }; private c2 = { value: col('#fff0c0') };
  private c1To = col('#e0b64a'); private c2To = col('#fff0c0');

  private hero = new THREE.Group();   // the figure and all that hangs on its body
  private around = new THREE.Group(); // effects centred on the plate
  private fig!: THREE.Mesh; private figMat!: THREE.ShaderMaterial; private figDepth?: THREE.Mesh;
  private armorRT = new THREE.WebGLRenderTarget(4, 4, { type: THREE.HalfFloatType });
  private armorMat!: THREE.ShaderMaterial; private quad!: THREE.Mesh; private quadScene = new THREE.Scene(); private quadCam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
  private last: Outfit | null = null; private look: Look | null = null; private aspect = 0.6; private h = H;
  private token = 0; private heroBusy: Promise<void> = Promise.resolve();
  private want: Outfit | null = null;

  private tweens: { t0: number; d: number; f: (k: number) => void; done?: () => void }[] = [];
  private slot: Record<string, THREE.Object3D | undefined> = {};
  private slotTick: Record<string, ((t: number, dt: number) => void) | undefined> = {};
  private holo?: THREE.Group; private holoMat?: THREE.ShaderMaterial; private holoOn = 0; private holoTo = 0;
  private backdrop: THREE.Mesh; private bgToken = 0;
  private yaw = 0; private pitch = 0; private yawTo = 0; private pitchTo = 0; private drag: { x: number; y: number; yaw: number } | null = null;
  private px = 0; private py = 0; private zoom = 1; private zoomTo = 1; private focusY = 1; private focusYTo = 1; private userZoom = 1;
  private inset = { l: 0, r: 0, t: 0, b: 0 };
  private slow = 0; private slowFrames = 0; private hidden = false;

  onFrame?: (project: (j: Joint) => { x: number; y: number }) => void;
  onHeroClick?: () => void;

  constructor(private host: HTMLElement) {
    this.renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
    this.renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
    this.renderer.toneMapping = THREE.NoToneMapping;
    this.renderer.setClearColor(0x0a0909, 1);
    host.appendChild(this.renderer.domElement);
    const pm = new THREE.PMREMGenerator(this.renderer);
    this.scene.environment = pm.fromScene(new RoomEnvironment(), 0.04).texture;
    this.scene.environmentIntensity = 0.5;
    const key = new THREE.DirectionalLight('#ffe9c8', 1.5); key.position.set(-2, 3, 4); this.scene.add(key);
    this.composer = new EffectComposer(this.renderer, new THREE.WebGLRenderTarget(1, 1, { type: THREE.HalfFloatType, samples: 4 }));
    this.composer.addPass(new RenderPass(this.scene, this.cam));
    this.bloom = new UnrealBloomPass(new THREE.Vector2(1, 1), 0.55, 0.55, 0.92);
    this.composer.addPass(this.bloom); this.composer.addPass(new OutputPass());

    this.backdrop = this.makeBackdrop();
    this.scene.add(this.around, this.hero);
    this.makePlate(); this.makeFigure();

    const el = this.renderer.domElement;
    el.style.touchAction = 'pan-y';
    let moved = 0;
    el.addEventListener('pointerdown', (e) => { this.drag = { x: e.clientX, y: e.clientY, yaw: this.yawTo }; moved = 0; el.setPointerCapture(e.pointerId); });
    el.addEventListener('pointermove', (e) => {
      const r = el.getBoundingClientRect(); this.px = ((e.clientX - r.left) / r.width) * 2 - 1; this.py = ((e.clientY - r.top) / r.height) * 2 - 1;
      if (!this.drag) return;
      moved = Math.max(moved, Math.hypot(e.clientX - this.drag.x, e.clientY - this.drag.y));
      this.yawTo = THREE.MathUtils.clamp(this.drag.yaw - (e.clientX - this.drag.x) * 0.004, -0.75, 0.75);
      this.pitchTo = THREE.MathUtils.clamp((e.clientY - this.drag.y) * 0.0025, -0.12, 0.4);
    });
    const up = () => { if (this.drag && moved < 6) this.onHeroClick?.(); this.drag = null; this.yawTo *= 0.3; this.pitchTo = 0; };
    el.addEventListener('pointerup', up); el.addEventListener('pointercancel', () => { this.drag = null; });
    el.addEventListener('wheel', (e) => { e.preventDefault(); this.userZoom = THREE.MathUtils.clamp(this.userZoom * Math.exp(-e.deltaY * 0.001), 0.7, 2.2); }, { passive: false });
    new ResizeObserver(() => this.resize()).observe(host);
    document.addEventListener('visibilitychange', () => { this.hidden = document.hidden; });
    this.resize();
    this.renderer.setAnimationLoop(() => this.tick());
  }

  // ── public ────────────────────────────────────────────────────

  /** Pixels covered by panels on each side: the hero stands in what is left. */
  setInset(l: number, r: number, t: number, b: number) { this.inset = { l, r, t, b }; this.resize(); }
  /** Camera for a step: how close, and at what height (0 feet to 1 head). */
  focus(zoom: number, y: number) { this.zoomTo = zoom; this.focusYTo = y; this.userZoom = 1; }

  dress(o: Outfit) { this.want = o; this.heroBusy = this.heroBusy.then(() => this.apply()).catch((e) => { console.error(e); this.last = null; this.hero.position.y = 0; }); return this.heroBusy; }

  async showHologram(on: boolean) {
    this.holoTo = on ? 1 : 0;
    if (on && !this.holo) await this.makeHologram().catch((e) => console.error(e));
  }
  setScores(s: Record<Ability, number>, focus: Ability | null) {
    this.holoScores = { s, focus };
    if (!this.holoMat) return;
    ABILITIES.forEach((a, i) => (this.holoMat!.uniforms.uScore.value[i] = THREE.MathUtils.clamp((s[a] - 6) / 14, 0.05, 1.05)));
    this.holoMat.uniforms.uFocus.value = focus ? ABILITIES.indexOf(focus) : -1;
  }
  private holoScores: { s: Record<Ability, number>; focus: Ability | null } | null = null;

  /** MonsterStage's trick: sink into the plate, or rise out of it. */
  private sunk = false;
  toggleSink() { this.sunk = !this.sunk; const from = this.hero.position.y, to = this.sunk ? -this.h * 0.72 : 0; this.tween(0.55, (k) => (this.hero.position.y = from + (to - from) * ease(k))); }

  /** A stream of motes from the menu into the body, then a flash: something was gained. */
  pulse(where: Joint, color?: string) {
    const to = this.joint(where), from = new THREE.Vector3(-1.9, 1.2, 1.2), n = reduced ? 60 : 260, seed = new Float32Array(n * 4).map(() => Math.random());
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(n * 3), 3)); g.setAttribute('aSeed', new THREE.BufferAttribute(seed, 4));
    const c = col(color ?? `#${this.c1To.getHexString()}`);
    const m = new THREE.ShaderMaterial({ vertexShader: S.burstVert, fragmentShader: S.dotFrag, transparent: true, depthWrite: false, depthTest: false, blending: THREE.AdditiveBlending, uniforms: { uT: { value: 0 }, uSize: { value: 0.07 }, uScale: this.uScale, uPR: this.uPR, uFrom: { value: from }, uTo: { value: to }, uC1: { value: c }, uC2: { value: this.c2.value.clone() } } });
    const p = new THREE.Points(g, m); p.frustumCulled = false; p.renderOrder = 40; this.scene.add(p);
    this.tween(1.25, (k) => (m.uniforms.uT.value = k), () => dispose(p));
    this.tween(0.9, (k) => (this.figMat.uniforms.uFlash.value = k < 0.5 ? 0 : Math.sin((k - 0.5) * 2 * Math.PI) ** 2 * 0.8));
  }

  async snapshot(): Promise<Blob | null> {
    this.composer.render();
    return new Promise((r) => this.renderer.domElement.toBlob(r, 'image/png'));
  }

  // ── dressing ──────────────────────────────────────────────────

  private async apply() {
    const o = this.want!, p = this.last;
    if (o === p) return;
    const changed = (k: keyof Outfit) => !p || JSON.stringify(p[k]) !== JSON.stringify(o[k]);
    this.last = o;
    this.c1To.set(o.c1); this.c2To.set(o.c2);
    const newHero = changed('look') || changed('scale') || changed('tint');
    if (newHero) await this.setLook(o);
    this.auraTo = o.power;
    this.figMat.uniforms.uVein.value = o.vein ? VEIN[o.vein] ?? 0 : 0;
    if (newHero || changed('armor') || changed('c1')) this.setArmor(o, !newHero && changed('armor'));
    if (newHero || changed('main')) this.setArm('main', o.main, 'A');
    if (newHero || changed('off') || changed('shield') || changed('c1')) { this.setArm('off', o.off, o.shield ? 'back' : 'B'); this.setShield(o); }
    if (newHero || changed('emblem') || changed('level')) this.setEmblem(o);
    if (changed('fields') || newHero) this.setFields(o);
    if (newHero || changed('loom')) await this.setLoom(o);
    if (newHero || changed('pet')) await this.setPet(o);
    if (newHero || changed('echo')) this.setEcho(o);
    if (newHero || changed('bolt')) this.setBolts(o);
    if (newHero || changed('hands')) this.setHands(o);
    if (newHero || changed('halo')) this.setHalo(o);
    if (newHero || changed('blades')) this.setBlades(o);
    if (newHero || changed('feats')) this.setFeats(o);
    if (newHero || changed('motes')) this.setMotes(o);
    if (changed('floor')) this.setFloor(o.floor).catch(console.error);
    if (changed('bg')) this.setBackdrop(o.bg).catch(console.error);
  }

  private put(k: string, o?: THREE.Object3D, tick?: (t: number, dt: number) => void, parent: THREE.Object3D = this.around) {
    if (this.slot[k]) dispose(this.slot[k]!);
    this.slot[k] = o; this.slotTick[k] = tick; if (o) parent.add(o);
  }

  private async setLook(o: Outfit) {
    const token = ++this.token, look = LOOKS[o.look];
    const loading = Promise.all([tex(`looks/${o.look}.avif`), loadImage(`looks/${o.look}.avif`)]);
    if (this.look) { const y0 = this.hero.position.y; await this.tweenP(0.32, (k) => { this.hero.position.y = y0 - this.h * 1.1 * k * k; }); }
    const [map, img] = await loading;
    if (token !== this.token) return;
    map.generateMipmaps = true; map.minFilter = THREE.LinearMipmapLinearFilter;
    this.look = look; this.aspect = look.w / look.h; this.h = H * o.scale; this.sunk = false;
    this.hero.scale.setScalar(1); this.hero.position.y = 0;
    const u = this.figMat.uniforms;
    (u.uMap.value as THREE.Texture | null)?.dispose(); (u.uSdf.value as THREE.Texture | null)?.dispose();
    u.uMap.value = map; u.uSdf.value = silhouette(img, this.aspect); u.uAspect.value = this.aspect; u.uFly.value = look.fly ? 1 : 0;
    u.uTint.value.set(o.tint ?? '#ffffff'); u.uTintAmt.value = o.tint ? 0.6 : 0;
    const geo = new THREE.PlaneGeometry(this.h * (this.aspect + 2 * M), this.h * (1 + 2 * M), 48, 72); geo.translate(0, this.h * 0.5, 0);
    this.fig.geometry.dispose(); this.fig.geometry = geo;
    this.depthTwin(map, look);
    if (o.shell) { const sh = new THREE.Mesh(new THREE.SphereGeometry(this.h * 0.26, 24, 16), new THREE.MeshStandardMaterial({ color: '#4d5a34', roughness: 0.8, flatShading: true })); sh.scale.set(1, 1.25, 0.4); sh.position.set(this.bone(13)[0], this.bone(13)[1], -0.2); this.put('shell', sh, undefined, this.hero); } else this.put('shell');
    u.uReveal.value = 0;
    this.assemble(img);
    this.tween(reduced ? 0.01 : 1.25, (k) => (u.uReveal.value = k));
  }

  /** The new hero flies together from a helix of its own painted pixels. */
  private assemble(img: HTMLImageElement) {
    if (reduced) return;
    const h = 150, w = Math.max(8, Math.round(h * this.aspect)), c = document.createElement('canvas'); c.width = w; c.height = h;
    const g = c.getContext('2d', { willReadFrequently: true })!; g.drawImage(img, 0, 0, w, h);
    const d = g.getImageData(0, 0, w, h).data, pos: number[] = [], st: number[] = [], cs: number[] = [], rs: number[] = [], k = new THREE.Color();
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
      const i = (y * w + x) * 4; if (d[i + 3] < 150) continue;
      pos.push((x / w - 0.5) * this.aspect * this.h, (1 - y / h) * this.h, 0.06);
      const a = Math.random() * 6.28, r = rnd(0.8, 2.4); st.push(Math.cos(a) * r, rnd(-0.1, 2.6), Math.sin(a) * r);
      k.setRGB(d[i] / 255, d[i + 1] / 255, d[i + 2] / 255, THREE.SRGBColorSpace).lerp(this.c1.value, 0.15).multiplyScalar(1.3); cs.push(k.r, k.g, k.b); rs.push(Math.random());
    }
    const geo = new THREE.BufferGeometry();
    for (const [n, a, s] of [['position', pos, 3], ['aStart', st, 3], ['aCol', cs, 3], ['aRand', rs, 1]] as const) geo.setAttribute(n, new THREE.Float32BufferAttribute(a, s));
    const m = new THREE.ShaderMaterial({ vertexShader: S.cloudVert, fragmentShader: S.dotFrag, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, uniforms: { uT: { value: 0 }, uSize: { value: 0.022 }, uScale: this.uScale, uPR: this.uPR } });
    const p = new THREE.Points(geo, m); p.frustumCulled = false; p.renderOrder = 20;
    this.put('assemble', p, undefined, this.hero);
    this.tween(1.6, (q) => (m.uniforms.uT.value = q * 1.35), () => { if (this.slot.assemble === p) this.put('assemble'); });
  }

  /** An invisible twin that writes depth, so motes pass behind the painting as well as in front. */
  private depthTwin(map: THREE.Texture, look: Look) {
    if (this.figDepth) { dispose(this.figDepth); (this.figDepth.material as THREE.Material).dispose(); }
    const g = new THREE.PlaneGeometry(this.h * this.aspect, this.h); g.translate(0, this.h / 2 + (look.fly ? 0.1 : 0), 0);
    this.figDepth = new THREE.Mesh(g, new THREE.MeshBasicMaterial({ map, alphaTest: 0.6, colorWrite: false }));
    this.figDepth.renderOrder = 9; this.hero.add(this.figDepth);
  }

  /** skeleton joint in hero space; 13 = chest */
  private bone(i: number): [number, number] {
    const b = this.look!.bones, at = (k: number): [number, number] => [(b[k * 2] - 0.5) * this.aspect * this.h, (1 - b[k * 2 + 1]) * this.h + (this.look!.fly ? 0.1 : 0)];
    if (i < 13) return at(i);
    const [a, c, d, e] = [at(1), at(4), at(7), at(10)];
    return [(a[0] + c[0]) * 0.35 + (d[0] + e[0]) * 0.15, (a[1] + c[1]) * 0.35 + (d[1] + e[1]) * 0.15];
  }
  private joint(j: Joint): THREE.Vector3 {
    if (!this.look) return new THREE.Vector3(0, 1, 0.1);
    const [x, y] = j === 'head' ? this.bone(0) : j === 'main' ? this.bone(3) : j === 'off' ? this.bone(6) : j === 'feet' ? [0, 0.05] : j === 'aura' ? [0, this.h * 0.55] : this.bone(13);
    return new THREE.Vector3(x, y, 0.15);
  }

  private setArmor(o: Outfit, animate: boolean) {
    const u = this.figMat.uniforms, look = this.look!;
    if (!o.armor) { if (animate) { const a = u.uArmor.value; this.tween(0.5, (k) => (u.uArmor.value = a * (1 - k))); } else u.uArmor.value = 0; return; }
    const ph = Math.min(1500, look.h * 1.4);
    this.armorRT.setSize(Math.round((ph * (this.aspect + 2 * M)) / (1 + 2 * M)), Math.round(ph));
    const a = this.armorMat.uniforms;
    a.uMap.value = u.uMap.value; a.uAspect.value = this.aspect; a.uRobe.value = look.robe ? 1 : 0; a.uStyle.value = ARMOR_STYLE[o.armor];
    a.uTrim.value.set('#d9a93c').lerp(col(o.c1), 0.25);
    a.uB.value = Array.from({ length: 13 }, (_, i) => new THREE.Vector2(look.bones[i * 2] * this.aspect, look.bones[i * 2 + 1]));
    this.renderer.setRenderTarget(this.armorRT); this.renderer.clear(); this.renderer.render(this.quadScene, this.quadCam); this.renderer.setRenderTarget(null);
    if (animate && !reduced) { u.uArmor.value = 0; this.tween(1.15, (k) => (u.uArmor.value = k)); } else u.uArmor.value = 1;
  }

  private setArm(key: 'main' | 'off', id: string | null, side: 'A' | 'B' | 'back') {
    if (!id || !WEAPON[id]) return this.put(key);
    const w = WEAPON[id], g = buildWeapon(w), box = new THREE.Box3().setFromObject(g), pivot = new THREE.Group(), s = 0.62 + 0.38 * (this.h / H);
    const spin = new THREE.Group(); spin.add(g); pivot.add(spin);
    const bone = this.bone(side === 'A' ? 3 : 6), tall = box.max.y - box.min.y;
    g.position.y = tall > 1.05 ? -(box.max.y + box.min.y) / 2 : 0;
    let x = bone[0] + (side === 'A' ? -0.13 : 0.13), y = Math.max(bone[1], tall > 1.05 ? tall * 0.5 * s + 0.05 : 0.3), z = 0.22, rot = side === 'A' ? 0.2 : -0.2;
    if (side === 'A') x = Math.min(x, -0.34 * s); else x = Math.max(x, 0.34 * s);
    if (tall > 1.05) { x = side === 'A' ? Math.min(x, -0.56 * s) : Math.max(x, 0.56 * s); rot *= 0.45; y = Math.max(y, 0.95 * s); }
    if (side === 'back') { const c = this.bone(13); x = c[0] + 0.1; y = c[1]; z = -0.22; rot = -0.7; g.position.y = -(box.max.y + box.min.y) / 2; }
    pivot.position.set(x, y, z); pivot.scale.setScalar(s);
    pivot.traverse((m) => { m.renderOrder = side === 'back' ? 5 : 14; });
    const glow = new THREE.Sprite(new THREE.SpriteMaterial({ map: glyph('dot'), color: this.c1.value.clone().multiplyScalar(0.9), transparent: true, opacity: 0.3, depthWrite: false, blending: THREE.AdditiveBlending })); glow.scale.set(0.42, Math.max(0.5, tall * 1.05), 1); glow.position.y = g.position.y + (box.max.y + box.min.y) / 2; glow.position.z = -0.1; glow.renderOrder = 8; pivot.add(glow);
    const born = this.t;
    this.put(key, pivot, (t) => {
      const k = Math.min(1, (t - born) / 0.8), e = 1 - (1 - k) ** 3;
      pivot.scale.setScalar(s * (0.2 + 0.8 * e)); spin.rotation.y = (1 - e) * 9 + (side === 'back' ? 0.2 : Math.sin(t * 0.7 + x) * 0.35); pivot.rotation.z = rot + Math.sin(t * 0.9 + x * 3) * 0.03;
      pivot.position.y = y + Math.sin(t * 1.4 + x * 4) * 0.022; (glow.material as THREE.SpriteMaterial).color.copy(this.c1.value).multiplyScalar(0.45 + (1 - e) * 2);
    }, this.hero);
  }

  private setShield(o: Outfit) {
    if (!o.shield) return this.put('shield');
    const g = buildShield(o.shield, o.c1), [bx, by] = this.bone(6), s = 0.78 * (0.6 + 0.4 * (this.h / H)), born = this.t, fresh = !this.slot.shield;
    g.traverse((m) => { m.renderOrder = 15; });
    const x = Math.max(bx + 0.06, 0.26), y = Math.max(by - 0.02, 0.45);
    this.put('shield', g, (t) => { const k = fresh ? Math.min(1, (t - born) / 0.8) : 1, e = 1 - (1 - k) ** 3; g.scale.setScalar(s * e + 0.001); g.position.set(x, y + Math.sin(t * 1.2 + 2) * 0.018, 0.34); g.rotation.set(0, -0.32 + (1 - e) * 6 + Math.sin(t * 0.8) * 0.08, -0.05); }, this.hero);
  }

  // ── class and subclass ────────────────────────────────────────

  private sprite(map: THREE.Texture, size: number, gain = 1, additive = true) {
    const m = new THREE.MeshBasicMaterial({ map, transparent: true, depthWrite: false, blending: additive ? THREE.AdditiveBlending : THREE.NormalBlending, opacity: 0 });
    const o = new THREE.Mesh(new THREE.PlaneGeometry(size, size), m); o.userData.gain = gain; return o;
  }

  private setEmblem(o: Outfit) {
    // floor circle: one lit pip per level
    const pips = new THREE.Group();
    for (let i = 0; i < 20; i++) { const a = Math.PI / 2 + ((i - 9.5) / 20) * Math.PI * 1.25, on = i < o.level; const p = this.sprite(glyph('dot'), on ? 0.13 : 0.06); p.position.set(-Math.cos(a) * 1.32, 0.03, Math.sin(a) * 1.32); p.rotation.x = -Math.PI / 2; (p.material as THREE.MeshBasicMaterial).opacity = on ? 1 : 0.35; pips.add(p); }
    this.put('pips', pips, () => pips.children.forEach((c) => ((c as THREE.Mesh).material as THREE.MeshBasicMaterial).color.copy(this.c1.value).multiplyScalar(1.6)));
    if (!o.emblem) return this.put('emblem');
    const g = new THREE.Group(), seed = [...o.emblem].reduce((a, c) => a + c.charCodeAt(0), 0) % 11, y = Math.max(0.95, this.h * 0.56);
    const ring = this.sprite(circle(seed), 2.35), ic = this.sprite(emblem(o.emblem), 2.5), fl = this.sprite(circle((seed + 4) % 11), 2.9);
    ring.position.set(0, y, -0.62); ic.position.set(0, y + 0.12, -0.6); fl.rotation.x = -Math.PI / 2; fl.position.y = 0.025;
    [ring, ic, fl].forEach((m) => (m.renderOrder = 2)); g.add(ring, ic, fl);
    const born = this.t, p = o.power;
    this.put('emblem', g, (t) => {
      const k = ease(Math.min(1, (t - born) / 1.1)); ring.rotation.z = t * 0.06 + (1 - k) * 2; fl.rotation.z = -t * 0.09;
      const pulse = 0.85 + 0.15 * Math.sin(t * 1.6);
      ([[ring, 0.34 + p * 0.2, this.c1.value], [ic, 0.15 + p * 0.16, this.c2.value], [fl, 0.5, this.c1.value]] as const).forEach(([m, a, c]) => { const mt = m.material as THREE.MeshBasicMaterial; mt.opacity = a * k * pulse * AURA; mt.color.copy(c).multiplyScalar(1.15); });
      ring.scale.setScalar(0.6 + 0.4 * k); ic.scale.setScalar(1.35 - 0.35 * k);
    });
  }

  private setFields(o: Outfit) {
    const g = new THREE.Group(), emits = o.fields.flatMap((f, fi) => (FIELDS[f] ?? []).map((e) => ({ e, fi }))).slice(0, 4);
    for (const { e, fi } of emits) {
      const n = Math.round(e.n * (reduced ? 0.35 : 1) * (fi ? 0.6 : 1)), geo = new THREE.BufferGeometry();
      geo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(n * 3), 3)); geo.setAttribute('aSeed', new THREE.BufferAttribute(new Float32Array(n * 4).map(() => Math.random()), 4));
      const m = new THREE.ShaderMaterial({ vertexShader: S.fieldVert, fragmentShader: S.fieldFrag, transparent: true, depthWrite: false, blending: e.dark ? THREE.NormalBlending : THREE.AdditiveBlending,
        uniforms: { uTime: this.uTime, uScale: this.uScale, uPR: this.uPR, uSize: { value: e.size }, uSpeed: { value: e.speed }, uR: { value: e.r }, uH: { value: e.h * Math.max(0.7, this.h / H) }, uMode: { value: e.mode }, uGlyph: { value: glyph(e.g) }, uGain: { value: e.gain ?? 1 }, uSpin: { value: e.spin ?? 0 }, uTw: { value: e.tw ?? 0 }, uOn: { value: 0 }, uC1: e.dark ? { value: col('#05030c') } : this.c1, uC2: e.dark ? { value: col('#1a1030') } : this.c2 } });
      const p = new THREE.Points(geo, m); p.frustumCulled = false; p.renderOrder = 18; p.userData.max = AURA * (e.dark ? 0.55 : 0.85) * (0.55 + 0.45 * o.power); g.add(p);
    }
    const born = this.t;
    this.put('fields', g, (t) => g.children.forEach((p) => ((p as THREE.Points<THREE.BufferGeometry, THREE.ShaderMaterial>).material.uniforms.uOn.value = Math.min(1, (t - born) / 1.2) * p.userData.max)));
  }

  private async spirit(slug: string, height: number, solid: number, alpha: number) {
    const map = await tex(`spirits/${slug}.avif`), im = map.image as HTMLImageElement, a = im.width / im.height;
    const g = new THREE.PlaneGeometry(height * a, height, 12, 24); g.translate(0, height / 2, 0);
    const m = new THREE.ShaderMaterial({ vertexShader: S.spiritVert, fragmentShader: S.spiritFrag, transparent: true, depthWrite: false, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor, uniforms: { uMap: { value: map }, uC1: this.c1, uC2: this.c2, uTime: this.uTime, uA: { value: alpha }, uSolid: { value: solid }, uRise: { value: 0 }, uSway: { value: solid ? 0.006 : 0.05 } } });
    const mesh = new THREE.Mesh(g, m); this.tween(1.6, (k) => (m.uniforms.uRise.value = k)); mesh.userData.a = a; return mesh;
  }
  private async setLoom(o: Outfit) {
    this.put('loom'); if (!o.loom) return;
    const s = await this.spirit(o.loom, 2.55, 0, 0.9); if (s.userData.a > 1.05) s.scale.setScalar(1.05 / s.userData.a + 0.12);
    s.position.set(0, 0.12, -1.15); s.renderOrder = 3;
    this.put('loom', s, (t) => { s.position.y = 0.12 + Math.sin(t * 0.6) * 0.05; });
  }
  private async setPet(o: Outfit) {
    this.put('pet'); if (!o.pet) return;
    const wide = await this.spirit(o.pet, 1.05, 1, 1); if (wide.userData.a > 1.1) wide.scale.setScalar(1.1 / wide.userData.a + 0.1);
    wide.position.set(0.98, 0.0, 0.1); wide.renderOrder = 11; this.put('pet', wide);
  }
  private setEcho(o: Outfit) {
    if (!o.echo) return this.put('echo');
    const g = new THREE.Group(), map = this.figMat.uniforms.uMap.value;
    [-1, 1].forEach((s) => {
      const geo = new THREE.PlaneGeometry(this.h * this.aspect, this.h, 8, 20); geo.translate(0, this.h / 2, 0);
      const m = new THREE.ShaderMaterial({ vertexShader: S.spiritVert, fragmentShader: S.spiritFrag, transparent: true, depthWrite: false, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor, uniforms: { uMap: { value: map }, uC1: this.c1, uC2: this.c2, uTime: this.uTime, uA: { value: 0.62 }, uSolid: { value: 0 }, uRise: { value: 1 }, uSway: { value: 0.04 } } });
      const e = new THREE.Mesh(geo, m); e.userData.s = s; e.renderOrder = 4; g.add(e);
    });
    const born = this.t;
    this.put('echo', g, (t) => { const k = ease(Math.min(1, (t - born) / 1)); g.children.forEach((e) => { const s = e.userData.s; e.position.set(s * (0.46 + 0.05 * Math.sin(t + s)) * k, 0, -0.34); e.rotation.y = -s * 0.2; }); });
  }
  private setBolts(o: Outfit) {
    if (!o.bolt || reduced) return this.put('bolt');
    const n = 5, seg = 12, pos = new Float32Array(n * seg * 6), g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    const m = new THREE.LineBasicMaterial({ color: '#fff', transparent: true, blending: THREE.AdditiveBlending, depthWrite: false }), l = new THREE.LineSegments(g, m); l.frustumCulled = false; l.renderOrder = 22;
    let next = 0;
    this.put('bolt', l, (t) => {
      m.color.copy(this.c2.value).multiplyScalar(4); m.opacity = Math.max(0, 1 - (t - next + 0.35) * 2.2);
      if (t < next) return; next = t + rnd(0.12, 0.6);
      for (let b = 0; b < n; b++) {
        const a = rnd(0, 6.28), A = new THREE.Vector3(Math.cos(a) * rnd(0.7, 1.2), rnd(1.4, 2.6), Math.sin(a) * 0.6), B = b % 2 ? new THREE.Vector3(Math.cos(a) * 0.9, 0.02, Math.sin(a) * 0.9) : this.joint(b ? 'main' : 'chest'); let p = A.clone();
        for (let s = 0; s < seg; s++) { const q = A.clone().lerp(B, (s + 1) / seg); if (s < seg - 1) q.add(new THREE.Vector3(rnd(-1, 1), rnd(-1, 1), rnd(-1, 1)).multiplyScalar(0.09)); pos.set([p.x, p.y, p.z, q.x, q.y, q.z], (b * seg + s) * 6); p = q; }
      }
      g.attributes.position.needsUpdate = true;
    });
  }
  private setHands(o: Outfit) {
    if (!o.hands) return this.put('hands');
    const g = new THREE.Group();
    [3, 6].forEach((b) => { const [x, y] = this.bone(b); const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: glyph('dot'), transparent: true, depthWrite: false, blending: THREE.AdditiveBlending })); s.position.set(x, y + 0.02, 0.3); s.renderOrder = 16; g.add(s); const r = new THREE.Sprite(new THREE.SpriteMaterial({ map: circle(b), transparent: true, depthWrite: false, blending: THREE.AdditiveBlending })); r.position.copy(s.position); r.renderOrder = 16; g.add(r); });
    this.put('hands', g, (t) => g.children.forEach((c, i) => { const m = (c as THREE.Sprite).material as THREE.SpriteMaterial; m.color.copy(i % 2 ? this.c1.value : this.c2.value).multiplyScalar(i % 2 ? 1.2 : 1.3); m.opacity = i % 2 ? 0.55 : 0.35; m.rotation = t * (i > 1 ? 0.8 : -0.8); c.scale.setScalar((i % 2 ? 0.3 : 0.22) * (1 + 0.1 * Math.sin(t * 3 + i))); }), this.hero);
  }
  private setHalo(o: Outfit) {
    if (!o.halo) return this.put('halo');
    const [x, y] = this.bone(0), r = 0.2 * (0.6 + 0.4 * (this.h / H)), m = new THREE.MeshBasicMaterial({ transparent: true, opacity: 0.9 }), h = new THREE.Mesh(new THREE.TorusGeometry(r, 0.008, 10, 60), m); h.renderOrder = 4;
    const rays = this.sprite(circle(2), r * 3.4); rays.position.set(x, y, -0.13); rays.renderOrder = 4; const g = new THREE.Group(); g.add(h, rays);
    this.put('halo', g, (t) => { h.position.set(x, y + r * 0.2, -0.12); m.color.copy(this.c2.value).multiplyScalar(1.9); rays.rotation.z = t * 0.15; const rm = rays.material as THREE.MeshBasicMaterial; rm.color.copy(this.c1.value).multiplyScalar(1.3); rm.opacity = 0.6; }, this.hero);
  }
  private setBlades(o: Outfit) {
    if (!o.blades) return this.put('blades');
    const g = new THREE.Group(), m = new THREE.MeshBasicMaterial({ transparent: true, opacity: 0.75, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide });
    for (let i = 0; i < 6; i++) { const s = new THREE.Shape([[0, 0.3], [0.03, 0.2], [0.026, -0.1], [0.08, -0.1], [0.08, -0.12], [0.014, -0.12], [0.014, -0.24], [-0.014, -0.24], [-0.014, -0.12], [-0.08, -0.12], [-0.08, -0.1], [-0.026, -0.1], [-0.03, 0.2]].map(([x, y]) => new THREE.Vector2(x, y))); const b = new THREE.Mesh(new THREE.ShapeGeometry(s), m); b.renderOrder = 17; g.add(b); }
    const y = this.h * 0.62;
    this.put('blades', g, (t) => { m.color.copy(this.c1.value).multiplyScalar(1.1); g.children.forEach((b, i) => { const a = t * 0.5 + (i / 6) * 6.283; b.position.set(Math.cos(a) * 0.92, y + Math.sin(t * 1.4 + i) * 0.06, Math.sin(a) * 0.75); b.rotation.set(0, -a + Math.PI / 2, Math.PI); }); });
  }

  // ── feats and spells ──────────────────────────────────────────

  private setFeats(o: Outfit) {
    if (!o.feats.length) return this.put('feats');
    const g = new THREE.Group(), y = this.h * 0.82;
    o.feats.forEach((f) => { const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: medal(f.icon, '#e8bd55'), transparent: true, depthWrite: false })); s.renderOrder = 19; g.add(s); });
    const n = o.feats.length;
    this.put('feats', g, (t) => g.children.forEach((c, i) => { const a = t * 0.35 + (i / n) * 6.283, z = Math.sin(a); c.position.set(Math.cos(a) * 0.98, y + Math.sin(t * 1.1 + i * 2) * 0.05 - z * 0.12, z * 0.7); const s = 0.2 * (1 + z * 0.12); c.scale.set(s, s, 1); ((c as THREE.Sprite).material as THREE.SpriteMaterial).opacity = 0.75 + 0.25 * z; c.renderOrder = z > 0 ? 19 : 4; }));
  }
  private setMotes(o: Outfit) {
    if (!o.motes.length) return this.put('motes');
    const g = new THREE.Group(), list = o.motes.slice(0, 14);
    list.forEach((c) => { const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: glyph('dot'), color: col(c).multiplyScalar(1.8), transparent: true, depthWrite: false, blending: THREE.AdditiveBlending })); s.renderOrder = 18; g.add(s); });
    this.put('motes', g, (t) => g.children.forEach((c, i) => { const a = -t * 0.6 + (i / list.length) * 6.283; c.position.set(Math.cos(a) * 0.8, 0.5 * this.h + Math.sin(a * 2 + t * 0.7) * 0.16, Math.sin(a) * 0.6); c.scale.setScalar(0.11 + 0.02 * Math.sin(t * 4 + i)); }));
  }

  // ── set dressing ──────────────────────────────────────────────

  private makeBackdrop() {
    const m = new THREE.ShaderMaterial({ depthWrite: false, depthTest: false, uniforms: { a: { value: null }, b: { value: null }, k: { value: 0 }, ia: { value: 1.5 }, ib: { value: 1.5 }, sa: { value: 1.6 }, off: { value: new THREE.Vector2() }, uC1: this.c1 },
      vertexShader: 'varying vec2 v; void main(){ v=uv; gl_Position=vec4(position.xy,.9999,1.); }',
      fragmentShader: `uniform sampler2D a,b; uniform float k,ia,ib,sa; uniform vec2 off; uniform vec3 uC1; varying vec2 v;
        vec2 fit(float i){ vec2 q=v-.5; if(sa>i) q.y*=i/sa; else q.x*=sa/i; return q*.93+off+.5; }
        vec3 soft(sampler2D t,vec2 p){ vec3 c=vec3(0.); for(int i=0;i<12;i++){ float g=float(i)*2.4; c+=textureLod(t,p+vec2(cos(g),sin(g))*.0016*sqrt(float(i)),2.).rgb; } return c/12.; }
        void main(){ vec3 c=mix(soft(a,fit(ia)),soft(b,fit(ib)),k); float d=length((v-vec2(.5,.52))*vec2(1.,.9)); c*=mix(.36,.05,smoothstep(.1,.75,d)); c*=mix(.35,1.,smoothstep(.0,.42,v.y)); c=mix(vec3(dot(c,vec3(.3,.6,.1))),c,.75); c+=uC1*.025*smoothstep(.6,.0,d); gl_FragColor=vec4(c,1.); }` });
    const q = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), m); q.frustumCulled = false; q.renderOrder = -10; this.scene.add(q); return q;
  }
  private async setBackdrop(id: string) {
    const k = ++this.bgToken, t = await tex(`bg/${id}.webp`); if (k !== this.bgToken) return t.dispose();
    t.generateMipmaps = true; t.minFilter = THREE.LinearMipmapLinearFilter;
    const u = (this.backdrop.material as THREE.ShaderMaterial).uniforms, im = t.image as HTMLImageElement;
    u.a.value = u.b.value ?? t; u.ia.value = u.b.value ? u.ib.value : im.width / im.height; u.b.value = t; u.ib.value = im.width / im.height; u.k.value = 0;
    this.tween(0.9, (x) => { if (k === this.bgToken) u.k.value = x; });
  }

  /** The battle map underfoot: dnd3d's trick of drawing a top-down map as particles with relief. */
  private async setFloor(id: string) {
    const img = await loadImage(`floor/${id}.jpg`), n = 150, c = document.createElement('canvas'); c.width = c.height = n;
    const g = c.getContext('2d', { willReadFrequently: true })!; g.drawImage(img, 0, 0, n, n);
    const d = g.getImageData(0, 0, n, n).data; g.filter = 'blur(6px)'; g.drawImage(c, 0, 0); const bl = g.getImageData(0, 0, n, n).data;
    const pos: number[] = [], cs: number[] = [], rs: number[] = [], k = new THREE.Color(), R = 3.1;
    for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) {
      const X = (x / n - 0.5) * 2 * R, Z = (y / n - 0.5) * 2 * R, r = Math.hypot(X, Z); if (r > R) continue;
      const i = (y * n + x) * 4, rel = (d[i] + d[i + 1] + d[i + 2] - bl[i] - bl[i + 1] - bl[i + 2]) / 765;
      pos.push(X + rnd(-0.01, 0.01), -0.035 + rel * 0.28 * THREE.MathUtils.smoothstep(r, 0.6, 1.4), Z + rnd(-0.01, 0.01)); k.setRGB(d[i] / 255, d[i + 1] / 255, d[i + 2] / 255, THREE.SRGBColorSpace).multiplyScalar(0.62); cs.push(k.r, k.g, k.b); rs.push(Math.random());
    }
    const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); geo.setAttribute('aCol', new THREE.Float32BufferAttribute(cs, 3)); geo.setAttribute('aRand', new THREE.Float32BufferAttribute(rs, 1));
    const m = new THREE.ShaderMaterial({ vertexShader: S.groundVert, fragmentShader: S.groundFrag, transparent: true, depthWrite: true, uniforms: { uTime: this.uTime, uScale: this.uScale, uPR: this.uPR, uT: { value: 0 }, uC1: this.c1 } });
    const p = new THREE.Points(geo, m); p.renderOrder = -5; this.put('floor', p); this.tween(1.6, (x) => (m.uniforms.uT.value = x));
  }

  /** MonsterStage's gold-edged plate, tipped back into a floor tile. */
  private makePlate() {
    const c = document.createElement('canvas'); c.width = c.height = 256; const g = c.getContext('2d')!;
    const r = g.createRadialGradient(128, 128, 10, 128, 128, 180); r.addColorStop(0, '#2c2619'); r.addColorStop(1, '#0c0b0a'); g.fillStyle = r; g.fillRect(0, 0, 256, 256);
    g.strokeStyle = '#e0b64a'; g.lineWidth = 5; g.strokeRect(4, 4, 248, 248); g.lineWidth = 1.5; g.strokeRect(14, 14, 228, 228);
    for (const [x, y] of [[14, 14], [242, 14], [14, 242], [242, 242]]) { g.fillStyle = '#e0b64a'; g.beginPath(); g.arc(x, y, 6, 0, 7); g.fill(); }
    const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8;
    const side = new THREE.MeshBasicMaterial({ color: '#8a6a24' }), top = new THREE.MeshBasicMaterial({ map: t });
    const p = new THREE.Mesh(new THREE.BoxGeometry(1.15, 0.035, 0.8), [side, side, top, side, side, side]); p.position.set(0, -0.005, -0.12); p.renderOrder = 1; this.around.add(p);
    const sh = this.sprite(glyph('smoke'), 1.1, 1, false); (sh.material as THREE.MeshBasicMaterial).color.set('#000'); (sh.material as THREE.MeshBasicMaterial).opacity = 0.75; sh.rotation.x = -Math.PI / 2; sh.position.y = 0.02; sh.scale.y = 0.55; sh.renderOrder = 2; this.around.add(sh);
  }

  private auraTo = 0.3;
  private makeFigure() {
    const blank1 = new THREE.DataTexture(new Uint8Array([0, 0, 0, 0]), 1, 1); blank1.needsUpdate = true;
    this.figMat = new THREE.ShaderMaterial({ vertexShader: S.figureVert, fragmentShader: S.figureFrag, transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor,
      uniforms: { uMap: { value: blank1 }, uSdf: { value: blank1.clone() }, uArmorMap: { value: this.armorRT.texture }, uTime: this.uTime, uM: { value: M }, uAspect: { value: 0.6 }, uFly: { value: 0 }, uReveal: { value: 0 }, uArmor: { value: 0 }, uAura: { value: 0.3 }, uFlash: { value: 0 }, uFade: { value: 1 }, uTint: { value: col('#fff') }, uTintAmt: { value: 0 }, uC1: this.c1, uC2: this.c2, uVein: { value: 0 } } });
    this.fig = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), this.figMat); this.fig.renderOrder = 10; this.fig.frustumCulled = false; this.hero.add(this.fig);
    this.armorMat = new THREE.ShaderMaterial({ vertexShader: S.quadVert, fragmentShader: S.armorFrag, depthTest: false, depthWrite: false, blending: THREE.NoBlending, uniforms: { uMap: { value: null }, uB: { value: Array.from({ length: 13 }, () => new THREE.Vector2()) }, uAspect: { value: 1 }, uM: { value: M }, uStyle: { value: 0 }, uRobe: { value: 0 }, uTrim: { value: col('#d9a93c') } } });
    this.quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), this.armorMat); this.quad.frustumCulled = false; this.quadScene.add(this.quad);
  }

  /** understandingfood's point-cloud body with prolocbrain's brain inside, coloured by ability. */
  private async makeHologram() {
    const [body, brain] = await Promise.all(['data/body.bin', 'data/brain.bin'].map(async (u) => new Int16Array(await (await retry(async () => { const q = await fetch(BASE + u); if (!q.ok) throw new Error(u); return q; })).arrayBuffer())));
    const pos: number[] = [], st: number[] = [], rn: number[] = [], zn: number[] = [], k = H / 180;
    const add = (x: number, y: number, z: number, zone: number) => { pos.push(x, y, z); const a = Math.random() * 6.28, r = rnd(0.8, 2.6); st.push(Math.cos(a) * r, y + rnd(-1, 1), Math.sin(a) * r); rn.push(Math.random()); zn.push(zone); };
    for (let i = 0; i < body.length; i += 3) {
      const x = body[i] / 10, y = body[i + 1] / 10, z = body[i + 2] / 10, ax = Math.abs(x);
      if (y > 164 && Math.random() < 0.55) continue; // thin the skull so the brain shows
      let zone = 6;
      if (y > 120 && y < 150 && ax > 12) zone = 0; else if (y > 125 && y < 146 && z > 3) zone = 0; // shoulders, arms, chest: might
      if (y < 70 && y > 12) zone = y > 48 ? 0 : 1; if (y < 12) zone = 1; // thighs: might; calves and feet: agility
      if (ax > 17 && y < 106) zone = 1; // hands
      if (y > 98 && y < 124 && ax < 15) zone = 2; // core: endurance
      if (y > 148 && y < 163) zone = 5; // throat and face: presence
      add(x * k, y * k, z * k, zone);
    }
    // heart
    for (let i = 0; i < 700; i++) { const a = rnd(0, 6.28), b = Math.acos(rnd(-1, 1)), r = 4.2 * Math.cbrt(Math.random()); add((3 + r * Math.sin(b) * Math.cos(a)) * k, (133 + r * 1.2 * Math.cos(b)) * k, (3 + r * Math.sin(b) * Math.sin(a)) * k, 2); }
    // brain, MNI mm: x right, y forward, z up. Front half thinks, back half perceives.
    for (let i = 0; i < brain.length; i += 6) { const x = brain[i] / 10, y = brain[i + 1] / 10, z = brain[i + 2] / 10; add((x * 0.1) * k, (170.5 + z * 0.1) * k, (2.2 + (y + 18) * 0.1) * k, y > -15 ? 3 : 4); }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('aStart', new THREE.Float32BufferAttribute(st, 3)); g.setAttribute('aRand', new THREE.Float32BufferAttribute(rn, 1)); g.setAttribute('aZone', new THREE.Float32BufferAttribute(zn, 1));
    const m = this.holoMat = new THREE.ShaderMaterial({ vertexShader: S.holoVert, fragmentShader: S.dotFrag, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, uniforms: { uTime: this.uTime, uT: { value: 0 }, uSize: { value: 0.0085 }, uScale: this.uScale, uPR: this.uPR, uScan: { value: 0 }, uScore: { value: [0.5, 0.5, 0.5, 0.5, 0.5, 0.5] }, uCol: { value: ABILITIES.map((a) => col(ABILITY_COLOR[a])) }, uFocus: { value: -1 } } });
    const p = new THREE.Points(g, m); p.frustumCulled = false; p.renderOrder = 21; this.holo = new THREE.Group(); this.holo.add(p); this.scene.add(this.holo);
    if (this.holoScores) this.setScores(this.holoScores.s, this.holoScores.focus);
  }

  // ── loop ──────────────────────────────────────────────────────

  private tween(d: number, f: (k: number) => void, done?: () => void) { this.tweens.push({ t0: this.t, d, f, done }); f(0); }
  private tweenP(d: number, f: (k: number) => void) { return new Promise<void>((r) => { let over = false; const end = () => { if (!over) { over = true; f(1); r(); } }; this.tween(d, f, end); setTimeout(end, d * 1000 + 400); }); } // timers still fire when the tab is hidden

  private resize() {
    const w = this.host.clientWidth || 1, h = this.host.clientHeight || 1, { l, r, t, b } = this.inset;
    this.renderer.setSize(w, h); this.composer.setPixelRatio(this.renderer.getPixelRatio()); this.composer.setSize(w, h);
    this.uPR.value = this.renderer.getPixelRatio();
    this.cam.aspect = w / h;
    this.cam.setViewOffset(w, h, -(l - r) / 2, -(t - b) / 2, w, h);
    this.uScale.value = (h * 0.5) / Math.tan(THREE.MathUtils.degToRad(this.cam.fov) / 2);
    (this.backdrop.material as THREE.ShaderMaterial).uniforms.sa.value = w / h;
  }

  private project = (j: Joint) => {
    const v = this.joint(j).add(this.hero.position).project(this.cam);
    return { x: (v.x * 0.5 + 0.5) * this.host.clientWidth, y: (-v.y * 0.5 + 0.5) * this.host.clientHeight };
  };

  private tick() {
    if (this.hidden) return;
    this.timer.update();
    const raw = this.timer.getDelta(), dt = Math.min(raw, 0.05); this.t += dt; const t = this.t; this.uTime.value = t;
    // slow machine: drop resolution, then bloom
    if (t > 4) { this.slow = raw > 0.034 ? this.slow + 1 : Math.max(0, this.slow - 2); if (this.slow > 90 && this.slowFrames < 2) { this.slow = 0; this.slowFrames++; if (this.slowFrames === 1) { this.renderer.setPixelRatio(1); this.resize(); } else this.bloom.enabled = false; } }
    for (const w of [...this.tweens]) { const k = Math.min(1, (t - w.t0) / w.d); w.f(k); if (k >= 1) { this.tweens.splice(this.tweens.indexOf(w), 1); w.done?.(); } }
    const k = 1 - Math.exp(-dt * 4);
    this.c1.value.lerp(this.c1To, k); this.c2.value.lerp(this.c2To, k);
    const u = this.figMat.uniforms; u.uAura.value += (this.auraTo - u.uAura.value) * k;
    for (const f of Object.values(this.slotTick)) f?.(t, dt);

    // hologram crossfade: hero and effects step aside
    this.holoOn += ((this.holo ? this.holoTo : 0) - this.holoOn) * (1 - Math.exp(-dt * 3));
    u.uFade.value = 1 - this.holoOn * 0.94;
    if (this.holoMat) { this.holoMat.uniforms.uT.value = this.holoOn; this.holoMat.uniforms.uScan.value = ((t * 0.5) % 1.5) * 2 - 0.4; this.holo!.rotation.y = t * 0.35; this.holo!.visible = this.holoOn > 0.01; }
    const hide = this.holoOn > 0.5;
    for (const n of ['main', 'off', 'shield', 'hands', 'halo', 'echo', 'loom', 'pet', 'shell', 'blades']) if (this.slot[n]) this.slot[n]!.visible = !hide;
    if (this.figDepth) this.figDepth.visible = !hide;

    // camera
    const e = 1 - Math.exp(-dt * 3.2);
    const px = this.drag || reduced ? 0 : this.px, py = this.drag || reduced ? 0 : this.py;
    this.yaw += (this.yawTo + px * 0.1 - this.yaw) * e; this.pitch += (this.pitchTo + py * 0.03 - this.pitch) * e;
    this.zoom += (this.zoomTo * this.userZoom - this.zoom) * e; this.focusY += (this.focusYTo - this.focusY) * e;
    const W = this.host.clientWidth, HH = this.host.clientHeight, fw = (W - this.inset.l - this.inset.r) / W, fh = (HH - this.inset.t - this.inset.b) / HH;
    // distance that fits a 2.75-tall, 2.1-wide scene in the free area
    const tan = Math.tan(THREE.MathUtils.degToRad(this.cam.fov / 2)), D = Math.max(2.75 / (2 * tan * fh), 2.1 / (2 * tan * this.cam.aspect * fw)) / this.zoom;
    const ty = THREE.MathUtils.lerp(1.1, 0.15 + this.focusY * this.h, THREE.MathUtils.clamp((this.zoom - 1) * 2, 0, 1));
    this.cam.position.set(Math.sin(this.yaw) * D, ty + 0.18 + this.pitch * D + 0.05 * D, Math.cos(this.yaw) * D); this.cam.lookAt(0, ty, 0); this.cam.updateMatrixWorld();
    ((this.backdrop.material as THREE.ShaderMaterial).uniforms.off.value as THREE.Vector2).set(-this.yaw * 0.05, this.pitch * 0.04);
    this.composer.render();
    this.onFrame?.(this.project);
  }
}
