import * as R from '../rules';
import { ABILITIES, ABILITY_NAME, type Ability, type Character } from '../rules';
import { CLASS, CLASSES, SUBCLASSES } from '../data/classes';
import { RACE, RACES } from '../data/races';
import { ABILITY_COLOR, LOOKS, Stage, type Joint, type Outfit } from '../scene/Stage';
import { icon } from '../scene/glyphs';
import { sfx, soundOn, toggleSound } from './sound';
import * as store from './store';
import { printSheet } from './print';
import * as A from '../advisor';
import { badge, codexView, inspect, picks, plural, radar, type Codex, type Pick } from './guide';

const $ = <T extends HTMLElement = HTMLElement>(s: string) => document.querySelector<T>(s)!;
const esc = (s: string) => s.replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);
const BASE = import.meta.env.BASE_URL;

const STEPS = [
  { id: 'race', name: 'Race', icon: 'dna1', zoom: 1, y: 0.5 }, { id: 'class', name: 'Class', icon: 'visored-helm', zoom: 1, y: 0.5 }, { id: 'subclass', name: 'Subclass', icon: 'upgrade', zoom: 1, y: 0.5 },
  { id: 'abilities', name: 'Abilities', icon: 'biceps', zoom: 1.06, y: 0.5 }, { id: 'background', name: 'Background', icon: 'scroll-unfurled', zoom: 0.94, y: 0.5 }, { id: 'armor', name: 'Armor', icon: 'breastplate', zoom: 1.3, y: 0.62 },
  { id: 'weapons', name: 'Weapons', icon: 'broadsword', zoom: 1.05, y: 0.5 }, { id: 'feats', name: 'Feats', icon: 'star-medal', zoom: 1.1, y: 0.6 }, { id: 'spells', name: 'Spells', icon: 'spell-book', zoom: 1.1, y: 0.55 }, { id: 'finish', name: 'Finish', icon: 'crown', zoom: 1, y: 0.5 },
];
const ELEMENT: Record<string, string> = { fire: '#ff7a2b', cold: '#8fe0ff', lightning: '#7ab8ff', thunder: '#c9b8ff', acid: '#b8f23a', poison: '#6ad45a', necrotic: '#7dffa0', radiant: '#fff0a0', force: '#ff8af0', psychic: '#d08aff', heal: '#a0ffc0' };
const SCHOOL: Record<string, string> = { abjuration: '#6ab8ff', conjuration: '#ffb04a', divination: '#d8c8ff', enchantment: '#ff8ad0', evocation: '#ff7a4a', illusion: '#b08aff', necromancy: '#8aff9a', transmutation: '#ffd36b' };
const SCHOOL_ICON: Record<string, string> = { abjuration: 'checked-shield', conjuration: 'portal', divination: 'crystal-ball', enchantment: 'hearts', evocation: 'fire-ring', illusion: 'invisible', necromancy: 'raise-zombie', transmutation: 'molecule' };
const ALIGN = ['Lawful Good', 'Neutral Good', 'Chaotic Good', 'Lawful Neutral', 'True Neutral', 'Chaotic Neutral', 'Lawful Evil', 'Neutral Evil', 'Chaotic Evil'];
const SYL = [['Ka', 'Tho', 'Mi', 'Va', 'Ser', 'Bra', 'El', 'Dro', 'Y', 'Ash', 'Or', 'Fen', 'Lu', 'Gri', 'Nae'], ['ra', 'ri', 'lo', 'the', 'mi', 'va', 'sha', 'nor', 'li', 'du'], ['n', 'th', 'lia', 'ric', 'ssa', 'dor', 'wen', 'k', 'mir', 'ra', 'vash']];
const pick = <T>(a: T[]) => a[Math.floor(Math.random() * a.length)];

export class App {
  c: Character = store.loadHero();
  step = 'race';
  stage!: Stage;
  private q: Record<string, string> = {}; private slot: 'main' | 'off' = 'main'; private spellLvl = -1; private boost = 0; private focusAb: Ability | null = null;
  private history: string[] = []; private sheetOpen = false;
  private best = true; private ranks = new Map<string, Map<string, A.Verdict>>(); private build: ReturnType<typeof A.review> = null; private reviewT = 0;
  private auto: { skip: boolean } | null = null; private codex: Codex | null = null; private cx = { cls: 'warlock', tab: 'Class Features', group: '', q: '' };

  start() {
    try { this.stage = new Stage($('#stage')); } catch (e) { console.error(e); $('#stage').innerHTML = '<p class="nogl">The 3D stage needs WebGL, which this browser has turned off. Everything else still works.</p>'; }
    document.addEventListener('click', (e) => this.click(e));
    document.addEventListener('input', (e) => this.input(e));
    document.addEventListener('keydown', (e) => this.key(e));
    $('#panel').addEventListener('pointerover', (e) => { const r = (e.target as HTMLElement).closest<HTMLElement>('[data-ab]'); const a = (r?.dataset.ab ?? null) as Ability | null; if (a !== this.focusAb) { this.focusAb = a; this.stage?.setScores(R.scores(this.c), a); } });
    for (const ev of ['pointerover', 'focusin']) $('#panel').addEventListener(ev, (e) => this.tip((e.target as HTMLElement).closest<HTMLElement>('[data-do]'), ev === 'focusin'));
    $('#panel').addEventListener('pointerleave', () => this.tip(null)); $('#panel').addEventListener('focusout', () => this.tip(null)); $('#panel').addEventListener('scroll', () => this.tip(null), true);
    addEventListener('resize', () => this.layout());
    new ResizeObserver(() => this.layout()).observe($('#panel'));
    if (this.stage) { this.stage.onFrame = (p) => this.callouts(p); this.stage.onHeroClick = () => this.stage.toggleSink(); }
    this.top(); this.go('race'); this.update();
  }

  // ── state ─────────────────────────────────────────────────────

  private set(patch: Partial<Character>, fx?: { at: Joint; sound?: 'pick' | 'equip' | 'power'; color?: string }) {
    this.history.push(JSON.stringify(this.c)); if (this.history.length > 60) this.history.shift();
    Object.assign(this.c, patch);
    this.tidy(); this.update(); sfx(fx?.sound ?? (fx ? 'pick' : 'tick'));
    if (fx) this.stage?.pulse(fx.at, fx.color);
  }
  private undo() { const s = this.history.pop(); if (!s) return this.toast('Nothing to undo'); this.c = JSON.parse(s); this.update(); sfx('tick'); }
  /** Drop choices that a change has made impossible. */
  private tidy() {
    const c = this.c, r = RACE[c.race];
    c.look = Math.min(c.look, r.looks.length - 1);
    c.racePicks = c.racePicks.filter((a) => !r.asi[a]).slice(0, r.pick ?? 0);
    if (c.sub && SUBCLASSES.find((s) => s.id === c.sub)?.cls !== c.cls) c.sub = null;
    const keep: string[] = []; for (const s of c.skills) if (R.skillsFit(c, [...keep, s])) keep.push(s); c.skills = keep;
    // feats whose prerequisites are gone; looped because one feat can unlock another
    for (let again = true; again;) { again = false; c.boosts.forEach((b, i) => { if (b?.kind === 'feat' && R.featBlocked(c, R.FEAT[b.id])) { c.boosts[i] = null; again = true; } }); }
    if (c.armor && r.ac === 'tortle') c.armor = null;
  }
  private update() {
    store.keepHero(this.c); this.ranks.clear(); this.tip(null); this.review();
    this.rail(); this.panel(); this.sheet(); this.plate(); this.dress();
    this.stage?.setScores(R.scores(this.c), this.focusAb);
  }
  private dress() {
    if (!this.stage) return;
    const c = this.c, r = RACE[c.race], cls = c.cls ? CLASS[c.cls] : null, sub = R.activeSub(c), sp = R.chosenSpells(c), bg = c.bg ? R.BACKGROUND[c.bg] : null;
    const twoH = !!c.main && R.WEAPON[c.main].props.includes('two-handed');
    const o: Outfit = {
      look: r.looks[c.look] ?? r.looks[0], scale: r.scale, tint: r.tint, shell: r.ac === 'tortle', level: c.level,
      c1: sub?.c1 ?? cls?.color ?? '#e0b64a', c2: sub?.c2 ?? cls?.color2 ?? '#fff0c0', power: cls ? 0.35 + (c.level / 20) * 0.45 + (sub ? 0.2 : 0) : 0.12,
      emblem: sub?.icon ?? cls?.icon ?? null, fields: [...new Set([sub?.field, cls?.field].filter((x): x is string => !!x))],
      vein: sub?.vein, loom: sub?.loom, pet: sub?.pet, echo: !!sub?.echo, bolt: !!sub?.bolt, hands: !!sub?.hands || sp.length > 2, halo: !!sub?.halo, blades: !!sub?.blades,
      armor: c.armor, shield: c.shield && !twoH ? cls?.icon ?? 'round-shield' : null, main: c.main, off: c.off,
      feats: R.feats(c).map((id) => ({ id, icon: R.FEAT[id].icon })), motes: sp.map((s) => ELEMENT[s.el ?? ''] ?? SCHOOL[s.school] ?? '#fff'),
      bg: bg?.bg ?? 'underground-carved-walls', floor: bg?.floor ?? 'arena',
    };
    void this.stage.dress(o);
    document.documentElement.style.setProperty('--c1', o.c1);
  }

  go(id: string) {
    this.step = id; this.tip(null); const s = STEPS.find((x) => x.id === id)!;
    this.stage?.focus(s.zoom, s.y); void this.stage?.showHologram(id === 'abilities');
    this.rail(); this.panel(true); this.plate(); this.layout();
    $('#rail [aria-current]')?.scrollIntoView({ block: 'nearest', inline: 'center', behavior: 'smooth' });
  }
  private layout() {
    if (!this.stage) return;
    const W = innerWidth, H = innerHeight;
    if (W <= 900) return this.stage.setInset(0, 0, 44, H - $('#plate').getBoundingClientRect().top);
    this.stage.setInset($('#panel').getBoundingClientRect().right, W - $('#sheet').getBoundingClientRect().left, 40, 84);
  }

  // ── events ────────────────────────────────────────────────────

  private click(e: Event) {
    const b = (e.target as HTMLElement).closest<HTMLElement>('[data-do]');
    if (!b || (b as HTMLButtonElement).disabled) return;
    const [act, v = ''] = b.dataset.do!.split('|'), c = this.c;
    if (this.auto) { this.auto.skip = true; return; } // any click during an auto-build jumps to the end
    switch (act) {
      case 'auto': void this.perform(A.plan(c, false)); break;
      case 'ideal': void this.perform(A.plan(c, true)); break;
      case 'style': this.set({ style: c.style === v ? null : v }); break;
      case 'sort': this.best = !this.best; this.panel(); sfx('tick'); break;
      case 'up': { const u = this.build?.upgrades[+v]; if (u) { this.go(u.step); this.set(u.patch, { at: u.step === 'armor' ? 'chest' : u.step === 'weapons' ? 'main' : 'head', sound: 'equip', color: '#ffd36b' }); } break; }
      case 'skills': this.set({ skills: A.fillSkills(c) }, { at: 'head' }); break;
      case 'fillspells': this.set({ spells: A.fillSpells(c) }, { at: 'main', sound: 'power' }); break;
      case 'bestpicks': this.set({ racePicks: A.bestRacePicks(c) }, { at: 'chest' }); break;
      case 'asi2': { const [a, b2] = v.split(',') as Ability[], boosts = [...c.boosts]; for (let k = 0; k < this.boost; k++) boosts[k] ??= null; boosts[this.boost] = { kind: 'asi', a, b: b2 }; this.set({ boosts }, { at: 'chest', color: ABILITY_COLOR[a] }); break; }
      case 'codex': void this.openCodex(); break;
      case 'cxclose': $<HTMLDialogElement>('#codex').close(); break;
      case 'cxtab': this.cx = { ...this.cx, tab: v, group: '', q: '' }; this.drawCodex(); sfx('tick'); break;
      case 'cxgo': { const [step, ...q] = v.split(':'); $<HTMLDialogElement>('#codex').close(); this.q[step] = q.join(':'); this.go(step); sfx('tick'); break; }
      case 'go': sfx('tick'); this.go(v); break;
      case 'next': case 'prev': { const i = STEPS.findIndex((s) => s.id === this.step) + (act === 'next' ? 1 : -1); if (STEPS[i]) { sfx('tick'); this.go(STEPS[i].id); } break; }
      case 'race': if (v !== c.race) this.set({ race: v, look: 0, racePicks: [] }, { at: 'aura' }); break;
      case 'look': this.set({ look: +v }); sfx('pick'); break;
      case 'rpick': { const a = v as Ability, has = c.racePicks.includes(a); this.set({ racePicks: has ? c.racePicks.filter((x) => x !== a) : [...c.racePicks, a].slice(-(RACE[c.race].pick ?? 0)) }); break; }
      case 'class': {
        if (v === c.cls) break;
        const k = CLASS[v].kit, old = c.cls ? CLASS[c.cls].kit : null;
        // swap starting gear only if the player has not changed it
        const untouched = !old ? !c.main && !c.off && !c.armor && !c.shield : c.main === old.main && c.off === (old.off ?? null) && c.armor === old.armor && c.shield === !!old.shield;
        this.set({ cls: v, sub: null, ...(untouched ? { main: k.main, off: k.off ?? null, armor: RACE[c.race].ac === 'tortle' ? null : k.armor, shield: !!k.shield } : {}) }, { at: 'aura', sound: 'power', color: CLASS[v].color }); break;
      }
      case 'sub': { const s = SUBCLASSES.find((x) => x.id === v)!; this.set({ sub: v }, { at: 'aura', sound: 'power', color: s.c1 }); break; }
      case 'lvl': this.level(c.level + +v); break;
      case 'unlock': this.level(+v); break;
      case 'method': this.setMethod(v as Character['method']); break;
      case 'base': { const [a, d] = v.split(',') as [Ability, string]; this.bump(a, +d); break; }
      case 'suggest': if (c.cls) this.set({ base: A.bestBase(c) }, { at: 'chest' }); break;
      case 'roll': { const base = { ...c.base }; for (const a of ABILITIES) { const d = Array.from({ length: 4 }, () => 1 + Math.floor(Math.random() * 6)).sort((x, y) => x - y); base[a] = d[1] + d[2] + d[3]; } this.set({ base, method: 'free' }, { at: 'chest' }); break; }
      case 'bg': this.set({ bg: v }, { at: 'feet' }); break;
      case 'skill': { if (c.skills.includes(v)) this.set({ skills: c.skills.filter((s) => s !== v) }); else if (R.skillsFit(c, [...c.skills, v])) this.set({ skills: [...c.skills, v] }); break; }
      case 'armor': this.set({ armor: v || null }, { at: 'chest', sound: 'equip' }); break;
      case 'shield': this.set({ shield: !c.shield }, { at: 'off', sound: 'equip' }); break;
      case 'slot': this.slot = v as 'main' | 'off'; this.panel(); sfx('tick'); break;
      case 'weapon': this.set({ [this.slot]: c[this.slot] === v ? null : v }, { at: this.slot, sound: 'equip' }); break;
      case 'bslot': this.boost = +v; this.panel(); sfx('tick'); break;
      case 'feat': { const i = this.boost, boosts = [...c.boosts], f = R.FEAT[v]; const cur = boosts[i]; boosts[i] = cur?.kind === 'feat' && cur.id === v ? null : { kind: 'feat', id: v, a: f.half?.length ? A.halfPick(c, v, i) : undefined }; for (let k = 0; k < i; k++) boosts[k] ??= null; this.set({ boosts }, { at: 'head', color: '#ffd36b' }); break; }
      case 'feata': { const b2 = c.boosts[this.boost]; if (b2?.kind === 'feat') { const boosts = [...c.boosts]; boosts[this.boost] = { ...b2, a: v as Ability }; this.set({ boosts }); } break; }
      case 'asi': { const boosts = [...c.boosts], cur = boosts[this.boost]; for (let k = 0; k < this.boost; k++) boosts[k] ??= null; boosts[this.boost] = cur?.kind === 'asi' ? { kind: 'asi', a: cur.b, b: v as Ability } : { kind: 'asi', a: v as Ability, b: v as Ability }; this.set({ boosts }, { at: 'chest', color: ABILITY_COLOR[v as Ability] }); break; }
      case 'slvl': this.spellLvl = +v; this.panel(); sfx('tick'); break;
      case 'spell': { const s = R.SPELL[v], k = R.casting(c); if (!k) break; if (c.spells.includes(v)) { this.set({ spells: c.spells.filter((x) => x !== v) }); break; } const ch = R.chosenSpells(c), n = ch.filter((x) => !x.lvl === !s.lvl).length; if (n >= (s.lvl ? k.known : k.cantrips)) { this.toast(s.lvl ? `That's all ${k.known} spells. Remove one to swap.` : `That's all ${k.cantrips} cantrips. Remove one to swap.`); break; } this.set({ spells: [...c.spells, v] }, { at: 'main', color: ELEMENT[s.el ?? ''] ?? SCHOOL[s.school] }); break; }
      case 'align': this.set({ alignment: v }); break;
      case 'rname': this.set({ name: pick(SYL[0]) + pick(SYL[1]) + pick(SYL[2]) }); break;
      case 'random': this.randomize(); break;
      case 'undo': this.undo(); break;
      case 'sound': toggleSound(); this.top(); sfx('tick'); break;
      case 'sheet': this.sheetOpen = !this.sheetOpen; document.body.classList.toggle('sheet-open', this.sheetOpen); break;
      case 'save': store.addSave({ ...c, name: c.name.trim() || 'Unnamed hero' }); this.toast('Hero saved in this browser'); this.panel(); break;
      case 'load': { const s = store.saves().find((x) => x.id === v); if (s) this.set(s.c, { at: 'aura', sound: 'power' }); break; }
      case 'del': store.removeSave(v); this.panel(); break;
      case 'new': this.set(R.blank()); this.go('race'); break;
      case 'share': void this.share(); break;
      case 'json': this.download(new Blob([JSON.stringify(c, null, 2)], { type: 'application/json' }), 'json'); break;
      case 'png': void this.picture(); break;
      case 'token': this.download(new Blob([JSON.stringify({ app: 'dnd3d', version: 1, map: (c.bg ? R.BACKGROUND[c.bg].floor : 'arena'), walls: null, tokens: [{ id: crypto.randomUUID(), allegiance: 'friendly', size: RACE[c.race].size === 'S' ? 'small' : 'medium', name: c.name || 'Hero', x: 0, z: 0, rot: 0 }] })], { type: 'application/json' }), 'dnd3d.json'); this.toast('In PanGaia, import this file to place your hero'); break;
      case 'print': printSheet(c).catch(() => this.toast('The sheet could not load. Check your connection and try again.')); break;
    }
  }
  private input(e: Event) {
    const t = e.target as HTMLInputElement, k = t.dataset.in;
    if (k === 'q') { this.q[this.step] = t.value; this.list(); }
    if (k === 'cxcls') { this.cx = { ...this.cx, cls: t.value, group: '', q: '' }; this.drawCodex(); }
    if (k === 'cxgroup') { this.cx.group = t.value; this.drawCodex(); }
    if (k === 'cxq') { this.cx.q = t.value; const at = t.selectionStart; this.drawCodex(); const n = $<HTMLInputElement>('#codex [data-in="cxq"]'); n.focus(); n.setSelectionRange(at, at); }
    if (k === 'name') { this.c.name = t.value.slice(0, 40); store.keepHero(this.c); this.plate(); this.rail(); }
    if (k === 'level') this.level(+t.value);
    if (k === 'arr') this.swap(t.dataset.ab as Ability, +t.value);
    if (k === 'file') { const f = t.files?.[0]; if (f) void f.text().then((s) => { let o: unknown; try { o = JSON.parse(s); } catch { return this.toast('That file is not a saved hero'); } if (!o || typeof o !== 'object' || !('race' in o)) return this.toast('That file is not a saved hero'); this.set(store.sanitize(o), { at: 'aura', sound: 'power' }); this.toast('Hero loaded'); }); t.value = ''; }
  }
  private key(e: KeyboardEvent) {
    if ($<HTMLDialogElement>('#codex').open) return;
    if (this.auto) { if (['Escape', 'e', 'E', ' ', 'Enter'].includes(e.key)) { e.preventDefault(); this.auto.skip = true; } return; }
    if (e.ctrlKey || e.metaKey) { if (e.key === 'z' && !/INPUT|SELECT|TEXTAREA/.test((e.target as HTMLElement).tagName)) { e.preventDefault(); this.undo(); } return; }
    if (e.altKey || /INPUT|SELECT|TEXTAREA/.test((e.target as HTMLElement).tagName)) return;
    if (e.key === 'e' || e.key === 'E' || e.key === 'PageDown') { e.preventDefault(); this.click({ target: $('[data-do="next"]') } as unknown as Event); }
    if (e.key === 'q' || e.key === 'Q' || e.key === 'PageUp') { e.preventDefault(); this.click({ target: $('[data-do="prev"]') } as unknown as Event); }
    if (e.key === '/') { const s = $('#panel [data-in="q"]'); if (s) { e.preventDefault(); s.focus(); } }
    // arrows walk the tiles in the panel
    if (e.key.startsWith('Arrow')) {
      const a = document.activeElement as HTMLElement, tiles = [...document.querySelectorAll<HTMLElement>('#panel .scroll button:not(:disabled)')], i = tiles.indexOf(a); if (i < 0) return;
      e.preventDefault(); const r = a.getBoundingClientRect();
      const n = e.key === 'ArrowRight' ? tiles[i + 1] : e.key === 'ArrowLeft' ? tiles[i - 1] : tiles.filter((t) => { const q = t.getBoundingClientRect(); return Math.abs(q.left - r.left) < 8 && (e.key === 'ArrowDown' ? q.top > r.top + 4 : q.top < r.top - 4); }).sort((x, y) => Math.abs(x.getBoundingClientRect().top - r.top) - Math.abs(y.getBoundingClientRect().top - r.top))[0];
      n?.focus();
    }
  }
  private level(n: number) { n = Math.max(1, Math.min(20, n)); if (n === this.c.level) return; const up = n > this.c.level; this.set({ level: n }); if (up) sfx('pick'); }
  private setMethod(m: Character['method']) { const base = m === 'points' ? { str: 8, dex: 8, con: 8, int: 8, wis: 8, cha: 8 } : m === 'array' ? { ...this.c.base } : this.c.base; if (m === 'array') (this.c.cls ? CLASS[this.c.cls].order : ABILITIES).forEach((a, i) => (base[a] = R.STANDARD[i])); this.set({ method: m, base: { ...base } }); }
  private bump(a: Ability, d: number) {
    const b = { ...this.c.base }, n = b[a] + d, m = this.c.method;
    if (m === 'points' ? n < 8 || n > 15 : n < 3 || n > 18) return;
    b[a] = n; if (m === 'points' && R.pointsSpent(b) > 27) return this.toast('No points left');
    this.set({ base: b });
  }
  private swap(a: Ability, n: number) { const b = { ...this.c.base }, o = ABILITIES.find((x) => x !== a && b[x] === n); if (o) b[o] = b[a]; b[a] = n; this.set({ base: b }); }
  private randomize() {
    const c = R.blank(), cls = pick(CLASSES), race = pick(RACES); Object.assign(c, { race: race.id, look: Math.floor(Math.random() * race.looks.length), cls: cls.id, level: 1 + Math.floor(Math.random() * 12), sub: pick(SUBCLASSES.filter((s) => s.cls === cls.id)).id, bg: pick(R.BACKGROUNDS).id, armor: race.ac === 'tortle' ? null : cls.kit.armor, shield: !!cls.kit.shield, main: cls.kit.main, off: cls.kit.off ?? null, alignment: pick(ALIGN), name: pick(SYL[0]) + pick(SYL[1]) + pick(SYL[2]) });
    cls.order.forEach((a, i) => (c.base[a] = R.STANDARD[i]));
    c.racePicks = cls.order.filter((a) => !race.asi[a]).slice(0, race.pick ?? 0);
    R.boostSlots(c).forEach((s, i) => { const ok = R.FEATS.filter((f) => !R.featBlocked(c, f) && !R.feats(c).includes(f.id)); const f = pick(ok); c.boosts[i] = s.featOnly || Math.random() < 0.7 ? { kind: 'feat', id: f.id, a: f.half?.[0] } : { kind: 'asi', a: cls.order[0], b: cls.order[1] }; });
    for (const s of Object.keys(R.SKILLS).sort(() => Math.random() - 0.5)) if (R.skillsFit(c, [...c.skills, s])) c.skills.push(s);
    const k = R.casting(c); if (k) { const l = R.spellList(c).sort(() => Math.random() - 0.5); c.spells = [...l.filter((s) => !s.lvl).slice(0, k.cantrips), ...l.filter((s) => s.lvl).slice(0, k.known)].map((s) => s.id); }
    this.set(c, { at: 'aura', sound: 'power' });
  }
  private toastT = 0;
  toast(m: string) { const t = $('#toast'); t.textContent = m; t.classList.add('on'); clearTimeout(this.toastT); this.toastT = window.setTimeout(() => t.classList.remove('on'), 2600); }
  private download(b: Blob, ext: string) { const a = document.createElement('a'); a.href = URL.createObjectURL(b); a.download = `${(this.c.name || 'hero').toLowerCase().replace(/[^a-z0-9]+/g, '-')}.${ext}`; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 2000); }
  private async share() { const url = `${location.origin}${location.pathname}#h=${store.encode(this.c)}`; try { await navigator.clipboard.writeText(url); this.toast('Link copied'); } catch { prompt('Copy this link', url); } }
  private async picture() { const b = await this.stage?.snapshot(); if (b) this.download(b, 'png'); }

  // ── build guide ───────────────────────────────────────────────

  private ctx(): A.Ctx { return { slot: this.slot, boost: this.boost }; }
  /** Verdicts for every option of a kind, worked out once per change. */
  private rated(kind: A.Kind) { const k = `${kind}${this.slot}${this.boost}`; let m = this.ranks.get(k); if (!m) this.ranks.set(k, (m = new Map(A.rank(this.c, kind, this.ctx()).map((v) => [v.id, v])))); return m; }
  private tier(kind: A.Kind, id: string, cls = '') { return badge(this.rated(kind).get(id)?.tier ?? null, cls); }
  private sorted<T extends { id: string }>(kind: A.Kind, l: T[]): T[] { if (!this.best || !this.c.cls && kind !== 'class') return l; const m = this.rated(kind); return [...l].sort((a, b) => (m.get(b.id)?.score ?? -1) - (m.get(a.id)?.score ?? -1)); }
  private sortBtn() { return this.c.cls ? `<button class="sort" data-do="sort" aria-pressed="${this.best}" title="Sort by how well each option suits your hero">${icon('laurel-crown')}Best first</button>` : ''; }
  private tools(ph: string) { return `<div class="find">${this.search(ph)}${this.sortBtn()}</div>`; }
  private topPicks(kind: A.Kind, show: (id: string) => { name: string; art: string; on: boolean }, n = 3) {
    if ((this.q[this.step] ?? '').trim() || (!this.c.cls && kind !== 'class')) return '';
    const l: Pick[] = [...this.rated(kind).values()].slice(0, n).map((v) => ({ do: `${kind}|${v.id}`, v, ...show(v.id) }));
    if (kind === 'feat') { const a = A.bestAsi(this.c, this.boost), sc = A.asiScore(this.c, this.boost), b = this.c.boosts[this.boost]; if (a.gain > 0 && !R.boostSlots(this.c)[this.boost]?.featOnly) { l.push({ do: `asi2|${a.a},${a.b}`, name: A.asiName(a), art: icon('upgrade'), on: b?.kind === 'asi' && b.a === a.a && b.b === a.b, v: { id: '', score: Math.round(sc), tier: A.grade(sc), rated: false, pro: [A.weights(this.c)[a.a] > 5 ? 'Your key ability' : 'A solid boost'], con: [] } }); l.sort((x, y) => y.v.score - x.v.score); l.length = Math.min(n, l.length); } }
    return picks(this.c.cls && kind !== 'class' ? `Top picks for your ${CLASS[this.c.cls].name.toLowerCase()}` : `Top picks for your ${RACE[this.c.race].family.toLowerCase()}`, l);
  }
  /** One line under a heading: what the guide makes of the current choice. */
  private says(kind: A.Kind, id: string, section: string) {
    const v = this.rated(kind).get(id), k = this.c.cls; if (!v?.tier || !k) return '';
    return `<p class="says">${badge(v.tier)}<span>${A.TIER_WORD[v.tier]} for ${plural(k)}. <a href="${A.GUIDE[k].urls[section] ?? A.GUIDE[k].url}" target="_blank" rel="noopener">Read why on RPGBOT</a></span></p>`;
  }
  private styles() { return `<section class="styles"><h3>How do you want to play?</h3><div role="group" aria-label="Playstyle">${A.STYLES.map((x) => `<button data-do="style|${x.id}" aria-pressed="${this.c.style === x.id}" style="--a:${x.color}" title="${x.blurb}">${icon(x.icon)}<span>${x.name}</span></button>`).join('')}</div></section>`; }
  private review() {
    clearTimeout(this.reviewT);
    this.reviewT = window.setTimeout(() => { this.build = A.review(this.c); const b = document.querySelector('#build'); if (b) b.innerHTML = this.buildCard(); if (this.step === 'finish' && !document.activeElement?.matches('[data-in="name"]')) this.panel(); }, 60);
  }
  private buildCard() {
    const b = this.c.cls ? this.build : null; if (!b) return '';
    return `<div class="grade t-${b.tier}">${badge(b.tier, 'big')}<div><b>Build rating ${b.score}</b><u style="--v:${b.score / 100}"></u></div></div>${radar(A.shape(this.c))}${this.upgrades(b.upgrades.slice(0, 2))}`;
  }
  private upgrades(l: A.Upgrade[]) { return l.length ? `<h3>Upgrades</h3><div class="ups">${l.map((u) => `<button data-do="up|${this.build!.upgrades.indexOf(u)}" title="Make this change"><span>${esc(u.from)}</span><b>${esc(u.to)}</b></button>`).join('')}</div>` : ''; }
  private preview(kind: A.Kind, id: string): Partial<Character> {
    const c = this.c;
    switch (kind) {
      case 'race': return { race: id, look: 0, racePicks: c.cls ? A.bestRacePicks({ ...c, race: id }) : [] };
      case 'class': return { cls: id, sub: null };
      case 'sub': return { sub: id };
      case 'armor': return { armor: id || null };
      case 'weapon': return { [this.slot]: id };
      case 'feat': { const boosts = [...c.boosts]; for (let k = 0; k < this.boost; k++) boosts[k] ??= null; boosts[this.boost] = { kind: 'feat', id, a: A.halfPick(c, id, this.boost) }; return { boosts }; }
      default: return {};
    }
  }
  private nameOf(kind: A.Kind, id: string): string { return { race: () => RACE[id].name, class: () => CLASS[id].name, sub: () => SUBCLASSES.find((s) => s.id === id)!.name, bg: () => R.BACKGROUND[id].name, armor: () => (id ? R.ARMOR[id].name : 'No armor'), weapon: () => R.WEAPON[id].name, feat: () => R.FEAT[id].name, spell: () => R.SPELL[id].name }[kind](); }
  /** The inspect card beside the panel: rating, reasons, and what would change. */
  private tip(b: HTMLElement | null, focus = false) {
    const t = $('#tip'), [kind, id = ''] = (b?.dataset.do ?? '').split('|');
    if (!b || innerWidth <= 900 || this.auto || !['race', 'class', 'sub', 'bg', 'armor', 'weapon', 'feat', 'spell'].includes(kind) || (focus && !b.matches(':focus-visible'))) { t.classList.remove('on'); return; }
    const k = kind as A.Kind, on = b.getAttribute('aria-pressed') === 'true', v = A.verdict(this.c, k, id, this.ctx());
    const html = inspect(this.nameOf(k, id), k, k === 'class' ? id : this.c.cls, v, on ? [] : A.compare(this.c, { ...this.c, ...this.preview(k, id) }));
    if (!html) { t.classList.remove('on'); return; }
    t.innerHTML = html; t.classList.add('on');
    const r = b.getBoundingClientRect(), h = t.offsetHeight;
    t.style.left = `${$('#panel').getBoundingClientRect().right + 12}px`; t.style.top = `${Math.max(64, Math.min(innerHeight - h - 20, r.top + r.height / 2 - h / 2))}px`;
  }
  /** Play a list of choices out on the stage, one step at a time. */
  private async perform(moves: A.Move[]) {
    if (!moves.length) { this.toast(this.build?.upgrades.length ? 'Nothing left to choose. See Upgrades on the sheet.' : 'Nothing left to choose'); return; }
    const run = (this.auto = { skip: matchMedia('(prefers-reduced-motion: reduce)').matches }), before = JSON.stringify(this.c), depth = this.history.length, bar = $('#auto');
    const wait = (ms: number) => new Promise<void>((ok) => { const t0 = performance.now(), f = () => (run.skip || performance.now() - t0 > ms ? ok() : void setTimeout(f, 40)); f(); });
    document.body.classList.add('auto');
    try {
      for (const [i, m] of moves.entries()) {
        bar.innerHTML = `<b>Building: ${STEPS.find((s) => s.id === m.step)!.name.toLowerCase()}</b><u style="--v:${(i + 1) / moves.length}"></u><span>Click to skip</span>`;
        if (!run.skip) { this.go(m.step); await wait(450); }
        this.set(m.patch, run.skip ? undefined : { at: ({ armor: 'chest', weapons: 'main', feats: 'head', spells: 'main', background: 'feet' } as Record<string, Joint>)[m.step] ?? 'aura', sound: m.step === 'armor' || m.step === 'weapons' ? 'equip' : 'power' });
        await wait(1100);
      }
    } finally {
      this.auto = null; document.body.classList.remove('auto');
      this.history.length = Math.min(this.history.length, depth); this.history.push(before); // one undo takes it all back
    }
    this.build = A.review(this.c); this.go('finish'); sfx('power'); this.stage?.pulse('aura', '#ffd36b');
    this.toast(this.build ? `Build complete: rated ${this.build.tier}, ${this.build.score} out of 100` : 'Build complete');
  }
  private async openCodex() {
    const d = $<HTMLDialogElement>('#codex'); this.cx.cls = this.c.cls ?? this.cx.cls; this.cx.q = '';
    try { this.codex ??= (await import('../data/codex.json')).default as unknown as Codex; } catch { return this.toast('The codex did not load. Try again.'); }
    this.tip(null); this.drawCodex(); if (!d.open) d.showModal();
  }
  private drawCodex() {
    const c = this.c, d = $('#codex'), y = d.querySelector('.cx-tabs')?.scrollLeft ?? 0, low = (s: string) => s.toLowerCase().replace(/’/g, "'");
    const step: Record<string, [string, Set<string>]> = { Races: ['race', new Set(RACES.map((r) => low(r.name)))], Feats: ['feats', new Set(R.FEATS.map((f) => low(f.name)))], Spells: ['spells', new Set(R.spellList(c).map((s) => low(s.name)))], Subclasses: ['subclass', new Set(SUBCLASSES.filter((s) => s.cls === c.cls).map((s) => low(s.name)))] };
    const mine = new Set([RACE[c.race].name, R.activeSub(c)?.name ?? '', ...R.feats(c).map((f) => R.FEAT[f].name), ...R.chosenSpells(c).map((s) => s.name)].map(low));
    d.innerHTML = codexView(this.codex!, this.cx.cls, this.cx.tab, this.cx.group, this.cx.q, (sec, name) => (this.cx.cls === c.cls && step[sec]?.[1].has(low(name)) && (sec !== 'Feats' || R.boostSlots(c).length) ? `cxgo|${step[sec][0]}:${sec === 'Subclasses' ? '' : name}` : null), this.cx.cls === c.cls ? mine : new Set());
    d.querySelector('.cx-tabs')!.scrollLeft = y;
  }

  // ── chrome ────────────────────────────────────────────────────

  private top() {
    $('#top').innerHTML = `<h1>Creator</h1><div class="tools">
      <button data-do="auto" class="gold" title="Fill in everything you have not chosen yet with the best options">${icon('fairy-wand')}<span>Auto-build</span></button>
      <button data-do="codex" title="Tier lists for every class">${icon('open-book')}<span>Codex</span></button>
      <button data-do="random" title="Random hero">${icon('perspective-dice-six')}<span>Random</span></button>
      <button data-do="undo" title="Undo (Ctrl+Z)">${icon('backward-time')}<span>Undo</span></button>
      <button data-do="sound" title="Sound" aria-pressed="${soundOn()}">${icon(soundOn() ? 'sound-on' : 'sound-off')}<span>${soundOn() ? 'Sound on' : 'Sound off'}</span></button>
      <button data-do="sheet" class="only-small">${icon('scroll-unfurled')}<span>Sheet</span></button></div>`;
  }
  private rail() {
    const t = R.todo(this.c);
    const value: Record<string, string> = { race: RACE[this.c.race].name, class: this.c.cls ? CLASS[this.c.cls].name : '', subclass: R.activeSub(this.c)?.name ?? '', background: this.c.bg ? R.BACKGROUND[this.c.bg].name : '', armor: this.c.armor ? R.ARMOR[this.c.armor].name : '', weapons: this.c.main ? R.WEAPON[this.c.main].name : '' };
    $('#rail').innerHTML = STEPS.map((s) => `<button data-do="go|${s.id}" ${s.id === this.step ? 'aria-current="step"' : ''} class="${t[s.id] ? 'todo' : ''}" title="${esc(t[s.id] ?? value[s.id] ?? s.name)}">${icon(s.icon)}<span>${s.name}</span></button>`).join('');
  }
  private plate() {
    const c = this.c, sub = R.activeSub(c), i = STEPS.findIndex((s) => s.id === this.step);
    $('#plate').innerHTML = `<button class="step-btn" data-do="prev" ${i ? '' : 'disabled'} aria-label="Previous step"><kbd>Q</kbd><span>${STEPS[i - 1]?.name ?? ''}</span></button>
      <div class="name"><b>${esc(c.name.trim() || RACE[c.race].name)}</b><i>Level ${c.level} ${RACE[c.race].name}${c.cls ? ` ${CLASS[c.cls].name}` : ''}${sub ? `<em>${sub.name}</em>` : ''}</i></div>
      <button class="step-btn" data-do="next" ${i < STEPS.length - 1 ? '' : 'disabled'} aria-label="Next step"><span>${STEPS[i + 1]?.name ?? ''}</span><kbd>E</kbd></button>`;
  }
  private sheet() {
    const c = this.c, s = R.scores(c), ac = R.armorClass(c), k = R.casting(c), sv = R.saves(c), at = R.attacks(c);
    const traits = [RACE[c.race].traits, ...R.classFeatures(c).map((f) => f.name), ...R.feats(c).map((f) => R.FEAT[f].name)].filter(Boolean).join(', ');
    $('#sheet').innerHTML = `<div class="sheet-in">
      <div class="lvl"><button data-do="lvl|-1" ${c.level <= 1 ? 'disabled' : ''} aria-label="Level down">−</button><label><span>Level</span><b>${c.level}</b><input type="range" min="1" max="20" value="${c.level}" data-in="level" aria-label="Level"></label><button data-do="lvl|1" ${c.level >= 20 ? 'disabled' : ''} aria-label="Level up">+</button></div>
      <div id="build">${this.buildCard()}</div>
      <div class="vitals"><div title="${ac.from}"><b>${ac.ac}</b><span>Armor class</span></div><div><b>${c.cls ? R.hitPoints(c) : '–'}</b><span>Hit points</span></div><div><b>${R.speed(c)}</b><span>Speed</span></div><div><b>${R.sign(R.initiative(c))}</b><span>Initiative</span></div></div>
      <div class="abils">${ABILITIES.map((a) => `<div style="--a:${ABILITY_COLOR[a]}" title="${ABILITY_NAME[a]}"><span>${a}</span><b>${s[a]}</b><i>${R.sign(R.mod(s[a]))}</i><small class="${sv[a].p ? 'p' : ''}" title="Saving throw">save ${R.sign(sv[a].v)}</small></div>`).join('')}</div>
      ${at.length ? `<h3>Attacks</h3><ul class="atk">${at.map((x) => `<li class="${x.proficient ? '' : 'bad'}"><b>${x.name}</b><span>${R.sign(x.hit)}</span><i>${x.dmg}${x.note ? ` <small>${x.note}</small>` : ''}${x.proficient ? '' : ' <small>not proficient</small>'}</i></li>`).join('')}</ul>` : ''}
      ${k ? `<h3>Spellcasting</h3><div class="cast"><div><b>${k.dc}</b><span>Save DC</span></div><div><b>${R.sign(k.atk)}</b><span>To hit</span></div><div class="slots">${(k.pact ? [[k.pact.lvl, k.pact.n]] : k.slots.map((n, i) => [i + 1, n])).map(([l, n]) => `<span title="Level ${l} slots"><i>${l}</i>${'<u></u>'.repeat(n)}</span>`).join('')}</div></div>` : ''}
      <h3>Skills <small>passive Perception ${R.passivePerception(c)}</small></h3><ul class="skills">${R.skills(c).map((x) => `<li class="${x.p ? 'p' : ''}"><span>${x.name}</span><b>${R.sign(x.v)}</b></li>`).join('')}</ul>
      ${traits ? `<h3>Traits</h3><p class="traits">${traits}</p>` : ''}
    </div>`;
  }
  private callouts(p: (j: Joint) => { x: number; y: number }) {
    const c = this.c, show = innerWidth > 900 && this.step !== 'abilities' && !!(this.step === 'armor' || this.step === 'weapons');
    const items: [Joint, string, string, number][] = [];
    if (show) {
      if (c.armor) items.push(['chest', R.ARMOR[c.armor].name, 'go|armor', 1]);
      if (c.main) items.push(['main', R.WEAPON[c.main].name, 'go|weapons', -1]);
      if (c.shield || c.off) items.push(['off', c.shield ? 'Shield' : R.WEAPON[c.off!].name, c.shield ? 'go|armor' : 'go|weapons', 1]);
    }
    const key = items.map((i) => i.join()).join(';'), el = $('#callouts');
    if (el.dataset.k !== key) { el.dataset.k = key; el.innerHTML = items.map(([, n, d, s]) => `<button data-do="${d}" class="${s < 0 ? 'l' : 'r'}"><i></i><span>${n}</span></button>`).join(''); }
    items.forEach(([j, , , s], i) => { const q = p(j), b = el.children[i] as HTMLElement; b.style.transform = `translate(${(q.x + (j === 'chest' ? 0 : s * 10)).toFixed(1)}px,${(q.y + (j === 'chest' ? -30 : 20)).toFixed(1)}px)`; });
  }

  // ── panels ────────────────────────────────────────────────────

  private panel(fresh = false) {
    const p = $('#panel'), y = p.querySelector('.scroll')?.scrollTop ?? 0, py = p.scrollTop, act = document.activeElement as HTMLElement | null, keep = act && p.contains(act) ? act.dataset.do ?? (act.dataset.in ? `in:${act.dataset.in}${act.dataset.ab ?? ''}` : '') : '';
    const f = (this as unknown as Record<string, () => { head: string; body?: string }>)[`p_${this.step}`].call(this);
    p.innerHTML = `<div class="head">${f.head}</div><div class="scroll">${f.body ?? ''}</div>`;
    const s = p.querySelector('.scroll')!;
    if (fresh) { p.classList.remove('in'); void p.offsetWidth; p.classList.add('in'); if (innerWidth > 900 && this.step !== 'finish' && !s.querySelector('.picks')) s.querySelector('[aria-pressed="true"]')?.scrollIntoView({ block: 'center' }); else p.scrollTop = 0; } else { s.scrollTop = y; p.scrollTop = py; }
    if (keep) (keep.startsWith('in:') ? [...p.querySelectorAll<HTMLElement>('[data-in]')].find((x) => `in:${x.dataset.in}${x.dataset.ab ?? ''}` === keep) : p.querySelector<HTMLElement>(`[data-do="${CSS.escape(keep)}"]`))?.focus({ preventScroll: true });
  }
  /** Re-run just the list, so typing in a search box never loses focus. */
  private list() { const f = (this as unknown as Record<string, () => { head: string; body?: string }>)[`p_${this.step}`].call(this); $('#panel .scroll').innerHTML = f.body || '<p class="none">Nothing matches.</p>'; }
  private search(ph: string) { return `<input class="search" type="search" placeholder="${ph}" aria-label="${ph}" value="${esc(this.q[this.step] ?? '')}" data-in="q">`; }
  private match(...s: string[]) { const q = (this.q[this.step] ?? '').trim().toLowerCase(); return !q || s.join(' ').toLowerCase().includes(q); }
  private asi(r: (typeof RACES)[0]) { return [...Object.entries(r.asi).map(([a, n]) => `<span class="chip" style="--a:${ABILITY_COLOR[a as Ability]}">${a} ${R.sign(n)}</span>`), r.pick ? `<span class="chip">+1 to ${r.pick} of your choice</span>` : ''].join(''); }

  p_race() {
    const c = this.c, r = RACE[c.race], fam = RACES.filter((x) => x.family === r.family);
    const families = [...new Set(RACES.map((x) => x.family))];
    const head = `<h2>${r.name}</h2><p>${r.blurb}</p>
      ${fam.length > 1 ? `<div class="chips">${fam.map((f) => `<button data-do="race|${f.id}" aria-pressed="${f.id === r.id}">${f.name.replace(/^Dragonborn \((.+)\)$/, '$1')}</button>`).join('')}</div>` : ''}
      <div class="chips plain">${this.asi(r)}<span class="chip">${r.size === 'S' ? 'Small' : 'Medium'}</span><span class="chip">${r.speed} ft${r.move ? `, ${r.move.replace(/(\d+)([SFC])/, (_, n, k) => `${{ S: 'swim', F: 'fly', C: 'climb' }[k as 'S']} ${n}`)}` : ''}</span></div>
      ${r.traits ? `<p class="small">${r.traits}. Speaks ${r.langs}.</p>` : `<p class="small">Speaks ${r.langs}.</p>`}
      ${r.pick ? `<div class="chips"><em>+1 to</em>${R.racePickOptions(c).map((a) => `<button data-do="rpick|${a}" aria-pressed="${c.racePicks.includes(a)}" style="--a:${ABILITY_COLOR[a]}">${a}</button>`).join('')}${c.cls ? '<button data-do="bestpicks">Choose for me</button>' : ''}</div>` : ''}
      ${r.looks.length > 1 ? `<div class="looks" role="group" aria-label="Appearance">${r.looks.map((l, i) => `<button data-do="look|${i}" aria-pressed="${i === c.look}" title="${LOOKS[l].label}"><img src="${BASE}thumbs/${l}.webp" alt="${LOOKS[l].label}"></button>`).join('')}</div>` : ''}
      ${this.says('race', r.id, 'Races')}${this.tools('Search races')}`;
    const m0 = c.cls ? this.rated('race') : new Map<string, A.Verdict>(), sc = (x: { id: string }) => m0.get(x.id)?.score ?? 0;
    // each family shows its best member for the class, and best families come first
    const fams = families.map((f) => { const m = RACES.filter((x) => x.family === f); return { f, m, a: c.cls && this.best ? m.reduce((x, y) => (sc(y) > sc(x) ? y : x)) : m[0] }; });
    if (c.cls && this.best) fams.sort((x, y) => sc(y.a) - sc(x.a));
    const thumb = (id: string) => `<img src="${BASE}thumbs/${RACE[id].looks[0]}.webp" alt="">`;
    const body = `${c.cls ? this.topPicks('race', (id) => ({ name: RACE[id].name, art: thumb(id), on: id === r.id })) : this.styles()}<div class="roster">${fams.map(({ f, m, a }) => { if (!this.match(f, ...m.map((x) => x.name + x.traits))) return ''; const on = f === r.family; return `<button class="card" data-do="race|${on ? r.id : a.id}" aria-pressed="${on}"><span class="tile"></span><img loading="lazy" src="${BASE}thumbs/${a.looks[0]}.webp" alt="" ${a.tint ? 'class="tinted"' : ''}><b>${f}</b>${badge(m0.get(on ? r.id : a.id)?.tier ?? null, 'corner')}</button>`; }).join('')}</div>`;
    return { head, body };
  }
  p_class() {
    const c = this.c, k = c.cls ? CLASS[c.cls] : null;
    return { head: k ? `<h2>${k.name}</h2><p>${k.blurb}</p><div class="chips plain"><span class="chip">d${k.hd} hit die</span><span class="chip">${k.saves.map((a) => ABILITY_NAME[a]).join(' and ')} saves</span>${k.cast ? `<span class="chip">Casts with ${ABILITY_NAME[k.cast.ability]}</span>` : ''}</div><button class="cta" data-do="ideal" title="Starts over with the best race, scores, gear, feats and spells for a level ${c.level} ${k.name.toLowerCase()}">Build the best ${k.name.toLowerCase()}</button>` : `<h2>Class</h2><p>What your hero does, and the power that surrounds them.</p>`,
      body: `${this.styles()}${this.topPicks('class', (id) => ({ name: CLASS[id].name, art: icon(CLASS[id].icon), on: id === c.cls }))}<h3>All classes</h3><div class="rows two">${(c.style ? this.sorted('class', CLASSES) : CLASSES).map((x) => `<button class="row" data-do="class|${x.id}" aria-pressed="${x.id === c.cls}" style="--a:${x.color}">${icon(x.icon)}<span><b>${x.name}</b><i>${x.blurb}</i></span>${this.tier('class', x.id)}</button>`).join('')}</div>` };
  }
  p_subclass() {
    const c = this.c; if (!c.cls) return { head: `<h2>Subclass</h2><p>Choose a class first.</p><button class="cta" data-do="go|class">Choose a class</button>` };
    const k = CLASS[c.cls], open = R.subUnlocked(c), s = R.activeSub(c);
    return { head: `<h2>${s?.name ?? k.subLabel}</h2><p>${s?.blurb ?? (open ? `Shapes what your ${k.name.toLowerCase()} becomes.` : `${k.name}s choose at level ${k.subLevel}.`)}</p>${s ? this.says('sub', s.id, 'Subclasses') : ''}${open ? '' : `<button class="cta" data-do="unlock|${k.subLevel}">Raise to level ${k.subLevel}</button>`}`,
      body: `${open ? this.topPicks('sub', (id) => { const x = SUBCLASSES.find((q) => q.id === id)!; return { name: x.name.replace(/^(Path|Way|Oath|College|Circle|School) of (the )?/, ''), art: icon(x.icon), on: s?.id === id }; }) : ''}<h3 class="split">All of them ${this.sortBtn()}</h3><div class="rows">${this.sorted('sub', SUBCLASSES.filter((x) => x.cls === c.cls)).map((x) => `<button class="row" data-do="sub|${x.id}" ${open ? '' : 'disabled'} aria-pressed="${s?.id === x.id}" style="--a:${x.c1}">${icon(x.icon)}<span><b>${x.name} <small>${x.src}</small></b><i>${x.blurb}</i></span>${this.tier('sub', x.id)}</button>`).join('')}</div>` };
  }
  p_abilities() {
    const c = this.c, s = R.scores(c), left = 27 - R.pointsSpent(c.base);
    const head = `<h2>Abilities</h2><p>Each score lights its part of the body.</p><div class="seg" role="group" aria-label="Method">${([['array', 'Standard array'], ['points', 'Point buy'], ['free', 'Manual']] as const).map(([m, n]) => `<button data-do="method|${m}" aria-pressed="${c.method === m}">${n}</button>`).join('')}</div>
      <div class="chips">${c.method === 'points' ? `<span class="chip ${left ? 'hot' : ''}">${left} of 27 points left</span>` : ''}${c.method === 'free' ? '<button data-do="roll">Roll 4d6, drop lowest</button>' : ''}${c.cls ? `<button data-do="suggest">Best spread for ${CLASS[c.cls].name.toLowerCase()}</button>` : ''}</div>`;
    const arrayOk = c.method === 'array';
    const body = `<div class="abl">${ABILITIES.map((a) => { const extra = s[a] - c.base[a], w = c.cls ? A.weights(c)[a] : 0; const prim = c.cls && CLASS[c.cls].primary.includes(a); return `<div class="abl-row" data-ab="${a}" style="--a:${ABILITY_COLOR[a]};--v:${Math.min(1, s[a] / 20)}"><span class="an"><b>${ABILITY_NAME[a]} ${c.cls ? badge(w >= 4.4 ? 'S' : w >= 2.5 ? 'A' : w >= 0.9 ? 'B' : 'C') : ''}</b><i>${prim ? 'Key ability' : ''}${extra ? `${prim ? ', ' : ''}${R.sign(extra)} bonus` : ''}</i></span>
      ${arrayOk ? `<select data-in="arr" data-ab="${a}" aria-label="${ABILITY_NAME[a]} base score">${[...new Set([...R.STANDARD, c.base[a]])].map((n) => `<option ${n === c.base[a] ? 'selected' : ''}>${n}</option>`).join('')}</select>` : `<span class="stepper"><button data-do="base|${a},-1" aria-label="Lower ${ABILITY_NAME[a]}">−</button><b>${c.base[a]}</b><button data-do="base|${a},1" aria-label="Raise ${ABILITY_NAME[a]}">+</button></span>`}
      <span class="tot"><b>${s[a]}</b><i>${R.sign(R.mod(s[a]))}</i></span></div>`; }).join('')}</div>`;
    return { head, body };
  }
  p_background() {
    const c = this.c, b = c.bg ? R.BACKGROUND[c.bg] : null, sb = R.skillBudget(c);
    const left = sb.total - c.skills.length;
    const skills = c.cls || b ? `<details class="skillpick" ${left ? 'open' : ''}><summary>Skills <span class="chip ${left ? 'hot' : ''}">${left ? `${left} to choose` : 'done'}</span></summary><div class="chips">${Object.entries(R.SKILLS).map(([n, a]) => sb.fixed.includes(n) ? `<span class="chip fixed" style="--a:${ABILITY_COLOR[a]}">${n}</span>` : `<button data-do="skill|${n}" style="--a:${ABILITY_COLOR[a]}" aria-pressed="${c.skills.includes(n)}" ${c.skills.includes(n) || R.skillsFit(c, [...c.skills, n]) ? '' : 'disabled'}>${n}</button>`).join('')}${left && c.cls ? '<button class="gold" data-do="skills">Choose for me</button>' : ''}</div></details>` : '';
    return { head: `<h2>${b?.name ?? 'Background'}</h2>${b ? `<div class="chips plain">${b.tools !== 'None' ? `<span class="chip">${b.tools}</span>` : ''}${b.langs !== 'None' ? `<span class="chip">Languages: ${b.langs.toLowerCase()}</span>` : ''}<span class="chip">${b.gold}</span></div>` : '<p>Where they come from. It sets the scene around your hero too.</p>'}${skills}${this.tools('Search backgrounds or skills')}`,
      body: `${this.topPicks('bg', (id) => ({ name: R.BACKGROUND[id].name, art: `<img class="sq" src="${BASE}floor/${R.BACKGROUND[id].floor}.jpg" alt="">`, on: id === c.bg }))}<div class="rows two">${this.sorted('bg', R.BACKGROUNDS).filter((x) => this.match(x.name, x.skills.join(' '), x.src)).map((x) => `<button class="row pic" data-do="bg|${x.id}" aria-pressed="${x.id === c.bg}" style="--pic:url(${BASE}floor/${x.floor}.jpg)"><span><b>${x.name} <small>${x.src}</small></b><i>${[...x.skills, x.choose ? `choose ${x.choose.n}` : ''].filter(Boolean).join(', ')}</i></span>${this.tier('bg', x.id)}</button>`).join('')}</div>` };
  }
  p_armor() {
    const c = this.c, pr = R.proficiencies(c), shell = RACE[c.race].ac === 'tortle', a = c.armor ? R.ARMOR[c.armor] : null, now = R.armorClass(c), w = c.main ? R.WEAPON[c.main] : null;
    const warn = [a && !R.armorProficient(c, a) && `Not proficient with ${a.kind} armor: disadvantage on Strength and Dexterity rolls, and no spellcasting.`, a && a.str > R.scores(c).str && RACE[c.race].family !== 'Dwarf' && `Needs Strength ${a.str}, or speed drops by 10 ft.`, a?.noisy && 'Disadvantage on Stealth.', c.shield && !pr.armor.has('shield') && 'Not proficient with shields.', c.shield && w?.props.includes('two-handed') && R.handsProblem(c), c.cls === 'monk' && (a || c.shield) && 'Armor and shields switch off Martial Arts and Unarmored Defense.', c.cls === 'barbarian' && a?.kind === 'heavy' && 'Heavy armor blocks the benefits of rage.'].filter(Boolean);
    const ac = (id: string | null) => R.armorClass({ ...c, armor: id }).ac;
    return { head: `<h2>Armor</h2><p>Armor class <b>${now.ac}</b> from ${now.from.toLowerCase()}.</p>${warn.map((x) => `<p class="warn">${icon('hazard-sign')}${x}</p>`).join('')}<button class="toggle" data-do="shield" aria-pressed="${c.shield}">${icon('round-shield')}<span>Shield</span><i>${c.shield ? 'Equipped' : '+2 AC'}</i></button>`,
      body: shell ? '<p class="none">A tortle\'s shell gives AC 17, and no armor fits over it.</p>' : `${this.topPicks('armor', (id) => ({ name: this.nameOf('armor', id), art: icon(id ? R.ARMOR[id].icon : 'body-height'), on: (c.armor ?? '') === id }))}<div class="rows"><button class="row" data-do="armor|" aria-pressed="${!a}">${icon('body-height')}<span><b>No armor</b><i>Clothes</i></span>${this.tier('armor', '')}<u>${ac(null)}</u></button>${(['light', 'medium', 'heavy'] as const).map((k) => `<h3>${k[0].toUpperCase() + k.slice(1)} ${pr.armor.has(k) ? '' : '<small>not proficient</small>'}</h3>${R.ARMORS.filter((x) => x.kind === k).map((x) => `<button class="row ${pr.armor.has(k) ? '' : 'dim'}" data-do="armor|${x.id}" aria-pressed="${x.id === c.armor}">${icon(x.icon)}<span><b>${x.name}</b><i>${[x.cost, x.weight, x.str && `Str ${x.str}`, x.noisy && 'noisy'].filter(Boolean).join(', ')}</i></span>${this.tier('armor', x.id)}<u>${ac(x.id)}</u></button>`).join('')}`).join('')}</div>` };
  }
  p_weapons() {
    const c = this.c, hp = R.handsProblem(c), cur = c[this.slot];
    const slot = (k: 'main' | 'off', n: string) => { const w = c[k] ? R.WEAPON[c[k]!] : null; return `<button data-do="slot|${k}" aria-pressed="${this.slot === k}">${icon(w?.icon ?? 'sword-brandish')}<span><i>${n}</i><b>${w?.name ?? 'Empty'}</b></span></button>`; };
    const groups: [string, (w: R.Weapon) => boolean][] = [['Simple melee', (w) => !w.martial && !w.ranged], ['Martial melee', (w) => w.martial && !w.ranged], ['Simple ranged', (w) => !w.martial && w.ranged], ['Martial ranged', (w) => w.martial && w.ranged]];
    return { head: `<h2>Weapons</h2><div class="hands">${slot('main', 'Main hand')}${slot('off', 'Second weapon')}</div>${hp ? `<p class="warn">${icon('hazard-sign')}${hp}</p>` : ''}${this.tools('Search weapons, like finesse or reach')}`,
      body: this.topPicks('weapon', (id) => ({ name: R.WEAPON[id].name, art: icon(R.WEAPON[id].icon), on: cur === id })) + groups.map(([n, f]) => { const l = this.sorted('weapon', R.WEAPONS).filter((w) => f(w) && this.match(w.name, w.type, w.props.join(' '))); return l.length ? `<h3>${n}</h3><div class="grid3">${l.map((w) => { const p = R.weaponProficient(c, w), at = R.attack(c, w); return `<button class="wep ${p ? '' : 'dim'}" data-do="weapon|${w.id}" aria-pressed="${cur === w.id}" aria-label="${esc(`${w.name}. ${R.sign(at.hit)} to hit, ${at.dmg}. ${w.props.join(', ')}. ${w.cost}${p ? '' : '. Not proficient'}`)}">${icon(w.icon)}<b>${w.name}</b><i>${w.dice === '0' ? 'restrains' : `${w.dice} ${w.type}`}</i>${this.tier('weapon', w.id, 'corner')}</button>`; }).join('')}</div>` : ''; }).join('') };
  }
  p_feats() {
    const c = this.c, slots = R.boostSlots(c);
    if (!slots.length) { const n = 4; return { head: `<h2>Feats</h2><p>${c.cls ? 'Your first feat or ability boost comes at level 4.' : 'Choose a class first.'} Variant humans get a feat at level 1.</p>${c.cls ? `<button class="cta" data-do="unlock|${n}">Raise to level ${n}</button>` : '<button class="cta" data-do="go|class">Choose a class</button>'}` }; }
    if (this.boost >= slots.length) this.boost = 0;
    const i = this.boost, b = c.boosts[i], taken = R.feats(c), f = b?.kind === 'feat' ? R.FEAT[b.id] : null, sc = R.scores(c);
    return { head: `<h2>${f?.name ?? 'Feats'}</h2>${f ? `<p>${f.desc}</p>` : '<p>Take a feat, or raise two abilities by 1 (or one by 2).</p>'}
      <div class="chips">${slots.map((s, k) => { const x = c.boosts[k]; return `<button class="bslot" data-do="bslot|${k}" aria-pressed="${k === i}">${icon(x?.kind === 'feat' ? R.FEAT[x.id].icon : x ? 'upgrade' : 'star-medal')}<span><i>Level ${s.level}</i><b>${x?.kind === 'feat' ? R.FEAT[x.id].name : x ? (x.a === x.b ? `${x.a} +2`.toUpperCase() : `${x.a}, ${x.b} +1`.toUpperCase()) : 'Empty'}</b></span></button>`; }).join('')}</div>
      ${f?.half ? `<div class="chips"><em>+1 to</em>${f.half.map((a) => `<button data-do="feata|${a}" aria-pressed="${b?.kind === 'feat' && b.a === a}" style="--a:${ABILITY_COLOR[a]}">${a}</button>`).join('')}</div>` : ''}
      ${slots[i].featOnly || f ? '' : `<div class="chips"><em>Raise</em>${ABILITIES.map((a) => `<button data-do="asi|${a}" style="--a:${ABILITY_COLOR[a]}" aria-pressed="${b?.kind === 'asi' && (b.a === a || b.b === a)}" ${sc[a] >= 20 ? 'disabled' : ''}>${a}</button>`).join('')}</div>`}
      ${f ? this.says('feat', f.id, 'Feats') : ''}${this.tools('Search feats')}`,
      body: `${this.topPicks('feat', (id) => ({ name: R.FEAT[id].name, art: icon(R.FEAT[id].icon), on: f?.id === id }))}<div class="rows">${this.sorted('feat', R.FEATS).map((x) => ({ x, why: R.featBlocked(c, x) })).filter(({ x }) => this.match(x.name, x.desc)).sort((p, q) => +!!p.why - +!!q.why).map(({ x, why }) => { const on = f?.id === x.id, used = !on && taken.includes(x.id); return `<button class="row feat" data-do="feat|${x.id}" aria-pressed="${on}" ${(why || used) && !on ? 'disabled' : ''}>${icon(x.icon)}<span><b>${x.name}${why ? ` <small>${why}</small>` : used ? ' <small>taken</small>' : ''}</b><i>${x.desc}</i></span>${this.tier('feat', x.id)}</button>`; }).join('')}</div>` };
  }
  p_spells() {
    const c = this.c, k = R.casting(c);
    if (!k) return { head: `<h2>Spells</h2><p>${c.cls === 'paladin' || c.cls === 'ranger' ? `${CLASS[c.cls].name}s start casting at level 2.` : c.cls ? `${CLASS[c.cls].name}s rely on other talents${c.cls === 'fighter' ? ', unless they become an Eldritch Knight' : c.cls === 'rogue' ? ', unless they become an Arcane Trickster' : ''}.` : 'Choose a class first.'}</p>${c.cls === 'paladin' || c.cls === 'ranger' ? '<button class="cta" data-do="unlock|2">Raise to level 2</button>' : ''}` };
    const all = R.spellList(c), ch = R.chosenSpells(c), ct = ch.filter((s) => !s.lvl).length, kn = ch.length - ct, lv = [...new Set(all.map((s) => s.lvl))];
    if (this.spellLvl > k.maxLvl) this.spellLvl = -1;
    const list = (this.best ? this.sorted('spell', all).sort((x, y) => x.lvl - y.lvl) : all).filter((s) => (this.spellLvl < 0 || (this.spellLvl === 99 ? false : s.lvl === this.spellLvl)) && this.match(s.name, s.school, s.el ?? ''));
    let last = -1;
    return { head: `<h2>Spells</h2><div class="chips plain"><span class="chip ${ct < k.cantrips ? 'hot' : ''}">${ct} of ${k.cantrips} cantrips</span><span class="chip ${kn < k.known ? 'hot' : ''}">${kn} of ${k.known} spells ${k.prepared ? 'prepared' : 'known'}</span></div><div class="chips"><button data-do="slvl|-1" aria-pressed="${this.spellLvl < 0}">All</button>${lv.map((l) => `<button data-do="slvl|${l}" aria-pressed="${this.spellLvl === l}">${l || 'Cantrips'}</button>`).join('')}</div>${ct < k.cantrips || kn < k.known ? '<button class="cta" data-do="fillspells">Fill the rest with the best</button>' : ''}${this.tools('Search spells, like fire or illusion')}`,
      body: `<div class="rows">${list.map((s) => { const hd = s.lvl !== last ? `<h3>${s.lvl ? `Level ${s.lvl}` : 'Cantrips'}</h3>` : ''; last = s.lvl; return `${hd}<button class="row spell" data-do="spell|${s.id}" aria-pressed="${c.spells.includes(s.id)}" style="--a:${ELEMENT[s.el ?? ''] ?? SCHOOL[s.school]}">${icon(SCHOOL_ICON[s.school])}<span><b>${s.name} <small>${s.school}</small></b><i>${s.cast}, ${s.range.toLowerCase()}, ${s.dur.toLowerCase()}</i>${s.text ? `<em>${esc(s.text)}</em>` : ''}</span>${this.tier('spell', s.id)}</button>`; }).join('')}</div>` };
  }
  p_finish() {
    const c = this.c, t = R.todo(c), sv = store.saves(); delete t.finish;
    return { head: `<h2>Finish</h2><div class="namebox"><input data-in="name" maxlength="40" placeholder="Name your hero" aria-label="Name" value="${esc(c.name)}"><button data-do="rname" title="Random name" aria-label="Random name">${icon('perspective-dice-six')}</button></div>`,
      body: `${this.build ? `<div class="parts"><div class="grade t-${this.build.tier}">${badge(this.build.tier, 'big')}<div><b>Build rating ${this.build.score}</b><u style="--v:${this.build.score / 100}"></u></div></div>${this.build.parts.map((p) => `<button data-do="go|${p.step}" class="t-${A.grade(p.score)}"><span>${p.name}</span><u style="--v:${p.score / 100}"></u><b>${p.score}</b></button>`).join('')}</div>${this.upgrades(this.build.upgrades.slice(0, 4))}` : ''}${Object.keys(t).length ? `<h3>Still to choose</h3><div class="rows">${Object.entries(t).map(([k, v]) => `<button class="row slim" data-do="go|${k}">${icon(STEPS.find((s) => s.id === k)!.icon)}<span><b>${v}</b></span></button>`).join('')}</div>` : `<p class="done">${icon('laurel-crown')}Ready for adventure.</p>`}
      <h3>Alignment</h3><div class="align">${ALIGN.map((a) => `<button data-do="align|${a}" aria-pressed="${c.alignment === a}">${a}</button>`).join('')}</div>
      <h3>Take them with you</h3><div class="acts"><button class="cta" data-do="save">Save hero</button><button data-do="print">PDF sheet</button><button data-do="png">Save picture</button><button data-do="share">Copy link</button><button data-do="json">Export file</button><label class="btn">Import file<input type="file" accept=".json,application/json" data-in="file"></label><button data-do="token">PanGaia token</button><button data-do="new">New hero</button></div>
      ${sv.length ? `<h3>Saved heroes</h3><div class="rows">${sv.map((s) => `<div class="saved"><button class="row slim" data-do="load|${s.id}"><img src="${BASE}thumbs/${RACE[s.c.race].looks[s.c.look] ?? RACE[s.c.race].looks[0]}.webp" alt=""><span><b>${esc(s.c.name)}</b><i>Level ${s.c.level} ${RACE[s.c.race].name}${s.c.cls ? ` ${CLASS[s.c.cls].name}` : ''}</i></span></button><button class="x" data-do="del|${s.id}" aria-label="Delete ${esc(s.c.name)}">×</button></div>`).join('')}</div>` : ''}
      <p class="credits">2014 rules, single class. Spell text from the SRD 5.1 by Wizards of the Coast, CC BY 4.0. Race, subclass, feat and spell ratings by <a href="https://rpgbot.net" target="_blank" rel="noopener">RPGBOT</a>. Icons from game-icons.net, CC BY 3.0. Unofficial fan project, not affiliated with Wizards of the Coast.</p>` };
  }
}
