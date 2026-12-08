import { describe, expect, it } from 'vitest';
import { existsSync } from 'node:fs';
import * as R from '../src/rules';
import { CLASSES, SUBCLASSES } from '../src/data/classes';
import { RACES } from '../src/data/races';
import looks from '../src/data/looks.json';
import icons from '../src/data/icons.json';
import { decode, encode, sanitize } from '../src/ui/store';

const hero = (o: Partial<R.Character>): R.Character => ({ ...R.blank(), ...o });
const b = (str: number, dex: number, con: number, int: number, wis: number, cha: number) => ({ str, dex, con, int, wis, cha });

describe('numbers', () => {
  it('fighter in plate with a shield', () => {
    const c = hero({ race: 'human', cls: 'fighter', base: b(15, 14, 13, 10, 12, 8), armor: 'plate', shield: true, main: 'longsword' });
    const s = R.scores(c);
    expect(s.str).toBe(16); // +1 to everything
    expect(R.armorClass(c).ac).toBe(20);
    expect(R.hitPoints(c)).toBe(12);
    expect(R.attacks(c)[0].hit).toBe(5);
    expect(R.attacks(c)[0].dmg).toBe('1d8 + 3 slashing');
  });
  it('barbarian unarmored defense, medium armor cap', () => {
    const c = hero({ cls: 'barbarian', base: b(15, 13, 15, 8, 8, 8) });
    expect(R.armorClass(c).ac).toBe(10 + 2 + 3);
    expect(R.armorClass({ ...c, base: b(15, 17, 15, 8, 8, 8), armor: 'half-plate' }).ac).toBe(17);
  });
  it('wizard 5', () => {
    const c = hero({ cls: 'wizard', level: 5, base: b(8, 14, 13, 15, 12, 10) }), k = R.casting(c)!;
    expect(k.slots).toEqual([4, 3, 2]); expect(k.known).toBe(8); expect(k.cantrips).toBe(4); expect(k.dc).toBe(14); expect(R.hitPoints(c)).toBe(6 + 2 + 4 * 6);
  });
  it('half, third and pact casters', () => {
    expect(R.casting(hero({ cls: 'paladin', level: 1 }))).toBeNull();
    expect(R.casting(hero({ cls: 'paladin', level: 5 }))!.slots).toEqual([4, 2]);
    expect(R.casting(hero({ cls: 'warlock', level: 5 }))!.pact).toEqual({ n: 2, lvl: 3 });
    expect(R.casting(hero({ cls: 'fighter', sub: 'fighter-eldritch-knight', level: 2 }))).toBeNull();
    expect(R.casting(hero({ cls: 'fighter', sub: 'fighter-eldritch-knight', level: 7 }))!.slots).toEqual([4, 2]);
  });
  it('boosts arrive on the right levels and stop at 20', () => {
    expect(R.boostSlots(hero({ cls: 'fighter', level: 20 })).length).toBe(7);
    expect(R.boostSlots(hero({ cls: 'rogue', level: 20 })).length).toBe(6);
    expect(R.boostSlots(hero({ cls: 'wizard', level: 20 })).length).toBe(5);
    expect(R.scores(hero({ cls: 'fighter', level: 8, base: b(18, 10, 10, 10, 10, 10), boosts: [{ kind: 'asi', a: 'str', b: 'str' }, { kind: 'asi', a: 'str', b: 'str' }] })).str).toBe(20);
  });
  it('point buy costs 27 for 15 15 15 8 8 8', () => expect(R.pointsSpent(b(15, 15, 15, 8, 8, 8))).toBe(27));
});

describe('data', () => {
  it('every race has art on disk', () => { for (const r of RACES) for (const l of r.looks) { expect(looks, l).toHaveProperty(l); expect(existsSync(`public/looks/${l}.avif`), l).toBe(true); expect(existsSync(`public/thumbs/${l}.webp`), l).toBe(true); } });
  it('spirits, icons and kits resolve', () => {
    for (const s of SUBCLASSES) { expect(icons).toHaveProperty(s.icon); for (const p of [s.loom, s.pet]) if (p) expect(existsSync(`public/spirits/${p}.avif`), p).toBe(true); }
    for (const c of CLASSES) { expect(icons).toHaveProperty(c.icon); expect(R.WEAPON[c.kit.main], c.id).toBeTruthy(); if (c.kit.armor) expect(R.ARMOR[c.kit.armor]).toBeTruthy(); const h = hero({ cls: c.id }); expect(R.weaponProficient(h, R.WEAPON[c.kit.main])).toBe(true); if (c.kit.armor) expect(R.armorProficient(h, R.ARMOR[c.kit.armor])).toBe(true); }
    for (const x of R.BACKGROUNDS) { expect(existsSync(`public/bg/${x.bg}.webp`)).toBe(true); expect(existsSync(`public/floor/${x.floor}.jpg`)).toBe(true); }
  });
  it('every class at every level gives sane numbers', () => {
    for (const k of CLASSES) for (let level = 1; level <= 20; level++) for (const s of SUBCLASSES.filter((x) => x.cls === k.id)) {
      const c = hero({ cls: k.id, sub: s.id, level }); R.todo(c); R.skills(c); R.saves(c); R.attacks(c);
      expect(R.hitPoints(c)).toBeGreaterThan(0);
      const q = R.casting(c); if (q) expect(R.spellList(c).filter((x) => x.lvl).length, `${s.id} ${level}`).toBeGreaterThanOrEqual(q.known);
    }
  });
});

describe('saved heroes', () => {
  it('survive a share link', () => { const c = hero({ name: 'Æthel ☀', cls: 'monk', level: 6, race: 'human' }); expect(decode(encode(c))).toEqual(c); });
  it('never trust what is inside', () => {
    const c = sanitize({ race: '__proto__', cls: 'constructor', level: 999, base: { str: 'x', dex: 99 }, boosts: [null, 5, { kind: 'feat', id: 'nope' }], spells: ['fireball', 3], skills: [{}], main: 7, name: 5 });
    expect(c.race).toBe('human'); expect(c.cls).toBeNull(); expect(c.level).toBe(20); expect(c.boosts).toEqual([null, null, null]); expect(decode('%%%')).toBeNull(); expect(sanitize(null)).toEqual(R.blank());
  });
});
