// D&D 5e (2014) character maths. Pure functions over a Character; no DOM.
import { CLASS, SUBCLASS } from './data/classes';
import { RACE } from './data/races';
import content from './data/content.json';

export type Ability = 'str' | 'dex' | 'con' | 'int' | 'wis' | 'cha';
export const ABILITIES: Ability[] = ['str', 'dex', 'con', 'int', 'wis', 'cha'];
export const ABILITY_NAME: Record<Ability, string> = { str: 'Strength', dex: 'Dexterity', con: 'Constitution', int: 'Intelligence', wis: 'Wisdom', cha: 'Charisma' };
export const SKILLS: Record<string, Ability> = { Acrobatics: 'dex', 'Animal Handling': 'wis', Arcana: 'int', Athletics: 'str', Deception: 'cha', History: 'int', Insight: 'wis', Intimidation: 'cha', Investigation: 'int', Medicine: 'wis', Nature: 'int', Perception: 'wis', Performance: 'cha', Persuasion: 'cha', Religion: 'int', 'Sleight of Hand': 'dex', Stealth: 'dex', Survival: 'wis' };

export interface Armor { id: string; name: string; kind: 'light' | 'medium' | 'heavy'; ac: number; str: number; noisy: boolean; cost: string; weight: string; icon: string }
export interface Weapon { id: string; name: string; dice: string; type: string; props: string[]; versatile?: string; range?: string; martial: boolean; ranged: boolean; cost: string; mesh: string; icon: string; len: number }
export interface Feat { id: string; name: string; pre: string; desc: string; half?: Ability[]; icon: string }
export interface Background { id: string; name: string; skills: string[]; choose: { n: number; from: string[] | 'any' } | null; langs: string; tools: string; gold: string; src: string; bg: string; floor: string }
export interface Spell { id: string; name: string; lvl: number; school: string; cls: string[]; cast: string; range: string; dur: string; comp: string; el?: string; text?: string }

export const ARMORS = content.armors as Armor[];
export const WEAPONS = content.weapons as Weapon[];
export const FEATS = content.feats as Feat[];
export const BACKGROUNDS = content.backgrounds as Background[];
export const SPELLS = content.spells as Spell[];
const by = <T extends { id: string }>(l: T[]) => Object.fromEntries(l.map((x) => [x.id, x])) as Record<string, T>;
export const ARMOR = by(ARMORS), WEAPON = by(WEAPONS), FEAT = by(FEATS), BACKGROUND = by(BACKGROUNDS), SPELL = by(SPELLS);

/** One ability-score-improvement slot: two +1s, or a feat (with its +1 when it has one). */
export type Boost = { kind: 'asi'; a: Ability; b: Ability } | { kind: 'feat'; id: string; a?: Ability } | null;

export interface Character {
  name: string; race: string; look: number; cls: string | null; sub: string | null; level: number;
  base: Record<Ability, number>; method: 'array' | 'points' | 'free'; racePicks: Ability[];
  bg: string | null; skills: string[]; armor: string | null; shield: boolean; main: string | null; off: string | null;
  boosts: Boost[]; spells: string[]; alignment: string;
  /** how the player likes to fight; tilts the build guide */
  style: string | null;
}
export const blank = (): Character => ({ name: '', race: 'human', look: 0, cls: null, sub: null, level: 1, base: { str: 15, dex: 14, con: 13, int: 12, wis: 10, cha: 8 }, method: 'array', racePicks: [], bg: null, skills: [], armor: null, shield: false, main: null, off: null, boosts: [], spells: [], alignment: 'True Neutral', style: null });

export const mod = (n: number) => Math.floor((n - 10) / 2);
export const sign = (n: number) => (n >= 0 ? `+${n}` : `−${-n}`);
export const prof = (lvl: number) => 2 + Math.floor((lvl - 1) / 4);
export const STANDARD = [15, 14, 13, 12, 10, 8];
export const POINT_COST: Record<number, number> = { 8: 0, 9: 1, 10: 2, 11: 3, 12: 4, 13: 5, 14: 7, 15: 9 };
export const pointsSpent = (b: Record<Ability, number>) => ABILITIES.reduce((s, a) => s + (POINT_COST[b[a]] ?? 99), 0);

export const subUnlocked = (c: Character) => !!c.cls && c.level >= CLASS[c.cls].subLevel;
/** the subclass in effect: a choice made at a higher level waits until that level comes back */
export const activeSub = (c: Character) => (c.sub && subUnlocked(c) && SUBCLASS[c.sub]?.cls === c.cls ? SUBCLASS[c.sub] : null);

/** The level each boost slot arrives at (a variant human's feat counts as level 1). */
export function boostSlots(c: Character): { level: number; featOnly: boolean }[] {
  const out: { level: number; featOnly: boolean }[] = [];
  if (RACE[c.race].feat) out.push({ level: 1, featOnly: true });
  if (c.cls) {
    const lv = [4, 8, 12, 16, 19];
    if (c.cls === 'fighter') lv.push(6, 14);
    if (c.cls === 'rogue') lv.push(10);
    lv.sort((a, b) => a - b).forEach((l) => l <= c.level && out.push({ level: l, featOnly: false }));
  }
  return out;
}
export const activeBoosts = (c: Character) => c.boosts.slice(0, boostSlots(c).length).filter((b): b is NonNullable<Boost> => !!b);
export const feats = (c: Character) => activeBoosts(c).flatMap((b) => (b.kind === 'feat' ? [b.id] : []));
const hasFeat = (c: Character, id: string) => feats(c).includes(id);

/** Abilities a race's free +1s may go to. */
export const racePickOptions = (c: Character) => ABILITIES.filter((a) => !RACE[c.race].asi[a]);

export function scores(c: Character): Record<Ability, number> {
  const s = { ...c.base }, r = RACE[c.race];
  for (const a of ABILITIES) s[a] += r.asi[a] ?? 0;
  for (const a of c.racePicks.slice(0, r.pick ?? 0)) s[a] += 1;
  // scores stop at 20 however they are raised
  for (const b of activeBoosts(c)) {
    if (b.kind === 'asi') { s[b.a] = Math.min(20, s[b.a] + 1); s[b.b] = Math.min(20, s[b.b] + 1); }
    else if (b.a && FEAT[b.id]?.half?.includes(b.a)) s[b.a] = Math.min(20, s[b.a] + 1);
  }
  if (c.cls === 'barbarian' && c.level >= 20) { s.str = Math.min(24, s.str + 4); s.con = Math.min(24, s.con + 4); }
  return s;
}

// ── proficiencies ──────────────────────────────────────────────
const SUB_ARMOR: Record<string, string> = {
  'cleric-forge-domain': 'heavy', 'cleric-life-domain': 'heavy', 'cleric-nature-domain': 'heavy', 'cleric-order-domain': 'heavy', 'cleric-tempest-domain': 'heavy', 'cleric-twilight-domain': 'heavy', 'cleric-war-domain': 'heavy',
  'artificer-armorer': 'heavy', 'bard-college-of-valor': 'medium,shield', 'bard-college-of-swords': 'medium', 'warlock-the-hexblade': 'medium,shield', 'wizard-bladesinging': 'light',
};
const SUB_WEAPON: Record<string, string> = { 'cleric-tempest-domain': 'martial', 'cleric-twilight-domain': 'martial', 'cleric-war-domain': 'martial', 'cleric-death-domain': 'martial', 'bard-college-of-valor': 'martial', 'bard-college-of-swords': 'scimitar', 'warlock-the-hexblade': 'martial', 'artificer-battle-smith': 'martial', 'rogue-phantom': '' };
export function proficiencies(c: Character) {
  const sub = activeSub(c), r = RACE[c.race], f = feats(c);
  const armor = new Set([c.cls ? CLASS[c.cls].armor : '', r.armor ?? '', (sub && SUB_ARMOR[sub.id]) ?? ''].join(',').split(',').filter(Boolean));
  if (f.includes('lightly-armored')) armor.add('light');
  if (f.includes('moderately-armored')) { armor.add('medium'); armor.add('shield'); }
  if (f.includes('heavily-armored')) armor.add('heavy');
  const weapons = new Set([c.cls ? CLASS[c.cls].weapons : '', r.weapons ?? '', (sub && SUB_WEAPON[sub.id]) ?? ''].join(',').split(',').filter(Boolean));
  return { armor, weapons };
}
export const armorProficient = (c: Character, a: Armor) => proficiencies(c).armor.has(a.kind);
export function weaponProficient(c: Character, w: Weapon) {
  const p = proficiencies(c).weapons;
  return p.has(w.martial ? 'martial' : 'simple') || p.has(w.id) || (hasFeat(c, 'tavern-brawler') && w.id === 'club');
}

export function raceSkills(c: Character) { return RACE[c.race].skills ?? []; }
/** Skills that come fixed (race + background) and how many more may be chosen, from which list. */
export function skillBudget(c: Character) {
  const bg = c.bg ? BACKGROUND[c.bg] : null;
  const fixed = [...new Set([...raceSkills(c), ...(bg?.skills ?? [])])];
  const dup = raceSkills(c).filter((s) => bg?.skills.includes(s)).length; // a doubled skill becomes a free one
  const cls = c.cls ? CLASS[c.cls] : null;
  const feat = feats(c).reduce((n, f) => n + (f === 'skilled' ? 3 : f === 'prodigy' || f === 'skill-expert' ? 1 : 0), 0);
  const pools: { n: number; from: string[] | 'any'; label: string }[] = [];
  if (cls) pools.push({ n: cls.skills, from: cls.skillList, label: cls.name });
  if (bg?.choose) pools.push({ n: bg.choose.n, from: bg.choose.from, label: bg.name });
  const free = (RACE[c.race].pickSkills ?? 0) + dup + feat;
  if (free) pools.push({ n: free, from: 'any', label: 'Any' });
  return { fixed, pools, total: pools.reduce((s, p) => s + p.n, 0) };
}
/** Can this set of chosen skills be paid for out of the pools? (small bipartite matching) */
export function skillsFit(c: Character, chosen: string[]): boolean {
  const { pools, fixed } = skillBudget(c);
  const seats: (string[] | 'any')[] = pools.flatMap((p) => Array.from({ length: p.n }, () => p.from));
  const taken: (number | null)[] = seats.map(() => null);
  const seat = (i: number, seen: Set<number>): boolean => seats.some((from, s) => {
    if (seen.has(s) || !(from === 'any' || from.includes(chosen[i]))) return false;
    seen.add(s);
    if (taken[s] === null || seat(taken[s]!, seen)) { taken[s] = i; return true; }
    return false;
  });
  return chosen.every((s) => !fixed.includes(s)) && chosen.every((_, i) => seat(i, new Set()));
}

// ── spellcasting ───────────────────────────────────────────────
const FULL = ['2', '3', '42', '43', '432', '433', '4331', '4332', '43331', '43332', '433321', '433321', '4333211', '4333211', '43332111', '43332111', '433321111', '433331111', '433332111', '433332211'];
export interface Casting { ability: Ability; slots: number[]; pact?: { n: number; lvl: number }; cantrips: number; known: number; prepared: boolean; maxLvl: number; list: string; schools?: string[]; dc: number; atk: number }
const tier = (lvl: number, a: number, b: number, c: number) => (lvl >= 10 ? c : lvl >= 4 ? b : a);
export function casting(c: Character): Casting | null {
  const sub = activeSub(c), L = c.level, s = scores(c);
  const third = sub?.id === 'fighter-eldritch-knight' || sub?.id === 'rogue-arcane-trickster';
  const cast = c.cls ? CLASS[c.cls].cast : undefined;
  if (!cast && !third) return null;
  const ability: Ability = third ? 'int' : cast!.ability, m = mod(s[ability]);
  const base = { ability, dc: 8 + prof(L) + m, atk: prof(L) + m };
  if (third) {
    const eff = Math.ceil(L / 3);
    const slots = [...FULL[eff - 1]].map(Number);
    const known = [0, 0, 3, 4, 4, 4, 5, 6, 6, 7, 8, 8, 9, 10, 10, 11, 11, 11, 12, 13][L - 1];
    return { ...base, slots, cantrips: L >= 10 ? 3 : 2, known, prepared: false, maxLvl: slots.length, list: 'wizard' };
  }
  const cls = c.cls!;
  if (cast!.kind === 'pact') {
    const lvl = Math.min(5, Math.ceil(L / 2)), n = L >= 17 ? 4 : L >= 11 ? 3 : L >= 2 ? 2 : 1;
    const known = L < 10 ? L + 1 : 10 + Math.floor((L - 9) / 2);
    const arcana = [11, 13, 15, 17].filter((x) => L >= x).length; // Mystic Arcanum: one each of 6th to 9th
    return { ...base, slots: [], pact: { n, lvl }, cantrips: tier(L, 2, 3, 4), known: known + arcana, prepared: false, maxLvl: arcana ? 5 + arcana : lvl, list: 'warlock' };
  }
  const eff = cast!.kind === 'full' ? L : cast!.kind === 'artificer' ? Math.ceil(L / 2) : L < 2 ? 0 : Math.ceil(L / 2);
  if (!eff) return null;
  const slots = [...FULL[eff - 1]].map(Number);
  const cantrips = { artificer: L >= 14 ? 4 : L >= 10 ? 3 : 2, bard: tier(L, 2, 3, 4), cleric: tier(L, 3, 4, 5), druid: tier(L, 2, 3, 4), sorcerer: tier(L, 4, 5, 6), wizard: tier(L, 3, 4, 5) }[cls] ?? 0;
  const known = {
    bard: [4, 5, 6, 7, 8, 9, 10, 11, 12, 14, 15, 15, 16, 18, 19, 19, 20, 22, 22, 22][L - 1],
    sorcerer: [2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 12, 13, 13, 14, 14, 15, 15, 15, 15][L - 1],
    ranger: 1 + Math.ceil(L / 2),
    paladin: Math.max(1, Math.floor(L / 2) + m), artificer: Math.max(1, Math.floor(L / 2) + m),
    cleric: Math.max(1, L + m), druid: Math.max(1, L + m), wizard: Math.max(1, L + m),
  }[cls] ?? 0;
  return { ...base, slots, cantrips, known, prepared: ['paladin', 'artificer', 'cleric', 'druid', 'wizard'].includes(cls), maxLvl: slots.length, list: cls };
}
export function spellList(c: Character): Spell[] {
  const k = casting(c);
  if (!k) return [];
  const lists = activeSub(c)?.id === 'sorcerer-divine-soul' ? [k.list, 'cleric'] : [k.list];
  return SPELLS.filter((s) => s.lvl <= k.maxLvl && s.cls.some((x) => lists.includes(x)) && (s.lvl > 0 || k.cantrips > 0));
}
export const chosenSpells = (c: Character) => { const ok = new Set(spellList(c).map((s) => s.id)); return c.spells.filter((s) => ok.has(s)).map((s) => SPELL[s]); };

// ── feats ──────────────────────────────────────────────────────
/** Why a feat can't be taken, or null when it can. */
export function featBlocked(c: Character, f: Feat): string | null {
  const p = f.pre.toLowerCase();
  if (!p) return null;
  const s = scores(c), fam = RACE[c.race].family.toLowerCase(), name = RACE[c.race].name.toLowerCase(), pr = proficiencies(c);
  const m = p.match(/(strength|dexterity|charisma) (\d+) or higher/);
  if (m) return s[m[1].slice(0, 3) as Ability] >= +m[2] ? null : `Needs ${m[1][0].toUpperCase() + m[1].slice(1)} ${m[2]}`;
  if (p.startsWith('intelligence or wisdom')) return s.int >= 13 || s.wis >= 13 ? null : 'Needs Intelligence or Wisdom 13';
  if (p.includes('medium armor')) return pr.armor.has('medium') ? null : 'Needs medium armor proficiency';
  if (p.includes('heavy armor')) return pr.armor.has('heavy') ? null : 'Needs heavy armor proficiency';
  if (p.includes('light armor')) return pr.armor.has('light') ? null : 'Needs light armor proficiency';
  if (p.includes('strike of the giants')) return c.level < 4 ? 'Needs 4th level' : hasFeat(c, 'strike-of-the-giants') ? null : 'Needs Strike of the Giants';
  if (p.includes('martial weapon')) return WEAPONS.some((w) => w.martial && weaponProficient(c, w)) || (p.includes('giant foundling') && c.bg === 'giant-foundling') ? null : 'Needs a martial weapon proficiency';
  if (/spell|pact magic/.test(p)) return casting(c) || (p.includes('rune carver') && c.bg === 'rune-carver') ? null : 'Needs spellcasting';
  const races: [RegExp, boolean][] = [[/elf \(drow\)/, name === 'drow'], [/elf \(high\)/, name === 'high elf'], [/elf \(wood\)/, name === 'wood elf'], [/elf or half-elf/, fam === 'elf' || fam === 'half-elf'], [/half-elf, half-orc, or human/, ['half-elf', 'half-orc', 'human'].includes(fam)], [/dwarf or a small/, fam === 'dwarf' || RACE[c.race].size === 'S']];
  for (const [re, ok] of races) if (re.test(p)) return ok ? null : `${f.pre} only`;
  return fam === p ? null : `${f.pre} only`;
}

// ── combat numbers ─────────────────────────────────────────────
export function armorClass(c: Character): { ac: number; from: string } {
  const s = scores(c), dex = mod(s.dex), r = RACE[c.race], sub = activeSub(c);
  const a = c.armor ? ARMOR[c.armor] : null;
  const extra = (c.shield ? 2 : 0) + (r.ac === 'warforged' ? 1 : 0) + (hasFeat(c, 'dual-wielder') && c.main && c.off && !c.shield && !WEAPON[c.main].ranged && !WEAPON[c.off].ranged ? 1 : 0);
  const opts: [number, string][] = [];
  if (r.ac === 'tortle') opts.push([17, 'Shell']);
  else if (a) {
    const cap = a.kind === 'light' ? 99 : a.kind === 'medium' ? (hasFeat(c, 'medium-armor-master') ? 3 : 2) : 0;
    opts.push([a.ac + (a.kind === 'heavy' ? 0 : Math.min(dex, cap)), a.name]);
  } else {
    opts.push([10 + dex, 'Unarmored']);
    if (c.cls === 'barbarian') opts.push([10 + dex + mod(s.con), 'Unarmored Defense']);
    if (c.cls === 'monk' && !c.shield) opts.push([10 + dex + mod(s.wis), 'Unarmored Defense']);
    if (sub?.id === 'sorcerer-draconic-bloodline') opts.push([13 + dex, 'Draconic scales']);
    if (hasFeat(c, 'dragon-hide')) opts.push([13 + dex, 'Dragon Hide']);
  }
  if (r.ac === 'natural13') opts.push([13 + dex, 'Natural armor']);
  const [ac, from] = opts.reduce((x, y) => (y[0] > x[0] ? y : x));
  return { ac: ac + extra, from: from + (c.shield ? ' + shield' : '') };
}
export function hitPoints(c: Character) {
  if (!c.cls) return 0;
  const hd = CLASS[c.cls].hd, con = mod(scores(c).con), L = c.level;
  // each level gives at least 1 hit point, whatever Constitution says
  let hp = hd + con + (L - 1) * Math.max(1, hd / 2 + 1 + con);
  hp += L * ((RACE[c.race].hpPerLevel ?? 0) + (hasFeat(c, 'tough') ? 2 : 0) + (activeSub(c)?.id === 'sorcerer-draconic-bloodline' ? 1 : 0));
  return Math.max(1, hp);
}
export function speed(c: Character) {
  const r = RACE[c.race], a = c.armor && r.ac !== 'tortle' ? ARMOR[c.armor] : null;
  let v = r.speed + (hasFeat(c, 'mobile') ? 10 : 0) + (hasFeat(c, 'squat-nimbleness') ? 5 : 0);
  if (c.cls === 'barbarian' && c.level >= 5 && a?.kind !== 'heavy') v += 10;
  if (c.cls === 'monk' && c.level >= 2 && !a && !c.shield) v += 10 + 5 * Math.floor((c.level - 2) / 4);
  if (a?.kind === 'heavy' && a.str > scores(c).str && r.family !== 'Dwarf') v -= 10;
  return v;
}
export const initiative = (c: Character) => mod(scores(c).dex) + (hasFeat(c, 'alert') ? 5 : 0) + (RACE[c.race].family === 'Harengon' ? prof(c.level) : 0);

export interface Attack { name: string; hit: number; dmg: string; note: string; proficient: boolean }
export function attack(c: Character, w: Weapon, offhand = false): Attack {
  const s = scores(c), sub = activeSub(c)?.id, p = weaponProficient(c, w);
  const monkWeapon = c.cls === 'monk' && !c.armor && !c.shield && !w.ranged && (w.id === 'shortsword' || (!w.martial && !w.props.includes('two-handed') && !w.props.includes('heavy')));
  let opts: Ability[] = w.ranged && w.id !== 'dart' ? ['dex'] : w.props.includes('finesse') || monkWeapon ? ['str', 'dex'] : ['str'];
  if (sub === 'warlock-the-hexblade' && p && !w.props.includes('two-handed')) opts = [...opts, 'cha'];
  if (sub === 'artificer-battle-smith' && p) opts = [...opts, 'int']; // for magic weapons, which its infusions make
  const m = Math.max(...opts.map((a) => mod(s[a])));
  const twoHands = w.versatile && !c.shield && !c.off;
  let dice = twoHands ? w.versatile! : w.dice;
  if (monkWeapon) { const md = c.level >= 17 ? 10 : c.level >= 11 ? 8 : c.level >= 5 ? 6 : 4; if (/^1d(\d+)$/.test(dice) && +dice.slice(2) < md) dice = `1d${md}`; }
  const dm = offhand ? Math.min(0, m) : m; // two-weapon fighting: no ability bonus to damage
  const dmg = dice === '0' ? 'restrains' : `${dice}${dm ? ` ${sign(dm)[0]} ${Math.abs(dm)}` : ''} ${w.type}`;
  return { name: w.name, hit: m + (p ? prof(c.level) : 0), dmg, proficient: p, note: [offhand && 'off hand', twoHands && 'two hands', w.range && `${w.range} ft`].filter(Boolean).join(', ') };
}
export function attacks(c: Character): Attack[] {
  const out: Attack[] = [];
  if (c.main) out.push(attack(c, WEAPON[c.main]));
  if (c.off && c.off in WEAPON) out.push(attack(c, WEAPON[c.off], !!c.main && !WEAPON[c.off].ranged && !WEAPON[c.main].ranged));
  if (c.cls === 'monk') {
    const s = scores(c), m = Math.max(mod(s.dex), mod(s.str)), d = c.level >= 17 ? 10 : c.level >= 11 ? 8 : c.level >= 5 ? 6 : 4;
    out.push({ name: 'Unarmed strike', hit: m + prof(c.level), dmg: `1d${d} ${sign(m)[0]} ${Math.abs(m)} bludgeoning`, note: 'martial arts', proficient: true });
  }
  return out;
}
/** Whether two weapons may be fought with at once, and why not. */
export function handsProblem(c: Character): string | null {
  const m = c.main ? WEAPON[c.main] : null, o = c.off ? WEAPON[c.off] : null;
  if (c.shield && m?.props.includes('two-handed')) return `${m.name} needs both hands, so the shield is stowed while you use it.`;
  if (o && m && !o.ranged && !m.ranged && !hasFeat(c, 'dual-wielder') && !(o.props.includes('light') && m.props.includes('light'))) return `Carried as a spare: fighting with two weapons needs both to be light (or the Dual Wielder feat).`;
  return null;
}
export function saves(c: Character) {
  const s = scores(c), p = prof(c.level), set = new Set<Ability>(c.cls ? CLASS[c.cls].saves : []);
  for (const b of activeBoosts(c)) if (b.kind === 'feat' && b.id === 'resilient' && b.a) set.add(b.a);
  if (c.cls === 'monk' && c.level >= 14) ABILITIES.forEach((a) => set.add(a));
  if (c.cls === 'rogue' && c.level >= 15) set.add('wis');
  const aura = c.cls === 'paladin' && c.level >= 6 ? Math.max(1, mod(s.cha)) : 0;
  return Object.fromEntries(ABILITIES.map((a) => [a, { v: mod(s[a]) + (set.has(a) ? p : 0) + aura, p: set.has(a) }])) as Record<Ability, { v: number; p: boolean }>;
}
export function skills(c: Character) {
  const s = scores(c), p = prof(c.level), have = new Set([...skillBudget(c).fixed, ...c.skills]);
  const jack = c.cls === 'bard' && c.level >= 2 ? Math.floor(p / 2) : 0;
  return Object.entries(SKILLS).map(([n, a]) => ({ name: n, a, v: mod(s[a]) + (have.has(n) ? p : jack), p: have.has(n) }));
}
export const passivePerception = (c: Character) => 10 + skills(c).find((x) => x.name === 'Perception')!.v + (hasFeat(c, 'observant') ? 5 : 0);

export function classFeatures(c: Character) {
  if (!c.cls) return [];
  return CLASS[c.cls].features.split('; ').map((f) => ({ level: parseInt(f), name: f.replace(/^\d+ /, '') })).filter((f) => f.level <= c.level);
}
/** Everything still unfinished, by step id. */
export function todo(c: Character): Record<string, string> {
  const t: Record<string, string> = {}, r = RACE[c.race], k = casting(c), sb = skillBudget(c);
  if ((r.pick ?? 0) > c.racePicks.length) t.race = `Choose ${r.pick! - c.racePicks.length} more ability bonus`;
  if (!c.cls) t.class = 'Choose a class';
  else if (subUnlocked(c) && !activeSub(c)) t.subclass = `Choose a ${CLASS[c.cls].subLabel.toLowerCase()}`;
  if (c.method === 'points' && pointsSpent(c.base) < 27) t.abilities = `${27 - pointsSpent(c.base)} points left`;
  if (!c.bg) t.background = 'Choose a background';
  else if (c.skills.length < sb.total) t.background = `Choose ${sb.total - c.skills.length} more skills`;
  if (c.cls && !c.main && c.cls !== 'monk') t.weapons = 'Choose a weapon';
  const slots = boostSlots(c);
  const empty = slots.filter((_, i) => { const b = c.boosts[i]; return !b || (b.kind === 'feat' && (FEAT[b.id]?.half?.length ?? 0) > 0 && !b.a); }).length;
  if (empty) t.feats = `${empty} improvement${empty > 1 ? 's' : ''} to choose`;
  if (k) {
    const sp = chosenSpells(c), ct = sp.filter((s) => !s.lvl).length, kn = sp.length - ct;
    if (ct < k.cantrips || kn < k.known) t.spells = [ct < k.cantrips && `${k.cantrips - ct} cantrips`, kn < k.known && `${k.known - kn} spells`].filter(Boolean).join(', ') + ' to choose';
  }
  if (!c.name.trim()) t.finish = 'Name your hero';
  return t;
}
