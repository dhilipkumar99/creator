// The printable sheet: one page of numbers, then every ability explained, then the spell list.
import * as R from '../rules';
import { CLASS } from '../data/classes';
import { RACE } from '../data/races';
import ICONS from '../data/icons.json';

interface Entry { l: number; n: string; t: string[]; /** one option of this list */ o?: string }
export interface Book {
  spells: Record<string, { t: string[]; h?: string; m?: string; r?: 1 }>; feats: Record<string, string>; traits: Record<string, string>;
  classes: Record<string, Entry[]>; subs: Record<string, Entry[]>; granted: Record<string, [number, string][]>;
}
const esc = (s: string) => s.replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);
const svg = (n: string) => `<svg viewBox="0 0 512 512"><path d="${(ICONS as Record<string, string>)[n] ?? ''}"/></svg>`;
const boxes = (n: number) => '<i class="bx"></i>'.repeat(n);
const nth = (n: number) => `${n}${['th', 'st', 'nd', 'rd'][n] ?? 'th'}`;
const cap = (s: string) => s[0].toUpperCase() + s.slice(1);

/** "Bear: does this. Eagle: does that." becomes a list. */
const LEAD = /(?<=[.:] )(?=(?:\d+(?: to \d+)? )?[A-Z][\w'’-]*(?: [\w'’-]+){0,4}(?: \(\d\+?\))?: [\w+])/;
function spread(line: string) {
  const bits = line.split(LEAD), items = bits.filter((b, i) => i || LEAD.test(`. ${b}`));
  if (items.length < 3) return `<p>${esc(line)}</p>`;
  const intro = items.length < bits.length ? `<p>${esc(bits[0])}</p>` : '';
  return `${intro}<ul>${items.map((b) => { const i = b.indexOf(':'); return `<li><b>${esc(b.slice(0, i))}.</b> ${esc(cap(b.slice(i + 1).trim()))}</li>`; }).join('')}</ul>`;
}

/** Paragraphs, bullets and | tables | from the SRD's plain text. */
function prose(ps: string[]) {
  let out = '', list: string[] = [], rows: string[][] = [];
  const flush = () => {
    if (list.length) out += `<ul>${list.map((x) => `<li>${x}</li>`).join('')}</ul>`;
    if (rows.length) out += `<table>${rows.map((r, i) => `<tr>${r.map((x) => (i ? `<td>${x}</td>` : `<th>${x}</th>`)).join('')}</tr>`).join('')}</table>`;
    list = []; rows = [];
  };
  for (const line of ps.flatMap((p) => p.split('\n')).map((x) => x.trim()).filter(Boolean)) {
    if (line[0] === '|') { if (list.length) flush(); if (!/^\|[-\s|:]+$/.test(line)) rows.push(line.replace(/^\||\|$/g, '').split('|').map((x) => esc(x.trim()))); }
    else if (/^[-•] /.test(line)) { if (rows.length) flush(); list.push(esc(line.slice(2))); }
    else { flush(); out += spread(line); }
  }
  flush(); return out;
}

/** What a feature that grows with level comes to right now. */
function now(c: R.Character, n: string): string {
  const L = c.level, s = R.scores(c), up = (...x: [number, string | number][]) => x.filter(([l]) => L >= l).at(-1)![1], m = (a: R.Ability) => Math.max(1, R.mod(s[a]));
  switch (`${c.cls}:${n}`) {
    case 'barbarian:Rage': return `${L >= 20 ? 'Unlimited rages' : `${up([1, 2], [3, 3], [6, 4], [12, 5], [17, 6])} rages per long rest`}, +${up([1, 2], [9, 3], [16, 4])} damage`;
    case 'barbarian:Brutal Critical': return `${up([1, 1], [13, 2], [17, 3])} extra dice on a critical hit`;
    case 'bard:Bardic Inspiration': return `d${up([1, 6], [5, 8], [10, 10], [15, 12])}, ${m('cha')} uses per ${L >= 5 ? 'short or long' : 'long'} rest`;
    case 'bard:Song of Rest': return `d${up([1, 6], [9, 8], [13, 10], [17, 12])}`;
    case 'cleric:Channel Divinity': return `${up([1, 1], [6, 2], [18, 3])} per short or long rest`;
    case 'paladin:Channel Divinity': return '1 per short or long rest';
    case 'cleric:Destroy Undead': return `challenge ${up([1, '1/2'], [8, 1], [11, 2], [14, 3], [17, 4])} or lower`;
    case 'druid:Wild Shape': return `challenge ${up([1, '1/4, no flying or swimming speed'], [4, '1/2, no flying speed'], [8, 1])}${L >= 20 ? ', unlimited uses' : ', 2 uses per short or long rest'}, up to ${Math.floor(L / 2)} hours`;
    case 'fighter:Second Wind': return `1d10 + ${L}`;
    case 'fighter:Extra Attack': return `${up([1, 2], [11, 3], [20, 4])} attacks`;
    case 'fighter:Action Surge': return `${up([1, 1], [17, 2])} per short or long rest`;
    case 'fighter:Indomitable': return `${up([1, 1], [13, 2], [17, 3])} per long rest`;
    case 'monk:Martial Arts': return `d${up([1, 4], [5, 6], [11, 8], [17, 10])}`;
    case 'monk:Ki': return `${L} ki points, save DC ${8 + R.prof(L) + R.mod(s.wis)}`;
    case 'monk:Unarmored Movement': return `+${10 + 5 * Math.floor((L - 2) / 4)} feet`;
    case 'monk:Deflect Missiles': return `reduce by 1d10 + ${R.mod(s.dex) + L}`;
    case 'paladin:Lay on Hands': return `${L * 5} hit points per long rest`;
    case 'paladin:Divine Sense': return `${1 + Math.max(0, R.mod(s.cha))} per long rest`;
    case 'paladin:Aura of Protection': return `+${m('cha')} to saves, within ${L >= 18 ? 30 : 10} feet`;
    case 'rogue:Sneak Attack': return `${Math.ceil(L / 2)}d6`;
    case 'sorcerer:Font of Magic': return `${L} sorcery points. Making a slot costs 2, 3, 5, 6 or 7 points for 1st to 5th level`;
    case 'sorcerer:Metamagic': return `${up([1, 2], [10, 3], [17, 4])} options known`;
    case 'warlock:Eldritch Invocations': return `${up([1, 2], [5, 3], [7, 4], [9, 5], [12, 6], [15, 7], [18, 8])} known`;
    case 'wizard:Arcane Recovery': return `${Math.ceil(L / 2)} levels of slots, once per day`;
    default: return '';
  }
}

const card = (e: { n: string; tag?: string; now?: string; body: string }) => `<article><h4><span>${esc(e.n)}</span>${e.tag ? `<em>${esc(e.tag)}</em>` : ''}</h4>${e.now ? `<p class="now">At your level: ${esc(e.now)}</p>` : ''}${e.body}</article>`;

function features(c: R.Character, list: Entry[]) {
  const have = list.filter((e) => e.l <= c.level).sort((a, b) => a.l - b.l);
  return have.filter((e) => !e.o).map((e) => {
    const opts = have.filter((o) => o.o === e.n);
    return card({ n: e.n, tag: nth(e.l), now: now(c, e.n), body: prose(e.t) + (opts.length ? `<div class="opts"><h5>Options: tick the ones you take</h5>${opts.map((o) => `<div><i class="bx"></i><b>${esc(o.n)}.</b> ${prose(o.t).replace(/^<p>/, '').replace('</p>', '')}</div>`).join('')}</div>` : '') });
  }).join('');
}

/** Spells that traits, feats and subclass features name as castable at this level. */
function named(c: R.Character, book: Book): R.Spell[] {
  const r = RACE[c.race], sub = R.activeSub(c), hit = new Map<string, R.Spell>();
  const texts = [...r.traits.split(', ').filter((t) => t !== 'Healing Machine').map((t) => book.traits[`${r.name}: ${t}`] ?? book.traits[t] ?? ''), ...R.feats(c).map((f) => book.feats[f] ?? ''), ...(sub ? (book.subs[sub.id] ?? []).filter((e) => e.l <= c.level && e.t.length === 1 && !e.o).map((e) => (e.n === 'Elemental disciplines' ? e.t[0].replaceAll('. ', '; cast ') : e.t[0])) : [])];
  for (const t of texts) for (const line of t.split(/(?<=\.) /)) {
    if (!/\b(cast|know|learn)\b/i.test(line)) continue;
    for (const s of R.SPELLS) {
      const i = line.search(new RegExp(`(?<=\\W)${s.name.replace(/[^\w\s]/g, '\\$&')}(?![\\w'])`));
      const from = i < 0 ? 0 : +([...line.slice(0, i).matchAll(/\b(?:from|at) (\d+)(?:st|nd|rd|th)(?!-| level (?:once|without))/gi)].at(-1)?.[1] ?? 0);
      if (i >= 0 && from <= c.level && !/\bat$/.test(line.slice(0, i).trim())) hit.set(s.id, s);
    }
  }
  // "Gust of Wind" is not Gust, and a lunar sorcerer's list opens up by level
  return [...hit.values()].filter((s) => ![...hit.values()].some((x) => x.name.startsWith(`${s.name} `)) && !(sub?.id === 'sorcerer-lunar-sorcery' && s.lvl * 2 - 1 > c.level));
}

/** Every spell the hero can cast, and where the ones they didn't choose come from. */
export function sheetSpells(c: R.Character, book: Book) {
  const sub = R.activeSub(c), k = R.casting(c), from = new Map<string, string>(), own = R.chosenSpells(c);
  const free = sub && k ? (book.granted[sub.id] ?? []).filter(([l]) => l <= c.level).map(([, id]) => R.SPELL[id]) : [];
  const extra = named(c, book).filter((s) => ![...own, ...free].some((x) => x.id === s.id));
  for (const s of free) from.set(s.id, s.lvl && k!.prepared ? 'Always prepared' : 'From subclass');
  for (const s of extra) from.set(s.id, 'From a trait, feat or feature');
  return { from, list: [...new Map([...own, ...free, ...extra].map((s) => [s.id, s])).values()].sort((a, b) => a.lvl - b.lvl || a.name.localeCompare(b.name)) };
}

export function sheetHTML(c: R.Character, book: Book): string {
  const s = R.scores(c), ac = R.armorClass(c), k = R.casting(c), sv = R.saves(c), sub = R.activeSub(c), r = RACE[c.race], bg = c.bg ? R.BACKGROUND[c.bg] : null, cls = c.cls ? CLASS[c.cls] : null;
  const sk = R.skills(c), pr = R.proficiencies(c), p = R.prof(c.level), wpn = (x: string) => R.WEAPON[x]?.name ?? cap(x);
  const { list: spells, from } = sheetSpells(c, book);
  const base = import.meta.env.BASE_URL, name = esc(c.name || 'Unnamed hero');
  const line = `Level ${c.level} ${r.name}${cls ? ` ${cls.name}` : ''}${sub ? `, ${sub.name}` : ''}`;
  const head = (t: string, ic: string) => `<header class="bar">${svg(ic)}<h2>${t}</h2><p><b>${name}</b>${line}</p></header>`;
  const fact = (k2: string, v: string) => (v ? `<p><b>${k2}</b> ${v}</p>` : '');
  const sec = (t: string, body: string) => (body ? `<section class="group"><h3>${t}</h3>${body}</section>` : '');
  const gear = [c.armor && R.ARMOR[c.armor].name, c.shield && 'Shield', c.main && R.WEAPON[c.main].name, c.off && R.WEAPON[c.off].name].filter(Boolean).join(', ');

  const one = `<section class="pg front">
    <header class="hero"><img src="${base}looks/${r.looks[c.look] ?? r.looks[0]}.avif" alt=""><div><h1>${name}</h1><p>${line}</p><dl>${[['Background', bg?.name ?? ''], ['Alignment', c.alignment], ['Size', r.size === 'S' ? 'Small' : 'Medium'], ['Proficiency', R.sign(p)], ['Player', ''], ['Experience', '']].map(([a, b]) => `<div><dt>${a}</dt><dd>${esc(b)}</dd></div>`).join('')}</dl></div>${svg(cls?.icon ?? 'dice-twenty-faces-twenty')}</header>
    <div class="vit">${([['Armor class', ac.ac, ac.from], ['Initiative', R.sign(R.initiative(c)), ''], ['Speed', `${R.speed(c)}`, r.move ? r.move.replace(/F$/, ' ft flying').replace(/S$/, ' ft swimming').replace(/C$/, ' ft climbing') : 'feet'], ['Passive perception', R.passivePerception(c), ''], ...(k ? [['Spell save DC', k.dc, R.ABILITY_NAME[k.ability]], ['Spell attack', R.sign(k.atk), '']] : [])] as [string, string | number, string][]).map(([a, b, x]) => `<div><b>${b}</b><span>${a}</span><small>${x}</small></div>`).join('')}</div>
    <div class="grid">
      <div class="abs">${R.ABILITIES.map((a) => `<div class="ab"><span>${R.ABILITY_NAME[a]}</span><b>${R.sign(R.mod(s[a]))}</b><u>${s[a]}</u></div>`).join('')}</div>
      <div><div class="box"><h3>Saving throws</h3><ul class="sk">${R.ABILITIES.map((a) => `<li class="${sv[a].p ? 'on' : ''}"><i></i><b>${R.sign(sv[a].v)}</b>${R.ABILITY_NAME[a]}</li>`).join('')}</ul></div>
        <div class="box"><h3>Skills</h3><ul class="sk">${sk.map((x) => `<li class="${x.p ? 'on' : ''}"><i></i><b>${R.sign(x.v)}</b>${x.name}<small>${x.a}</small></li>`).join('')}</ul></div></div>
      <div><div class="box hp"><h3>Hit points</h3><div><b>${cls ? R.hitPoints(c) : ''}<small>Maximum</small></b><span><small>Current</small></span><span><small>Temporary</small></span></div><div><p><b>Hit Dice</b> ${cls ? `${c.level}d${cls.hd}` : ''}</p><p><b>Death saves</b> Pass ${boxes(3)} Fail ${boxes(3)}</p><p><b>Inspiration</b> ${boxes(1)}</p></div></div>
        <div class="box"><h3>Attacks</h3><table class="atk"><tr><th>Weapon</th><th>To hit</th><th>Damage</th></tr>${R.attacks(c).map((x) => `<tr><td><b>${x.name}</b><small>${x.note}</small></td><td>${R.sign(x.hit)}</td><td>${x.dmg}</td></tr>`).join('')}<tr><td>&nbsp;</td><td></td><td></td></tr></table></div>
        ${k ? `<div class="box"><h3>Spell slots</h3><p class="slots">${k.pact ? `<span><b>Level ${k.pact.lvl}</b>${boxes(k.pact.n)} per short rest</span>` : k.slots.map((n, i) => `<span><b>${i + 1}</b>${boxes(n)}</span>`).join('')}</p></div>` : ''}
        <div class="box prof"><h3>Proficiencies and languages</h3>${fact('Armor', [...pr.armor].map((x) => cap(x)).join(', ') || 'None')}${fact('Weapons', [...pr.weapons].map(wpn).join(', '))}${fact('Tools', bg && bg.tools !== 'None' ? esc(bg.tools) : '')}${fact('Languages', esc(r.langs) + (bg && bg.langs !== 'None' ? `; background: ${esc(bg.langs)}` : ''))}</div>
        <div class="box fill"><h3>Equipment</h3><p>${[gear, bg?.gold].filter(Boolean).join(', ')}</p></div>
        <div class="box fill"><h3>Notes</h3></div></div>
    </div><p class="legal">Includes material from the SRD 5.1 by Wizards of the Coast LLC, CC BY 4.0; other rules are summarized. Icons from game-icons.net, CC BY 3.0. Unofficial.</p></section>`;

  const castNote = k && cls ? card({ n: k.pact ? 'Pact Magic' : 'Spellcasting', now: `save DC ${k.dc}, ${R.sign(k.atk)} to hit with spells`, body: `<p>Your spellcasting ability is ${R.ABILITY_NAME[k.ability]}. You ${k.prepared ? `prepare ${k.known} spells after a long rest` : `know ${k.known} spells`}${k.cantrips ? ` and ${k.cantrips} cantrips, which you can cast as often as you like` : ''}. Casting a spell of 1st level or higher spends a slot of that level or higher; you regain all slots after a ${k.pact ? 'short or long' : 'long'} rest.${c.level >= 11 && k.pact ? ' Each Mystic Arcanum spell (6th level and up) is cast once per long rest without a slot.' : ''}${k.prepared && sub && book.granted[sub.id] ? ' Your subclass spells are always prepared and don\'t count against that number.' : ''} Your spells are explained on the spell list.</p>` }) : '';
  const two = `<section class="pg feats">${head('Features and traits', cls?.icon ?? 'star-medal')}<div class="flow">
    ${sec(cls ? `${cls.name} features` : '', cls ? features(c, book.classes[cls.id] ?? []) + castNote : '')}
    ${sec(sub?.name ?? '', sub ? features(c, book.subs[sub.id] ?? []) : '')}
    ${sec(`${r.name} traits`, r.traits.split(', ').filter(Boolean).map((t) => card({ n: t, body: prose([book.traits[`${r.name}: ${t}`] ?? book.traits[t] ?? '']) })).join(''))}
    ${sec('Feats', R.feats(c).map((f) => card({ n: R.FEAT[f].name, body: prose([book.feats[f] ?? R.FEAT[f].desc]) })).join(''))}
  </div></section>`;

  const lv = [...new Set(spells.map((x) => x.lvl))];
  const three = !spells.length ? '' : `<section class="pg spells">${head('Spell list', 'spell-book')}
    ${k ? `<div class="vit"><div><b>${k.dc}</b><span>Spell save DC</span></div><div><b>${R.sign(k.atk)}</b><span>Spell attack</span></div><div><b>${R.sign(R.mod(s[k.ability]))}</b><span>${R.ABILITY_NAME[k.ability]}</span></div></div>` : ''}
    <div class="flow">${lv.map((l) => {
      const slots = l && k ? (k.pact ? (l <= k.pact.lvl ? k.pact.n : 1) : k.slots[l - 1] ?? 0) : 0;
      const tail = !l ? 'cast at will' : k?.pact && l <= k.pact.lvl ? `cast with ${nth(k.pact.lvl)}-level pact slots` : k?.pact ? `once per long rest ${boxes(1)}` : slots ? `slots ${boxes(slots)}` : '';
      return `<section class="group"><h3>${l ? `${nth(l)} level` : 'Cantrips'}<small>${tail}</small></h3>${spells.filter((x) => x.lvl === l).map((x) => {
        const t = book.spells[x.id] ?? { t: [x.text ?? ''] };
        return `<article class="spell"><h4><span>${esc(x.name)}</span><em>${x.school}</em></h4><p class="meta"><span><b>Cast</b> ${esc(x.cast.toLowerCase())}</span><span><b>Range</b> ${esc(x.range.toLowerCase())}</span><span><b>Lasts</b> ${esc(x.dur.replace(/^Concentration, /, '').toLowerCase())}</span><span><b>Parts</b> ${x.comp}${t.m ? ` (${esc(t.m[0].toLowerCase() + t.m.slice(1))})` : ''}</span></p>${/^Concentration/.test(x.dur) || t.r || from.has(x.id) ? `<p class="tags">${/^Concentration/.test(x.dur) ? '<i>Concentration</i>' : ''}${t.r ? '<i>Ritual</i>' : ''}${from.has(x.id) ? `<i>${from.get(x.id)}</i>` : ''}</p>` : ''}${prose(t.t)}${t.h ? `<p class="hi"><b>At higher levels.</b> ${esc(t.h)}</p>` : ''}</article>`;
      }).join('')}</section>`;
    }).join('')}</div></section>`;
  return `<div class="doc" style="--k:${sub?.c1 ?? cls?.color ?? '#b8903a'}">${one}${two}${three}</div>`;
}

/** Fill the hidden print section and open the print dialog. */
export async function printSheet(c: R.Character) {
  const book = (await import('../data/rulebook.json')).default as unknown as Book;
  const el = document.querySelector<HTMLElement>('#print')!;
  el.innerHTML = sheetHTML(c, book);
  await Promise.all(['400 12px "Alegreya Sans"', '500 12px "Alegreya Sans"', '700 12px "Alegreya Sans"', '700 12px Cinzel'].map((f) => document.fonts.load(f).catch(() => [])));
  const img = el.querySelector('img')!;
  if (!img.complete) await new Promise((r) => { img.onload = img.onerror = r; });
  // the page title becomes the suggested file name
  const title = document.title;
  document.title = `${c.name || 'Hero'} - character sheet`;
  window.addEventListener('afterprint', () => { document.title = title; }, { once: true });
  window.print();
}
