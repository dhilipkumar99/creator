import { describe, expect, it } from 'vitest';
import * as A from '../src/advisor';
import * as R from '../src/rules';
import { CLASS, CLASSES, SUBCLASSES } from '../src/data/classes';
import { RACES } from '../src/data/races';

const hero = (o: Partial<R.Character>): R.Character => ({ ...R.blank(), ...o });
const build = (o: Partial<R.Character>, fresh = true) => A.plan(hero(o), fresh).reduce<R.Character>((c, m) => ({ ...c, ...m.patch }), hero(o));

describe('ratings cover the app', () => {
  it('every subclass is rated', () => { expect(SUBCLASSES.filter((s) => !A.subRating(s.id)).map((s) => s.id)).toEqual([]); });
  it('every race but the grung is rated for every class', () => { for (const k of CLASSES) expect(RACES.filter((r) => !A.GUIDE[k.id].races[r.id]).map((r) => r.id)).toEqual(['grung']); });
  it('matches the sheet', () => {
    const c = hero({ cls: 'warlock' });
    expect(A.verdict(c, 'race', 'half-elf')!.tier).toBe('S'); expect(A.verdict(c, 'race', 'goliath')!.tier).toBe('C');
    expect(A.verdict(c, 'sub', 'warlock-the-undying')!.tier).toBe('C'); expect(A.verdict(hero({ cls: 'wizard' }), 'sub', 'wizard-divination')!.tier).toBe('S');
  });
});
describe('advice', () => {
  it('puts the key ability first', () => { for (const [k, a] of [['wizard', 'int'], ['cleric', 'wis'], ['warlock', 'cha'], ['rogue', 'dex'], ['barbarian', 'str'], ['fighter', 'str']] as const) { const b = A.bestBase(hero({ cls: k, main: CLASS[k].kit.main })); expect([k, b[a]]).toEqual([k, 15]); } });
  it('spends exactly 27 points', () => { for (const k of CLASSES) { const b = A.bestBase(hero({ cls: k.id, method: 'points' })); expect(R.pointsSpent(b)).toBe(27); } });
  it('judges feats by gear', () => {
    const big = hero({ cls: 'fighter', level: 4, main: 'greatsword' }), bow = hero({ cls: 'fighter', level: 4, main: 'longbow' });
    expect(A.verdict(big, 'feat', 'great-weapon-master')!.score).toBeGreaterThan(A.verdict(bow, 'feat', 'great-weapon-master')!.score + 30);
    expect(A.verdict(bow, 'feat', 'sharpshooter')!.score).toBeGreaterThan(A.verdict(big, 'feat', 'sharpshooter')!.score + 30);
  });
  it('keeps monks out of armor and rogues off greatswords', () => { expect(A.rank(hero({ cls: 'monk', base: { str: 10, dex: 15, con: 13, int: 8, wis: 14, cha: 12 } }), 'armor')[0].id).toBe(''); const w = R.WEAPON[A.rank(hero({ cls: 'rogue', base: { str: 8, dex: 15, con: 13, int: 12, wis: 14, cha: 10 } }), 'weapon')[0].id]; expect(w.props.includes('finesse') || w.ranged).toBe(true); });
  it('playstyle tilts the class', () => { expect(A.rank(hero({ race: 'half-elf', style: 'support' }), 'class')[0].id).toBe('bard'); });
});
describe('auto-build', () => {
  for (const k of CLASSES) for (const level of [1, 5, 20]) it(`${k.id} ${level}`, () => {
    const c = build({ cls: k.id, level, name: 'Test' });
    expect(R.todo(c)).toEqual({});
    const v = A.review(c)!; if (process.env.SHOW) process.stdout.write([k.id, level, v.score, c.race, c.sub, JSON.stringify(R.scores(c)), c.bg, c.armor, c.shield, c.main, c.off, c.boosts.map((b) => (b?.kind === 'feat' ? b.id : b && `${b.a}/${b.b}`)).join(), c.spells.slice(0, 14).join(), v.parts.map((p) => p.name + p.score).join(' '), v.upgrades.map((u) => `${u.from}>${u.to} ${u.gain.toFixed()}`), A.shape(c)].join(' | ') + '\n');
    expect(v.score).toBeGreaterThanOrEqual(62);
    if (c.main) expect(R.weaponProficient(c, R.WEAPON[c.main])).toBe(true);
    if (c.armor) expect(R.armorProficient(c, R.ARMOR[c.armor])).toBe(true);
  });
  it('keeps what the player chose', () => { const c = build({ race: 'goliath', cls: 'wizard', level: 4, sub: 'wizard-necromancy', bg: 'sage', spells: ['fire-bolt'] }, false); expect([c.race, c.sub, c.bg]).toEqual(['goliath', 'wizard-necromancy', 'sage']); expect(c.spells).toContain('fire-bolt'); });
  it('works from nothing', () => { const c = build({ name: 'x' }, false); expect(c.cls).not.toBeNull(); expect(R.todo(c)).toEqual({}); });
});
