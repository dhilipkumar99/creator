// The build guide: rates every option for the hero as they stand now. Pure functions, no DOM.
// Race, subclass, feat, spell and ability ratings come from RPGBOT (guide.json, built by tools/build_guide.py).
// Armor, weapons and backgrounds are not rated there, so they are worked out from the rules.
import * as R from './rules';
import { ABILITIES, ABILITY_NAME, type Ability, type Character } from './rules';
import { CLASS, CLASSES, SUBCLASS, SUBCLASSES } from './data/classes';
import { RACE, RACES } from './data/races';
import raw from './data/guide.json';

type Rating = number | number[];
interface Guide { races: Record<string, Rating>; subs: Record<string, Rating>; feats: Record<string, Rating>; spells: Record<string, Rating>; abilities: Record<string, Rating>; url: string; urls: Record<string, string> }
export const GUIDE = raw as unknown as Record<string, Guide>;

export type Kind = 'race' | 'class' | 'sub' | 'bg' | 'armor' | 'weapon' | 'feat' | 'spell';
export type Tier = 'S' | 'A' | 'B' | 'C';
export const TIER_WORD: Record<Tier, string> = { S: 'Great', A: 'Good', B: 'OK', C: 'Weak' };
export interface Verdict { id: string; score: number; tier: Tier | null; rated: boolean; pro: string[]; con: string[] }
export interface Ctx { slot?: 'main' | 'off'; boost?: number }

export const STYLES = [
  { id: 'damage', name: 'Slayer', icon: 'crossed-swords', color: '#ff6a4a', blurb: 'Hit hard' },
  { id: 'tank', name: 'Guardian', icon: 'round-shield', color: '#6ab8ff', blurb: 'Stand firm' },
  { id: 'control', name: 'Controller', icon: 'magic-swirl', color: '#b98aff', blurb: 'Shape the fight' },
  { id: 'support', name: 'Supporter', icon: 'healing', color: '#7ee08a', blurb: 'Lift the party' },
  { id: 'cunning', name: 'Trickster', icon: 'cloak-dagger', color: '#ffd24a', blurb: 'Outwit and sneak' },
] as const;
export type Style = (typeof STYLES)[number]['id'];
export const STYLE = Object.fromEntries(STYLES.map((s) => [s.id, s])) as Record<string, (typeof STYLES)[number]>;

/** How naturally a class plays each style, 0 to 3: damage, tank, control, support, cunning. */
const AFFINITY: Record<string, number[]> = { artificer: [2, 2, 1, 2, 2], barbarian: [3, 3, 0, 0, 0], bard: [1, 0, 2, 3, 3], cleric: [1, 2, 2, 3, 1], druid: [1, 2, 3, 2, 1], fighter: [3, 3, 1, 0, 0], monk: [2, 1, 2, 0, 2], paladin: [3, 3, 0, 2, 1], ranger: [3, 1, 1, 1, 2], rogue: [3, 0, 0, 0, 3], sorcerer: [3, 0, 2, 0, 1], warlock: [3, 1, 2, 0, 2], wizard: [2, 0, 3, 1, 1] };
const affinity = (cls: string, s: string) => AFFINITY[cls]?.[STYLES.findIndex((x) => x.id === s)] ?? 0;

/** Subclasses that lean into a style. */
const SUB_STYLE: Record<Style, string> = {
  damage: 'artificer-artillerist artificer-battle-smith barbarian-path-of-the-beast barbarian-path-of-the-berserker barbarian-path-of-the-giant barbarian-path-of-the-zealot bard-college-of-swords cleric-death-domain cleric-light-domain cleric-tempest-domain cleric-war-domain druid-circle-of-wildfire druid-circle-of-the-moon druid-circle-of-stars fighter-arcane-archer fighter-battle-master fighter-champion fighter-echo-knight fighter-samurai fighter-rune-knight monk-way-of-the-astral-self monk-way-of-the-kensei monk-way-of-the-sun-soul monk-way-of-the-ascendant-dragon paladin-oath-of-vengeance paladin-oathbreaker ranger-gloom-stalker ranger-hunter ranger-horizon-walker ranger-drakewarden ranger-beast-master rogue-assassin rogue-phantom rogue-soulknife rogue-swashbuckler sorcerer-draconic-bloodline sorcerer-storm-sorcery warlock-the-fiend warlock-the-hexblade warlock-the-genie warlock-the-undead wizard-evocation wizard-bladesinging',
  tank: 'artificer-armorer artificer-battle-smith barbarian-path-of-the-ancestral-guardian barbarian-path-of-the-totem-warrior barbarian-path-of-the-battlerager barbarian-path-of-the-storm-herald bard-college-of-valor cleric-forge-domain cleric-life-domain cleric-war-domain cleric-twilight-domain cleric-nature-domain druid-circle-of-the-moon druid-circle-of-spores fighter-cavalier fighter-rune-knight fighter-eldritch-knight fighter-psi-warrior monk-way-of-the-long-death monk-way-of-the-drunken-master monk-way-of-the-open-hand paladin-oath-of-the-ancients paladin-oath-of-the-crown paladin-oath-of-redemption paladin-oath-of-conquest paladin-oath-of-the-watchers ranger-monster-slayer ranger-drakewarden rogue-swashbuckler sorcerer-draconic-bloodline sorcerer-clockwork-soul warlock-the-hexblade warlock-the-undead warlock-the-fiend wizard-school-of-abjuration wizard-war-magic wizard-bladesinging',
  control: 'artificer-alchemist barbarian-path-of-wild-magic bard-college-of-glamour bard-college-of-lore bard-college-of-eloquence bard-college-of-whispers cleric-order-domain cleric-tempest-domain cleric-arcana-domain cleric-knowledge-domain druid-circle-of-the-land druid-circle-of-the-shepherd druid-circle-of-spores fighter-battle-master fighter-echo-knight fighter-psi-warrior monk-way-of-the-open-hand monk-way-of-the-four-elements monk-way-of-shadow paladin-oath-of-conquest ranger-swarmkeeper ranger-fey-wanderer rogue-arcane-trickster sorcerer-aberrant-mind sorcerer-shadow-magic sorcerer-clockwork-soul sorcerer-wild-magic sorcerer-lunar-sorcery warlock-the-archfey warlock-the-great-old-one warlock-the-fathomless wizard-chronurgy-magic wizard-graviturgy-magic wizard-conjuration wizard-divination wizard-enchantment wizard-illusion wizard-transmutation',
  support: 'artificer-alchemist artificer-artillerist barbarian-path-of-the-ancestral-guardian barbarian-path-of-wild-magic bard-college-of-lore bard-college-of-glamour bard-college-of-eloquence bard-college-of-creation bard-college-of-valor cleric-life-domain cleric-peace-domain cleric-twilight-domain cleric-grave-domain cleric-order-domain druid-circle-of-dreams druid-circle-of-the-shepherd druid-circle-of-stars druid-circle-of-wildfire fighter-banneret fighter-cavalier monk-way-of-mercy paladin-oath-of-devotion paladin-oath-of-glory paladin-oath-of-the-crown paladin-oath-of-the-ancients paladin-oath-of-redemption ranger-fey-wanderer rogue-mastermind sorcerer-divine-soul sorcerer-clockwork-soul warlock-the-celestial wizard-divination wizard-school-of-abjuration',
  cunning: 'bard-college-of-whispers bard-college-of-eloquence bard-college-of-lore bard-college-of-spirits cleric-trickery-domain cleric-knowledge-domain druid-circle-of-dreams fighter-banneret fighter-arcane-archer fighter-samurai monk-way-of-shadow monk-way-of-the-drunken-master paladin-oathbreaker ranger-gloom-stalker ranger-fey-wanderer ranger-swarmkeeper rogue-arcane-trickster rogue-assassin rogue-inquisitive rogue-mastermind rogue-scout rogue-thief rogue-soulknife rogue-phantom sorcerer-aberrant-mind sorcerer-shadow-magic warlock-the-archfey warlock-the-great-old-one warlock-the-genie wizard-illusion wizard-enchantment wizard-divination wizard-order-of-scribes',
};
const FEAT_STYLE: Record<Style, string> = {
  damage: 'great-weapon-master sharpshooter polearm-master crossbow-expert dual-wielder piercer slasher elemental-adept elven-accuracy spell-sniper savage-attacker orcish-fury strike-of-the-giants fighting-initiate flames-of-phlegethos',
  tank: 'tough sentinel shield-master heavy-armor-master resilient durable dwarf-fortitude defensive-duelist medium-armor-master dragon-hide infernal-constitution war-caster gift-of-the-metallic-dragon',
  control: 'sentinel war-caster telekinetic metamagic-adept eldritch-adept grappler dragon-fear shadow-touched fey-touched crusher',
  support: 'inspiring-leader healer chef gift-of-the-metallic-dragon bountiful-luck magic-initiate artificer-initiate ritual-caster fey-touched wood-elf-magic',
  cunning: 'skill-expert skilled actor observant skulker lucky alert mobile prodigy telepathic keen-mind fade-away fey-teleportation dungeon-delver poisoner shadow-touched',
};
const styled = (t: Record<Style, string>, s: string | null | undefined, id: string) => !!s && s in t && t[s as Style].split(' ').includes(id);

const one = (r: Rating | undefined, hi: boolean) => (r === undefined ? null : Array.isArray(r) ? (hi ? Math.max(...r) : Math.min(...r)) : r);
const BASE = [0, 18, 42, 63, 82];
const tierOf = (n: number): Tier => (n >= 4 ? 'S' : n >= 3 ? 'A' : n >= 2 ? 'B' : 'C');
export const grade = (score: number): Tier => (score >= 80 ? 'S' : score >= 62 ? 'A' : score >= 42 ? 'B' : 'C');
const clamp = (n: number, a = 0, b = 100) => Math.max(a, Math.min(b, n));
const cap = (s: string) => s[0].toUpperCase() + s.slice(1);
const list = (l: string[]) => (l.length < 2 ? l.join('') : `${l.slice(0, -1).join(', ')} and ${l[l.length - 1]}`);

/** Pros and cons that also move the score. */
class Tally {
  score: number; pro: string[] = []; con: string[] = [];
  constructor(public id: string, public rating: number | null, unrated = 45) { this.score = rating ? BASE[rating] : unrated; }
  add(n: number, why = '') { this.score += n; if (why) (n >= 0 ? this.pro : this.con).push(why); return this; }
  done(tier?: Tier | null): Verdict { const score = Math.round(clamp(this.score, 1, 99)); return { id: this.id, score, rated: this.rating !== null, tier: tier !== undefined ? tier : this.rating ? tierOf(this.rating) : null, pro: this.pro, con: this.con }; }
}

// ── abilities ──────────────────────────────────────────────────

/** Whether a Strength-or-Dexterity class is fighting with Dexterity. */
function dexFighter(c: Character) {
  if (c.main) { const w = R.WEAPON[c.main]; if (w.ranged) return true; if (w.props.includes('finesse')) return true; if (w.props.includes('heavy') || (c.armor && R.ARMOR[c.armor].kind === 'heavy')) return false; return false; }
  return (RACE[c.race].asi.dex ?? 0) > (RACE[c.race].asi.str ?? 0);
}
/** What each ability is worth to this hero. */
export function weights(c: Character): Record<Ability, number> {
  const g = c.cls ? GUIDE[c.cls].abilities : {}, k = c.cls ? CLASS[c.cls] : null, sub = c.sub;
  const W = [0, 0.4, 1, 2.6, 6];
  const w = Object.fromEntries(ABILITIES.map((a) => [a, W[one(g[a], true) ?? 2]])) as Record<Ability, number>;
  w.con += 0.9;
  if (c.cls === 'fighter' || c.cls === 'paladin') { const d = dexFighter(c); w[d ? 'dex' : 'str'] = 6.2; w[d ? 'str' : 'dex'] = 0.5; }
  if (c.cls === 'paladin') w.cha = 5;
  if (c.cls === 'barbarian') w.con = 4.5;
  if (c.cls === 'monk' || c.cls === 'ranger') w.wis = 4;
  if (c.cls === 'rogue') w.int = sub === 'rogue-arcane-trickster' ? 2.6 : 1;
  if (c.cls === 'fighter') w.int = sub === 'fighter-eldritch-knight' ? 2.6 : w.int;
  if (sub === 'wizard-bladesinging') w.dex = 5;
  if (c.style === 'cunning') { w.cha += 0.5; w.wis += 0.4; w.dex += 0.3; }
  if (c.style === 'tank') w.con += 0.8;
  k?.order.forEach((a, i) => (w[a] += (5 - i) * 0.03));
  return w;
}
export const keyAbility = (c: Character): Ability => { const w = weights(c); return [...ABILITIES].sort((a, b) => w[b] - w[a])[0]; };
/** How good a set of ability scores is. Modifiers count most; an odd score counts a little, because the next +1 pays off. */
function worth(c: Character, w = weights(c)) {
  const s = R.scores(c), kind = c.armor ? R.ARMOR[c.armor].kind : null, key = ABILITIES.reduce((x, y) => (w[y] > w[x] ? y : x));
  return ABILITIES.reduce((sum, a) => {
    const v = (n: number) => R.mod(n) * 0.85 + ((n - 10) / 2) * 0.15;
    let wt = w[a];
    if (a === 'dex' && key !== 'dex' && kind === 'heavy') wt *= 0.35;
    if (a === 'dex' && key !== 'dex' && kind === 'medium' && s.dex > 14) return sum + wt * v(14) + wt * 0.3 * (v(s.dex) - v(14));
    return sum + wt * v(s[a]);
  }, 0);
}
function* perms<T>(l: T[]): Generator<T[]> { if (l.length < 2) yield l; else for (let i = 0; i < l.length; i++) for (const r of perms([...l.slice(0, i), ...l.slice(i + 1)])) yield [l[i], ...r]; }
let spreads: number[][] | null = null;
function pointSpreads() {
  if (spreads) return spreads;
  const out: number[][] = [], go = (acc: number[], left: number) => {
    if (acc.length === 6) { if (left === 0) out.push(acc); return; }
    for (let n = 8; n <= 15; n++) if (R.POINT_COST[n] <= left) go([...acc, n], left - R.POINT_COST[n]);
  };
  go([], 27); return (spreads = out);
}
/** The best base scores this hero's method allows. Manual scores are only rearranged. */
export function bestBase(c0: Character): Record<Ability, number> {
  const c = { ...c0, boosts: [] }; // judged before improvements, which go on top
  const w = weights(c), pool = c.method === 'points' ? pointSpreads() : perms(c.method === 'array' ? R.STANDARD : ABILITIES.map((a) => c.base[a]));
  let best = c.base, top = -Infinity;
  for (const p of pool) {
    const base = Object.fromEntries(ABILITIES.map((a, i) => [a, p[i]])) as Record<Ability, number>;
    const v = worth({ ...c, base }, w); if (v > top) { top = v; best = base; }
  }
  return best;
}
export const bestRacePicks = (c: Character) => { const w = weights(c); return R.racePickOptions(c).sort((a, b) => w[b] - w[a]).slice(0, RACE[c.race].pick ?? 0); };
/** The best use of an ability increase: the two abilities, and what it gains. */
export function bestAsi(c: Character, i: number): { a: Ability; b: Ability; gain: number } {
  const strip = { ...c, boosts: c.boosts.map((b, k) => (k === i ? null : b)) }, w = weights(c), from = worth(strip, w), s = R.scores(strip);
  let best = { a: 'con' as Ability, b: 'con' as Ability, gain: -1 };
  ABILITIES.forEach((a, x) => ABILITIES.slice(x).forEach((b) => {
    if (s[a] + (a === b ? 2 : 1) > 20 || s[b] + 1 > 20) return;
    const boosts = [...strip.boosts]; for (let k = 0; k < i; k++) boosts[k] ??= null; boosts[i] = { kind: 'asi', a, b };
    const gain = worth({ ...strip, boosts }, w) - from; if (gain > best.gain) best = { a, b, gain };
  }));
  return best;
}
export const asiScore = (c: Character, i: number) => clamp(48 + bestAsi(c, i).gain * 6.5, 1, 96);

// ── one verdict per kind ───────────────────────────────────────

function race(c: Character, id: string): Verdict | null {
  if (!c.cls) return null;
  const r = RACE[id], t = new Tally(id, one(GUIDE[c.cls].races[id], true)), w = weights({ ...c, race: id, racePicks: [] }), key = ABILITIES.reduce((x, y) => (w[y] > w[x] ? y : x));
  const bonus = (r.asi[key] ?? 0) || (r.pick ? 1 : 0);
  if (bonus) t.add(bonus * 2.5, `${R.sign(bonus)} ${ABILITY_NAME[key]}, your key ability`); else t.add(-5, `No bonus to ${ABILITY_NAME[key]}, your key ability`);
  const other = ABILITIES.filter((a) => a !== key && w[a] >= 2.5 && r.asi[a]); if (other.length) t.add(other.length * 1.5, `${other.map((a) => `${R.sign(r.asi[a]!)} ${ABILITY_NAME[a]}`).join(', ')}`);
  if (r.feat) t.add(6, 'A feat at level 1');
  if (r.move?.includes('F')) t.add(4, 'Can fly');
  if (/Magic Resistance/i.test(r.traits)) t.add(4, 'Magic Resistance');
  if (r.ac === 'tortle' && !CLASS[c.cls].armor.includes('medium')) t.add(4, 'Shell gives AC 17 with no armor');
  if (r.hpPerLevel) t.add(1.5, 'Extra hit points every level');
  if (c.style === 'cunning' && ((r.skills?.length ?? 0) + (r.pickSkills ?? 0))) t.add(3, 'Extra skills');
  return t.done();
}
function cls(c: Character, id: string): Verdict {
  const t = new Tally(id, one(GUIDE[id].races[c.race], true), 45), w = weights({ ...c, cls: id, sub: null, main: CLASS[id].kit.main }), key = ABILITIES.reduce((x, y) => (w[y] > w[x] ? y : x)), r = RACE[c.race];
  const b = (r.asi[key] ?? 0) || (r.pick ? 1 : 0);
  if (b) t.add(b * 2, `${r.name} gives ${R.sign(b)} ${ABILITY_NAME[key]}, its key ability`); else t.add(-4, `${r.name} gives nothing to ${ABILITY_NAME[key]}`);
  if (c.style) { const n = affinity(id, c.style); t.add([-22, -6, 6, 14][n], n >= 2 ? `A natural ${STYLE[c.style].name.toLowerCase()}` : n ? '' : `Not much of a ${STYLE[c.style].name.toLowerCase()}`); }
  return t.done();
}
export const subRating = (id: string) => { const s = SUBCLASS[id], g = GUIDE[s.cls].subs; return one(g[id] ?? g[id.replace('wizard-', 'wizard-school-of-')] ?? g[id.replace('wizard-school-of-', 'wizard-')], true); };
function sub(c: Character, id: string): Verdict {
  const t = new Tally(id, subRating(id)), s = R.scores(c);
  if (c.style) { if (styled(SUB_STYLE, c.style, id)) t.add(12, `Plays as a ${STYLE[c.style].name.toLowerCase()}`); else t.add(-3); }
  if (id === 'barbarian-path-of-the-battlerager' && RACE[c.race].family !== 'Dwarf') t.add(-30, 'Usually open to dwarves only');
  if (id === 'fighter-eldritch-knight' || id === 'rogue-arcane-trickster') { if (s.int >= 13) t.add(3, `Your Intelligence of ${s.int} powers its spells`); else t.add(-5, `Wants more Intelligence than ${s.int}`); }
  if (id === 'warlock-the-hexblade') t.add(2, 'Attacks with Charisma, adds medium armor and shields');
  const a = { ...c, sub: id, level: Math.max(c.level, CLASS[SUBCLASS[id].cls].subLevel) }, more = [...R.proficiencies(a).armor].filter((x) => !R.proficiencies({ ...c, sub: null }).armor.has(x));
  if (more.length && id !== 'warlock-the-hexblade') t.add(2, `Adds ${list(more.map((x) => (x === 'shield' ? 'shields' : `${x} armor`)))}`);
  return t.done();
}

const SKILL_VALUE: Record<string, number> = { Perception: 4, Stealth: 3, Persuasion: 3, Insight: 2.4, Athletics: 2.4, Investigation: 2.2, Arcana: 2, Deception: 2, Acrobatics: 1.8, Intimidation: 1.8, Survival: 1.5, 'Sleight of Hand': 1.5, History: 1.2, Nature: 1.2, Religion: 1, Medicine: 0.9, 'Animal Handling': 0.8, Performance: 0.8 };
const CUNNING = new Set(['Stealth', 'Deception', 'Persuasion', 'Sleight of Hand', 'Investigation', 'Perception', 'Acrobatics']);
export function skillValue(c: Character, n: string) {
  const s = R.scores(c), k = c.cls ? CLASS[c.cls] : null, noisy = c.armor && R.ARMOR[c.armor].noisy;
  return Math.max(0.2, R.mod(s[R.SKILLS[n]]) * 1.7 + SKILL_VALUE[n] + (c.style === 'cunning' && CUNNING.has(n) ? 2 : 0) + (n === 'Stealth' && noisy ? -3 : 0) + (k && k.skillList !== 'any' && !k.skillList.includes(n) ? 0.8 : 0));
}
let bgCache: { key: string; v: Map<string, Verdict> } | null = null;
function backgrounds(c: Character) {
  const key = JSON.stringify([c.race, c.cls, c.sub, c.base, c.racePicks, c.boosts, c.level, c.style, c.armor]);
  if (bgCache?.key === key) return bgCache.v;
  const s = R.scores(c), mine = R.raceSkills(c);
  const val = R.BACKGROUNDS.map((b) => {
    const fresh = b.skills.filter((x) => !mine.includes(x)), pool = b.choose ? (b.choose.from === 'any' ? Object.keys(R.SKILLS) : b.choose.from) : [];
    const picks = pool.filter((x) => !b.skills.includes(x)).sort((x, y) => skillValue(c, y) - skillValue(c, x)).slice(0, b.choose?.n ?? 0);
    const got = [...fresh, ...picks];
    return { b, got, v: got.reduce((n, x) => n + skillValue(c, x), 0) };
  });
  const top = Math.max(...val.map((x) => x.v)), p = R.prof(c.level);
  const v = new Map(val.map(({ b, got, v: n }) => {
    const t = new Tally(b.id, null, 12 + 82 * (n / top));
    for (const x of got.sort((y, z) => skillValue(c, z) - skillValue(c, y)).slice(0, 2)) { const m = R.mod(s[R.SKILLS[x]]); (m >= 1 ? t.pro : m < 0 ? t.con : t.pro).push(`${x} ${R.sign(m + p)}`); }
    const twice = b.skills.filter((x) => mine.includes(x)); if (twice.length) t.con.push(`Your race already has ${list(twice)}`);
    return [b.id, t.done(grade(t.score))] as const;
  }));
  bgCache = { key, v }; return v;
}

const gold = (s: string) => parseFloat(s.replace(/,/g, '')) || 0;
const purse = (lvl: number) => [75, 120, 250, 450, 800, 1500][Math.min(5, lvl - 1)];
function armor(c: Character, id: string): Verdict {
  const all = ['', ...R.ARMORS.map((a) => a.id)], ok = (x: string) => !x || R.armorProficient(c, R.ARMOR[x]), ac = (x: string) => R.armorClass({ ...c, armor: x || null }).ac;
  const best = Math.max(...all.filter(ok).map(ac)), a = id ? R.ARMOR[id] : null, me = ac(id), t = new Tally(id, null, 92 - (best - me) * 9);
  if (me === best) t.pro.push(`AC ${me}, the best you can wear`); else t.pro.push(`AC ${me}`);
  if (a) {
    if (!ok(id)) { t.score = Math.min(t.score, 40); t.add(-60, `Not proficient with ${a.kind} armor`); }
    if (a.noisy) t.add(c.cls === 'rogue' || c.cls === 'ranger' || c.style === 'cunning' ? -14 : -3, 'Loud: disadvantage on Stealth');
    if (a.str > R.scores(c).str && RACE[c.race].family !== 'Dwarf') t.add(-12, `Needs Strength ${a.str}`);
    if (c.cls === 'monk') t.add(-70, 'Switches off your martial arts');
    if (c.cls === 'barbarian' && a.kind === 'heavy') t.add(-70, 'Blocks your rage');
    if (gold(a.cost) > purse(c.level)) t.add(-26, `${a.cost} is a lot at level ${c.level}`);
  }
  return t.done(grade(t.score));
}
export const wantsShield = (c: Character) => R.proficiencies(c).armor.has('shield') && c.cls !== 'monk' && !(c.main && R.WEAPON[c.main].props.includes('two-handed')) && !c.off;

/** Average damage of a string like "1d8 + 3 slashing". */
export function average(dmg: string) { const m = dmg.match(/^(\d+)(?:d(\d+))?(?: ([+−]) (\d+))?/); return m ? (m[2] ? +m[1] * (+m[2] + 1) / 2 : +m[1]) + (m[4] ? (m[3] === '+' ? 1 : -1) * +m[4] : 0) : 0; }
/** Expected damage against a typical armor class for the level. */
const expected = (c: Character, w: R.Weapon) => { const a = R.attack(c, w); return Math.max(0, average(a.dmg)) * clamp((21 + a.hit - (13 + Math.floor(c.level / 4))) / 20, 0.05, 0.95); };
const CASTER = ['wizard', 'sorcerer', 'warlock', 'bard', 'druid', 'cleric', 'artificer'];
const POLES = ['glaive', 'halberd', 'quarterstaff', 'spear'];
const bestHit = (c: Character, slot: 'main' | 'off') => { const c0: Character = { ...c, off: slot === 'off' ? c.off : null }; return Math.max(0.1, ...R.WEAPONS.filter((x) => R.weaponProficient(c, x)).map((x) => expected(c0, x))); };
function weapon(c: Character, id: string, slot: 'main' | 'off' = 'main', top = bestHit(c, slot)): Verdict {
  const w = R.WEAPON[id], f = R.feats(c), has = (p: string) => w.props.includes(p), c0: Character = { ...c, off: slot === 'off' ? c.off : null };
  const e = expected(c0, w);
  const t = new Tally(id, null, 6 + 76 * Math.min(1, e / top)), at = R.attack(c0, w), prof = R.weaponProficient(c, w);
  t.add(average(w.dice) * 0.1, `${R.sign(at.hit)} to hit, ${at.dmg}`);
  if (!prof) t.add(-45, 'Not proficient');
  if (w.dice === '0') t.add(-25, 'Deals no damage');
  if (c.cls === 'rogue') { if (has('finesse') || w.ranged) t.add(8, 'Works with Sneak Attack'); else t.add(-45, 'No Sneak Attack'); }
  if (c.cls === 'monk') { const ok = !w.ranged && (id === 'shortsword' || (!w.martial && !has('two-handed'))); if (ok) t.add(10, 'A monk weapon'); else t.add(-25, 'Not a monk weapon'); }
  if (c.cls === 'barbarian' && (w.ranged || has('finesse') && R.scores(c).dex > R.scores(c).str)) t.add(-28, 'Rage only helps Strength attacks');
  if (c.cls === 'ranger' && w.ranged) t.add(12, 'Rangers shine at range');
  if ((c.cls === 'wizard' || c.cls === 'sorcerer') && w.ranged) t.add(8, 'Keeps you out of reach');
  if (has('heavy') && RACE[c.race].size === 'S') t.add(-25, 'Too heavy for a Small hero');
  if (has('loading') && c.level >= 5 && ['fighter', 'ranger', 'paladin', 'barbarian', 'monk'].includes(c.cls ?? '') && !f.includes('crossbow-expert')) t.add(-18, 'Loading blocks your extra attack');
  if (f.includes('polearm-master') && POLES.includes(id)) t.add(16, 'Fits Polearm Master');
  if (f.includes('great-weapon-master') && has('heavy') && !w.ranged) t.add(16, 'Fits Great Weapon Master');
  if (f.includes('sharpshooter') && w.ranged) t.add(20, 'Fits Sharpshooter');
  if (f.includes('crossbow-expert') && id.includes('crossbow')) t.add(16, 'Fits Crossbow Expert');
  if (f.includes('dual-wielder') && !w.ranged && !has('two-handed')) t.add(8, 'Fits Dual Wielder');
  if (has('reach')) t.add(3, 'Reach');
  if (id === 'lance') t.add(-40, 'Clumsy on foot');
  if (c.style === 'damage' && (has('heavy') || w.ranged)) t.add(4);
  if (c.style === 'tank') { if (!w.ranged && !has('two-handed')) t.add(8, 'Leaves a hand for a shield'); }
  if (slot === 'main' && c.shield && has('two-handed')) t.add(-12, 'You would stow your shield');
  if (slot === 'off') {
    const m = c.main ? R.WEAPON[c.main] : null;
    if (m && id === c.main) t.add(m.props.includes('light') ? 0 : -25);
    if (m && !m.ranged && (w.ranged || has('thrown'))) t.add(14, 'Covers you at range');
    if (m?.ranged && !w.ranged) t.add(18, 'For when they get close');
    if (m && !m.ranged && m.props.includes('light') && has('light') && !w.ranged && !c.shield) t.add(16, 'Light: fight with both');
    if (c.shield && !w.ranged && !m?.ranged && !has('thrown')) t.add(-12, 'Your other hand holds a shield');
  }
  return t.done(grade(t.score));
}

const DMG = (e?: string) => !!e && e !== 'heal';
const holds = (s: R.Spell) => s.dur.startsWith('Concentration');
function feat(c: Character, id: string, i = 0): Verdict | null {
  if (!c.cls) return null;
  const f = R.FEAT[id], t = new Tally(id, one(GUIDE[c.cls].feats[id], true), 46), without: Character = { ...c, boosts: c.boosts.map((b, k) => (k === i ? null : b)) };
  const s = R.scores(without), w = c.main ? R.WEAPON[c.main] : null, a = c.armor ? R.ARMOR[c.armor] : null, pr = R.proficiencies(without), sp = R.chosenSpells(c);
  const fit = (ok: boolean, plus: number, yes: string, minus: number, no: string) => (ok ? t.add(plus, yes) : t.add(-minus, no));
  if (f.half) { const a2 = halfPick(without, id, i); if (a2) { const gain = halfGain(without, id, i, a2); if (R.mod(s[a2] + 1) > R.mod(s[a2]) && s[a2] < 20) t.add(clamp(gain * 2.2, 2, 14), `Rounds ${ABILITY_NAME[a2]} up to ${s[a2] + 1}`); } }
  switch (id) {
    case 'great-weapon-master': fit(!!w && w.props.includes('heavy') && !w.ranged, 10, `Built for your ${w?.name.toLowerCase()}`, 35, 'Needs a heavy melee weapon'); break;
    case 'polearm-master': fit(!!c.main && POLES.includes(c.main), 10, `Extra attacks with your ${w?.name.toLowerCase()}`, 35, 'Needs a polearm, staff or spear'); break;
    case 'sharpshooter': fit(!!w?.ranged, 10, `Built for your ${w?.name.toLowerCase()}`, 35, 'Needs a ranged weapon'); break;
    case 'crossbow-expert': fit(!!c.main?.includes('crossbow'), 10, `Built for your ${w?.name.toLowerCase()}`, 25, 'Needs a crossbow'); break;
    case 'gunner': t.add(-35, 'Needs a firearm'); break;
    case 'dual-wielder': fit(!!c.main && !!c.off && !w?.ranged && !c.shield, 8, 'You carry two weapons', 30, 'Needs two melee weapons'); break;
    case 'defensive-duelist': fit(!!w?.props.includes('finesse'), 5, `Parry with your ${w?.name.toLowerCase()}`, 30, 'Needs a finesse weapon'); break;
    case 'shield-master': fit(c.shield, 8, 'You carry a shield', 40, 'Needs a shield'); break;
    case 'slasher': case 'piercer': case 'crusher': { const need = { slasher: 'slashing', piercer: 'piercing', crusher: 'bludgeoning' }[id]; fit(w?.type === need, 5, `Your ${w?.name.toLowerCase()} deals ${need} damage`, 22, `Needs ${need} attacks`); break; }
    case 'heavy-armor-master': fit(a?.kind === 'heavy', 6, 'You wear heavy armor', 35, 'Needs heavy armor'); break;
    case 'medium-armor-master': fit(a?.kind === 'medium' && s.dex >= 16, 6, 'Raises your AC by 1', 30, 'Needs medium armor and Dexterity 16'); break;
    case 'lightly-armored': case 'moderately-armored': case 'heavily-armored': { const k = { 'lightly-armored': 'light', 'moderately-armored': 'medium', 'heavily-armored': 'heavy' }[id]; if (pr.armor.has(k)) t.add(-70, `You already wear ${k} armor`); break; }
    case 'weapon-master': if (pr.weapons.has('martial')) t.add(-70, 'You already know every weapon'); break;
    case 'war-caster': if (sp.some(holds)) t.add(6, `Keeps up ${sp.find(holds)!.name}`); break;
    case 'resilient': { const p = R.saves(without); if (!p.con.p && c.level >= 4) t.add(5, 'Adds Constitution saves'); break; }
    case 'elemental-adept': { const n: Record<string, number> = {}; sp.forEach((x) => { if (['acid', 'cold', 'fire', 'lightning', 'thunder'].includes(x.el ?? '')) n[x.el!] = (n[x.el!] ?? 0) + 1; }); const m = Object.entries(n).sort((x, y) => y[1] - x[1])[0]; fit(!!m && m[1] >= 2, 6, `You know ${m?.[1]} ${m?.[0]} spells`, 14, 'You know few spells of one element'); break; }
    case 'spell-sniper': if (sp.some((x) => x.id === 'eldritch-blast')) t.add(6, 'Doubles the reach of Eldritch Blast'); break;
    case 'inspiring-leader': if (s.cha >= 16) t.add(4, `Scales with your Charisma of ${s.cha}`); break;
    case 'elven-accuracy': fit(['dex', 'int', 'wis', 'cha'].includes(keyAbility(c)), 28, 'Extra die whenever you have advantage', 15, 'Does nothing for Strength attacks'); break;
    case 'tough': t.add(0, `${R.sign(c.level * 2)} hit points`); break;
    case 'strike-of-the-giants': fit(!!w && !CASTER.includes(c.cls), 14, 'Elemental bursts on your hits', 15, 'Wants a weapon fighter'); break;
    case 'prodigy': t.add(12, 'A skill, and expertise in one'); break;
    case 'mounted-combatant': t.add(-8, 'Needs a mount'); break;
    case 'fey-touched': t.add(2, 'Free Misty Step'); break;
    case 'alert': t.add(0, '+5 initiative, never surprised'); break;
    case 'lucky': t.add(0, 'Three rerolls a day'); break;
  }
  if (styled(FEAT_STYLE, c.style, id)) t.add(8, `Suits a ${STYLE[c.style!].name.toLowerCase()}`);
  return t.done();
}
const withHalf = (c: Character, id: string, i: number, a?: Ability): Character => { const boosts = [...c.boosts]; for (let k = 0; k < i; k++) boosts[k] ??= null; boosts[i] = { kind: 'feat', id, a }; return { ...c, boosts }; };
const halfGain = (c: Character, id: string, i: number, a: Ability) => worth(withHalf(c, id, i, a)) - worth(withHalf(c, id, i));
/** Which ability a half-feat's +1 should go to. */
export function halfPick(c: Character, id: string, i: number): Ability | undefined {
  const h = R.FEAT[id].half; if (!h?.length) return undefined;
  if (id === 'resilient') { const p = R.saves(c); const ok = h.filter((a) => !p[a].p); for (const a of ['con', 'wis', 'dex'] as Ability[]) if (ok.includes(a)) return a; }
  return [...h].sort((a, b) => halfGain(c, id, i, b) - halfGain(c, id, i, a))[0];
}

const STAPLE = new Set('eldritch-blast hex shield healing-word fireball guidance vicious-mockery misty-step counterspell hypnotic-pattern bless spirit-guardians hunters-mark find-steed absorb-elements web pass-without-trace toll-the-dead fire-bolt mage-hand sacred-flame find-familiar spiritual-weapon faerie-fire aid revivify polymorph banishment wall-of-force goodberry conjure-animals booming-blade minor-illusion'.split(' '));
export function spellStyle(s: R.Spell): Style { return s.el === 'heal' ? 'support' : DMG(s.el) ? 'damage' : { abjuration: 'tank', enchantment: 'control', conjuration: 'control', divination: 'cunning', illusion: 'cunning', transmutation: 'support', necromancy: 'control', evocation: 'damage' }[s.school] as Style; }
const spellCtx = (c: Character) => ({ chosen: R.chosenSpells(c), k: R.casting(c), blade: /hexblade|bladesinging|battle-smith|armorer|swords|valor|eldritch-knight|arcane-trickster/.test(R.activeSub(c)?.id ?? '') });
function spell(c: Character, id: string, pre = spellCtx(c)): Verdict | null {
  if (!c.cls) return null;
  const s = R.SPELL[id], { k, blade } = pre;
  const t = new Tally(id, one(GUIDE[c.cls].spells[id], blade), 30), rest = pre.chosen.filter((x) => x.id !== id), same = rest.filter((x) => !x.lvl === !s.lvl);
  if (STAPLE.has(id) && (t.rating ?? 0) >= 3) t.add(6, 'A staple');
  if (k && s.lvl) t.add((s.lvl / k.maxLvl) * 7, s.lvl === k.maxLvl && s.lvl > 1 ? 'Among your strongest spells' : '');
  if (!s.lvl && DMG(s.el)) { if (!same.some((x) => DMG(x.el))) t.add(10, 'An attack you never run out of'); else t.add(-7); }
  const keep = rest.filter(holds).length;
  if (holds(s)) { if (keep >= 3 && keep >= rest.filter((x) => x.lvl).length / 2) t.add(-12, `You already have ${keep} concentration spells, and can hold one at a time`); else if (s.lvl) t.con.push('Needs concentration'); }
  if (s.lvl && !rest.some((x) => x.el === 'heal') && s.el === 'heal' && affinity(c.cls, 'support') >= 2) t.add(6, 'Your first healing spell');
  if (id === 'eldritch-blast') t.add(12, 'The warlock\'s signature attack');
  if (/\(ua\)|\(hb\)/i.test(s.name) || /-(ua|hb)$/.test(id)) t.add(-12, 'Playtest material: ask your DM');
  if (c.style && spellStyle(s) === c.style) t.add(7, `Suits a ${STYLE[c.style].name.toLowerCase()}`);
  return t.done();
}

export function verdict(c: Character, kind: Kind, id: string, x: Ctx = {}): Verdict | null {
  switch (kind) {
    case 'race': return race(c, id);
    case 'class': return cls(c, id);
    case 'sub': return sub(c, id);
    case 'bg': return c.cls ? backgrounds(c).get(id) ?? null : null;
    case 'armor': return c.cls ? armor(c, id) : null;
    case 'weapon': return c.cls ? weapon(c, id, x.slot) : null;
    case 'feat': return feat(c, id, x.boost);
    case 'spell': return spell(c, id);
  }
}
/** Every legal option of a kind, best first. */
export function rank(c: Character, kind: Kind, x: Ctx = {}): Verdict[] {
  const taken = new Set(R.feats({ ...c, boosts: c.boosts.map((b, i) => (i === x.boost ? null : b)) }));
  const ids: string[] = { race: () => RACES.map((r) => r.id), class: () => CLASSES.map((k) => k.id), sub: () => SUBCLASSES.filter((s) => s.cls === c.cls).map((s) => s.id), bg: () => R.BACKGROUNDS.map((b) => b.id),
    armor: () => (RACE[c.race].ac === 'tortle' ? [''] : ['', ...R.ARMORS.map((a) => a.id)]), weapon: () => R.WEAPONS.map((w) => w.id), feat: () => R.FEATS.filter((f) => !R.featBlocked(c, f) && !taken.has(f.id)).map((f) => f.id), spell: () => R.spellList(c).map((s) => s.id) }[kind]();
  const pre = kind === 'spell' ? spellCtx(c) : null, top = kind === 'weapon' && c.cls ? bestHit(c, x.slot ?? 'main') : 0;
  return ids.map((id) => (pre ? spell(c, id, pre) : top ? weapon(c, id, x.slot, top) : verdict(c, kind, id, x))).filter((v): v is Verdict => !!v).sort((a, b) => b.score - a.score);
}

// ── building automatically ─────────────────────────────────────

/** The best spells to fill every open slot, keeping the ones already chosen. */
export function fillSpells(c: Character): string[] {
  const k = R.casting(c); if (!k) return c.spells;
  const h = { ...c, spells: R.chosenSpells(c).map((s) => s.id) }, full = (cantrip: boolean) => R.chosenSpells(h).filter((s) => !s.lvl === cantrip).length >= (cantrip ? k.cantrips : k.known);
  for (const cantrip of [true, false]) while (!full(cantrip)) {
    // a warlock's Mystic Arcanum gives one spell of each level above 5th
    const high = new Set(k.pact ? R.chosenSpells(h).filter((s) => s.lvl > 5).map((s) => s.lvl) : []);
    const next = rank(h, 'spell').find((v) => { const s = R.SPELL[v.id]; return !s.lvl === cantrip && !h.spells.includes(v.id) && !high.has(s.lvl); });
    if (!next) break;
    h.spells = [...h.spells, next.id];
  }
  return h.spells;
}
export function fillSkills(c: Character): string[] {
  const out = [...c.skills];
  for (const n of Object.keys(R.SKILLS).sort((a, b) => skillValue(c, b) - skillValue(c, a))) if (!out.includes(n) && R.skillsFit(c, [...out, n])) out.push(n);
  return out;
}
export function fillBoosts(c: Character): R.Boost[] {
  const slots = R.boostSlots(c), h: Character = { ...c, boosts: [...c.boosts] };
  slots.forEach((s, i) => {
    const b = h.boosts[i]; if (b?.kind === 'feat' && R.FEAT[b.id].half && !b.a) h.boosts[i] = { ...b, a: halfPick(h, b.id, i) };
    if (b) return;
    h.boosts[i] = null;
    const f = rank(h, 'feat', { boost: i })[0], asi = bestAsi(h, i);
    h.boosts[i] = f && (s.featOnly || f.score > asiScore(h, i)) ? { kind: 'feat', id: f.id, a: halfPick(h, f.id, i) } : { kind: 'asi', a: asi.a, b: asi.b };
  });
  return h.boosts;
}
export function bestGear(c: Character): Pick<Character, 'armor' | 'shield' | 'main' | 'off'> {
  const shieldy = R.proficiencies(c).armor.has('shield') && c.style !== 'damage' && (c.style === 'tank' || ['cleric', 'druid', 'paladin', 'artificer', 'warlock'].includes(c.cls ?? '')) && c.cls !== 'monk';
  let h: Character = { ...c, off: null, shield: shieldy };
  // weapon first: it decides whether there is a hand for a shield
  h.main = rank({ ...h, shield: h.shield }, 'weapon', { slot: 'main' })[0]?.id ?? null;
  h.shield = wantsShield(h);
  h.armor = rank(h, 'armor')[0]?.id || null;
  const off = rank(h, 'weapon', { slot: 'off' }).find((v) => v.id !== h.main);
  if (off && off.score >= 55) h.off = off.id;
  return { armor: h.armor, shield: h.shield, main: h.main, off: h.off };
}
export interface Move { step: string; patch: Partial<Character> }
/** The steps that finish this hero. `fresh` rebuilds everything but class, level, style and name. */
export function plan(c0: Character, fresh: boolean): Move[] {
  let c: Character = fresh ? { ...R.blank(), name: c0.name, cls: c0.cls, level: c0.level, style: c0.style, method: c0.method === 'points' ? 'points' : 'array', alignment: c0.alignment } : { ...c0 };
  const out: Move[] = [], go = (step: string, patch: Partial<Character>) => { c = { ...c, ...patch }; out.push({ step, patch }); };
  if (!c.cls) go('class', { cls: rank(c, 'class')[0].id, sub: null });
  const k = CLASS[c.cls!];
  if (fresh) { const r = rank({ ...c, main: k.kit.main }, 'race')[0].id; go('race', { ...c, race: r, look: 0, racePicks: [] }); }
  if (!c.main && !c.armor) { const { main, off, armor: ar, shield } = k.kit; c = { ...c, main, off: off ?? null, armor: ar, shield: !!shield }; }
  const kit = fresh || !c0.main || (c0.main === k.kit.main && c0.armor === k.kit.armor && c0.off === (k.kit.off ?? null));
  if ((RACE[c.race].pick ?? 0) > c.racePicks.length) go('race', { racePicks: [...c.racePicks, ...bestRacePicks(c).filter((a) => !c.racePicks.includes(a))].slice(0, RACE[c.race].pick) });
  if (R.subUnlocked(c) && !R.activeSub(c)) go('subclass', { sub: rank(c, 'sub')[0].id });
  const untouched = JSON.stringify(c.base) === JSON.stringify(R.blank().base) || (c.method === 'points' && R.pointsSpent(c.base) < 27);
  if (fresh || untouched) {
    // scores and gear depend on each other, so settle them together
    const t = { ...c, base: bestBase(c) }; if (kit) Object.assign(t, bestGear(t));
    go('abilities', { base: bestBase(t) });
  }
  if (kit) { const g = bestGear(c); go('armor', { armor: g.armor, shield: g.shield }); go('weapons', { main: g.main, off: g.off }); }
  if (!c.bg) go('background', { bg: rank(c, 'bg')[0].id });
  { const boosts = fillBoosts(c); if (JSON.stringify(boosts) !== JSON.stringify(c.boosts)) go('feats', { boosts }); }
  { const skills = fillSkills(c); if (skills.length > c.skills.length) go('background', { skills }); }
  if (R.casting(c)) { const spells = fillSpells(c); if (spells.length > R.chosenSpells(c).length) go('spells', { spells }); }
  return out;
}

// ── the whole build ────────────────────────────────────────────

export interface Upgrade { step: string; from: string; to: string; gain: number; patch: Partial<Character> }
/** How good the choices made so far are, part by part, and what would help most. */
export function review(c: Character): { score: number; tier: Tier; parts: { step: string; name: string; score: number }[]; upgrades: Upgrade[] } | null {
  if (!c.cls) return null;
  const parts: { step: string; name: string; score: number; w: number }[] = [], ups: Upgrade[] = [];
  const part = (step: string, name: string, score: number, w: number) => parts.push({ step, name, score: Math.round(score), w });
  const up = (step: string, from: string, to: string, gain: number, patch: Partial<Character>) => { if (gain >= 9) ups.push({ step, from, to, gain, patch }); };
  { const v = race(c, c.race)!; part('race', 'Race', v.score, 1.2); } // changing race is a matter of taste, so it is never nagged about
  const s = R.activeSub(c);
  if (s) { const r = rank(c, 'sub'), v = r.find((x) => x.id === s.id)!; part('subclass', 'Subclass', v.score, 1.5); }
  {
    const w = weights(c), best = bestBase(c), now = worth({ ...c, boosts: [] }, w), top = worth({ ...c, boosts: [], base: best }, w), gap = top - now, sc = clamp(95 - gap * 6, 5);
    part('abilities', 'Abilities', sc, 1.6); if (gap > 1.5) up('abilities', 'Ability scores', 'best spread', 95 - sc, { base: best });
  }
  if (c.bg) { const v = backgrounds(c).get(c.bg)!; part('background', 'Background', v.score, 0.6); }
  if (RACE[c.race].ac !== 'tortle') {
    const r = rank(c, 'armor'), v = r.find((x) => x.id === (c.armor ?? ''))!, sh = !c.shield && wantsShield(c); part('armor', 'Armor', v.score - (sh ? 12 : 0), 1);
    up('armor', c.armor ? R.ARMOR[c.armor].name : 'No armor', r[0].id ? R.ARMOR[r[0].id].name : 'no armor', r[0].score - v.score, { armor: r[0].id || null });
    if (sh) up('armor', 'Empty hand', 'Shield', 12, { shield: true });
  }
  if (c.main) { const r = rank(c, 'weapon', { slot: 'main' }), v = r.find((x) => x.id === c.main)!; part('weapons', 'Weapon', v.score, CASTER.includes(c.cls) ? 0.5 : 1.2); up('weapons', R.WEAPON[c.main].name, R.WEAPON[r[0].id].name, (r[0].score - v.score) * (CASTER.includes(c.cls) ? 0.6 : 1), { main: r[0].id }); }
  const slots = R.boostSlots(c), fs: number[] = [];
  slots.forEach((sl, i) => {
    const b = c.boosts[i]; if (!b) return;
    const a = sl.featOnly ? -1 : asiScore(c, i), top = rank(c, 'feat', { boost: i })[0], asi = bestAsi(c, i);
    const now = b.kind === 'feat' ? feat(c, b.id, i)!.score : (() => { const strip = { ...c, boosts: c.boosts.map((x, k) => (k === i ? null : x)) }; const w = weights(c); return clamp(48 + (worth(c, w) - worth(strip, w)) * 6.5, 1, 96); })();
    fs.push(now);
    const boosts = [...c.boosts], useAsi = a >= top.score;
    boosts[i] = useAsi ? { kind: 'asi', a: asi.a, b: asi.b } : { kind: 'feat', id: top.id, a: halfPick(c, top.id, i) };
    up('feats', b.kind === 'feat' ? R.FEAT[b.id].name : `${cap(b.a)}${b.a === b.b ? '' : `, ${cap(b.b)}`} boost`, useAsi ? asiName(asi) : R.FEAT[top.id].name, Math.max(a, top.score) - now - 3, { boosts });
  });
  if (fs.length) part('feats', 'Feats', fs.reduce((x, y) => x + y, 0) / fs.length, 1.2);
  const sp = R.chosenSpells(c);
  if (sp.length) {
    const pre = spellCtx(c), vs = sp.map((x) => spell(c, x.id, pre)!); part('spells', 'Spells', vs.reduce((x, y) => x + y.score, 0) / vs.length, 1.4);
    const worst = vs.reduce((x, y) => (y.score < x.score ? y : x)), w = R.SPELL[worst.id];
    const rest = { ...c, spells: c.spells.filter((x) => x !== worst.id) }, best = rank(rest, 'spell').find((v) => v.id !== worst.id && !c.spells.includes(v.id) && !R.SPELL[v.id].lvl === !w.lvl && !(c.cls === 'warlock' && R.SPELL[v.id].lvl > 5 && R.SPELL[v.id].lvl !== w.lvl));
    if (best) up('spells', w.name, R.SPELL[best.id].name, best.score - worst.score - 6, { spells: c.spells.map((x) => (x === worst.id ? best.id : x)) });
  }
  const W = parts.reduce((n, p) => n + p.w, 0), score = Math.round(parts.reduce((n, p) => n + p.score * p.w, 0) / W);
  return { score, tier: grade(score), parts: parts.map(({ step, name, score: x }) => ({ step, name, score: x })), upgrades: ups.sort((a, b) => b.gain - a.gain) };
}
export const asiName = (a: { a: Ability; b: Ability }) => (a.a === a.b ? `${ABILITY_NAME[a.a]} +2` : `${ABILITY_NAME[a.a]} and ${ABILITY_NAME[a.b]} +1`);

/** What the hero is good at, 0 to 100 in each style, judged against their level. */
export function shape(c: Character): number[] {
  if (!c.cls) return [0, 0, 0, 0, 0];
  const L = c.level, k = R.casting(c), sp = R.chosenSpells(c), s = R.scores(c), subId = R.activeSub(c)?.id ?? '';
  const n = c.cls === 'fighter' ? (L >= 20 ? 4 : L >= 11 ? 3 : L >= 5 ? 2 : 1) : L >= 5 && (['barbarian', 'monk', 'paladin', 'ranger'].includes(c.cls) || /armorer|battle-smith|valor|swords|bladesinging/.test(subId)) ? 2 : 1;
  let dpr = c.main ? expected(c, R.WEAPON[c.main]) * n : 0;
  if (c.cls === 'rogue') dpr += Math.ceil(L / 2) * 3.5 * 0.7;
  if (c.cls === 'barbarian') dpr += 2 * n; if (c.cls === 'paladin') dpr += 2 + L * 0.4; if (c.cls === 'monk') dpr += (3 + R.mod(s.dex)) * 0.7;
  if (k && sp.some((x) => !x.lvl && DMG(x.el))) { const dice = L >= 17 ? 4 : L >= 11 ? 3 : L >= 5 ? 2 : 1; dpr = Math.max(dpr, dice * (sp.some((x) => x.id === 'eldritch-blast') ? 5.5 + (L >= 2 ? R.mod(s.cha) : 0) : 5) * 0.65); }
  if (k) dpr += Math.min(4, sp.filter((x) => x.lvl && DMG(x.el)).length) * (0.5 + L * 0.2);
  const part = (st: Style) => (k ? Math.min(1, sp.filter((x) => spellStyle(x) === st).length / Math.max(3, sp.length * 0.4)) : 0), lean = (st: Style) => affinity(c.cls!, st) / 3 + (styled(SUB_STYLE, st, subId) ? 0.3 : 0) + R.feats(c).filter((f) => styled(FEAT_STYLE, st, f)).length * 0.08;
  const ac = R.armorClass(c).ac, hp = R.hitPoints(c), sk = R.skills(c).sort((a, b) => b.v - a.v).slice(0, 6).reduce((x, y) => x + y.v, 0) / 6;
  return [
    clamp(64 * Math.min(1.15, dpr / (6.5 + L * 1.25)) + 22 * lean('damage')),
    clamp(48 * clamp((ac - 9) / 11, 0, 1.1) + 34 * Math.min(1.2, hp / (12 + (L - 1) * 8)) + 22 * lean('tank')),
    clamp(48 * lean('control') + 34 * part('control') + (k ? (k.dc - 10) * 3 : 0)),
    clamp(50 * lean('support') + 45 * part('support')),
    clamp(34 * lean('cunning') + 70 * clamp(sk / (5 + R.prof(L)), 0, 1)),
  ].map((x) => Math.round(clamp(x, 4)));
}

/** The numbers a choice would change, for the preview card. */
export function compare(a: Character, b: Character): { name: string; from: string; to: string; up: boolean | null }[] {
  const out: { name: string; from: string; to: string; up: boolean | null }[] = [], num = (name: string, x: number, y: number, f: (n: number) => string = String) => { if (x !== y) out.push({ name, from: f(x), to: f(y), up: y > x }); };
  num('Armor class', R.armorClass(a).ac, R.armorClass(b).ac);
  if (a.cls && b.cls) num('Hit points', R.hitPoints(a), R.hitPoints(b));
  num('Speed', R.speed(a), R.speed(b)); num('Initiative', R.initiative(a), R.initiative(b), R.sign);
  const x = R.attacks(a)[0], y = R.attacks(b)[0];
  if (x && y) { num('To hit', x.hit, y.hit, R.sign); num('Damage', average(x.dmg), average(y.dmg), (n) => `${Math.round(n * 10) / 10}`); }
  const p = R.casting(a), q = R.casting(b); if (p && q) num('Spell DC', p.dc, q.dc);
  const s = R.scores(a), t = R.scores(b); for (const k of ABILITIES) num(ABILITY_NAME[k], s[k], t[k]);
  return out.slice(0, 7);
}
