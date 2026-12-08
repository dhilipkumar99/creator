import { expect, test } from 'vitest';
import book from '../src/data/rulebook.json';
import { SUBCLASSES, CLASSES } from '../src/data/classes';
import { RACES } from '../src/data/races';
import * as R from '../src/rules';
import { sheetHTML, sheetSpells, type Book } from '../src/ui/print';
const b = book as unknown as Book;

test('every ability a hero can have is explained', () => {
  const miss: string[] = [];
  for (const s of R.SPELLS) if (!b.spells[s.id]?.t.join('').length) miss.push(s.name);
  for (const f of R.FEATS) if (!b.feats[f.id]) miss.push(f.name);
  for (const r of RACES) for (const t of r.traits.split(', ').filter(Boolean)) if (!b.traits[`${r.name}: ${t}`] && !b.traits[t]) miss.push(`${r.name}: ${t}`);
  for (const c of CLASSES) if (!b.classes[c.id]?.length) miss.push(c.name);
  for (const s of SUBCLASSES) if (!b.subs[s.id]?.length) miss.push(s.id);
  for (const k of Object.keys(b.subs)) if (!SUBCLASSES.some((s) => s.id === k)) miss.push(`unknown ${k}`);
  expect(miss).toEqual([]);
});

test('the sheet explains features up to the hero\'s level and no further', () => {
  const c = { ...R.blank(), cls: 'cleric', sub: 'cleric-light-domain', level: 5, spells: ['sacred-flame', 'bless'] };
  const h = sheetHTML(c, b);
  for (const x of ['Warding Flare', 'Destroy Undead', 'Fireball', 'Bless']) expect(h).toContain(x);
  expect(h).not.toContain('Corona of Light');
  expect(h).not.toContain('…');
});

test('a hero without magic gets no spell page', () => {
  expect(sheetHTML({ ...R.blank(), cls: 'fighter', sub: 'fighter-champion', level: 3 }, b)).not.toContain('class="pg spells"');
});

test('the sheet escapes the name', () => {
  expect(sheetHTML({ ...R.blank(), name: '<img src=x>' }, b)).not.toContain('<img src=x>');
});

test('spells from race and feats are listed at the level they arrive', () => {
  const names = (c: R.Character) => sheetSpells(c, b).list.map((x) => x.name);
  const drow = { ...R.blank(), race: 'drow', cls: 'fighter' };
  expect(names({ ...drow, level: 2 })).toEqual(['Dancing Lights']);
  expect(names({ ...drow, level: 5 })).toEqual(['Dancing Lights', 'Faerie Fire', 'Darkness']);
  expect(names({ ...R.blank(), cls: 'fighter', level: 4, boosts: [{ kind: 'feat', id: 'fey-touched', a: 'wis' }] })).toEqual(['Misty Step']);
});
