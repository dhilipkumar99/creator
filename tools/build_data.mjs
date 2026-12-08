// Builds src/data/content.json and src/data/icons.json from Arcane_Forge's CSVs and the 5.1 SRD spell list.
//   node tools/build_data.mjs <Arcane_Forge> <5e-SRD-Spells.json>
import fs from 'node:fs';
const [forge, srdFile] = process.argv.slice(2);
const csv = (f) => {
  const s = fs.readFileSync(`${forge}/${f}`, 'utf8'), rows = [[]]; let q = false, c = '';
  for (let i = 0; i < s.length; i++) {
    const ch = s[i];
    if (q) { if (ch === '"') { if (s[i + 1] === '"') { c += '"'; i++; } else q = false; } else c += ch; }
    else if (ch === '"') q = true;
    else if (ch === ',') { rows.at(-1).push(c); c = ''; }
    else if (ch === '\n') { rows.at(-1).push(c.replace(/\r$/, '')); rows.push([]); c = ''; }
    else c += ch;
  }
  rows.at(-1).push(c);
  return rows.slice(1).filter((r) => r.length > 1).map((r) => Object.fromEntries(rows[0].map((h, i) => [h, (r[i] ?? '').trim()])));
};
const slug = (s) => s.toLowerCase().replace(/['’]/g, '').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');

// ── armor & weapons
const armorIcons = { 'padded-armor': 'sleeveless-jacket', 'leather-armor': 'leather-armor', 'studded-leather': 'leather-vest', 'hide-armor': 'animal-hide', 'chain-shirt': 'mail-shirt', 'scale-mail': 'scale-mail', breastplate: 'breastplate', 'half-plate': 'chest-armor', 'ring-mail': 'mail-shirt', 'chain-mail': 'chain-mail', splint: 'lamellar', plate: 'abdominal-armor' };
const armors = csv('dnd_armors.csv').filter((a) => a.Armor !== 'Shield').map((a) => {
  const id = slug(a.Armor).replace('leather-armor', 'leather').replace('-armor', '');
  return { id, name: a.Armor, kind: a['Armor Type'].split(' ')[0].toLowerCase(), ac: parseInt(a['Armor Class (AC)']), str: +(a.Strength.match(/\d+/)?.[0] ?? 0), noisy: a.Stealth === 'Disadvantage', cost: a.Cost, weight: a.Weight, icon: armorIcons[slug(a.Armor)] };
});
const W = { club: 'club wood-club', dagger: 'dagger plain-dagger', greatclub: 'club spiked-bat', handaxe: 'axe hatchet', javelin: 'spear thrown-spear', 'light-hammer': 'hammer flat-hammer', mace: 'mace flanged-mace', quarterstaff: 'staff wizard-staff', sickle: 'sickle sickle', spear: 'spear stone-spear', 'light-crossbow': 'crossbow crossbow', dart: 'dart dart', shortbow: 'bow bow-string', sling: 'sling sling', battleaxe: 'axe battle-axe', flail: 'flail flail', glaive: 'glaive glaive', greataxe: 'greataxe battered-axe', greatsword: 'sword broadsword', halberd: 'halberd halberd', lance: 'spear spear-feather', longsword: 'sword pointy-sword', maul: 'hammer warhammer', morningstar: 'mace spiked-mace', pike: 'spear trident-shield', rapier: 'rapier stiletto', scimitar: 'scimitar curvy-knife', shortsword: 'sword gladius', trident: 'trident trident', 'war-pick': 'pick war-pick', warhammer: 'hammer thor-hammer', whip: 'whip whip', blowgun: 'blowgun flute', 'hand-crossbow': 'crossbow crossbow', 'heavy-crossbow': 'crossbow crossbow', longbow: 'bow high-shot', net: 'net fishing-net' };
const LEN = { club: .5, dagger: .34, greatclub: .85, handaxe: .46, javelin: 1.1, 'light-hammer': .42, mace: .6, quarterstaff: 1.35, sickle: .42, spear: 1.35, 'light-crossbow': .62, dart: .22, shortbow: .95, sling: .5, battleaxe: .72, flail: .65, glaive: 1.5, greataxe: 1.05, greatsword: 1.2, halberd: 1.5, lance: 1.8, longsword: .92, maul: 1.0, morningstar: .65, pike: 1.8, rapier: .88, scimitar: .78, shortsword: .6, trident: 1.35, 'war-pick': .65, warhammer: .72, whip: .7, blowgun: .8, 'hand-crossbow': .4, 'heavy-crossbow': .8, longbow: 1.25, net: .6 };
const weapons = csv('dnd_weapons.csv').map((w) => {
  const id = slug(w.Weapon), p = w.Properties.toLowerCase(), [mesh, icon] = W[id].split(' ');
  const props = ['finesse', 'light', 'heavy', 'reach', 'loading', 'two-handed', 'thrown', 'versatile', 'ammunition', 'special'].filter((k) => p.includes(k));
  const [dice, type] = w.Damage.split(' ');
  return { id, name: w.Weapon, dice, type: type ?? '', props, versatile: p.match(/versatile \(([^)]+)\)/)?.[1], range: p.match(/range ([\d/]+)/)?.[1], martial: /^Martial/.test(w['Weapon Type']), ranged: /Ranged/.test(w['Weapon Type']), cost: w.Cost, mesh, icon, len: LEN[id] };
});

// ── feats
const FI = `actor:drama-masks alert:surrounded-eye artificer-initiate:gear-hammer athlete:muscle-up bountiful-luck:clover charger:charging-bull chef:cooking-pot crossbow-expert:crossbow crusher:hammer-drop defensive-duelist:sword-brandish dragon-fear:dragon-breath dragon-hide:dragon-shield drow-high-magic:spider-mask dual-wielder:crossed-swords dungeon-delver:dungeon-gate durable:heart-armor dwarf-fortitude:dwarf-face eldritch-adept:eye-of-horus elemental-adept:fire-ring elven-accuracy:elf-ear ember-of-the-fire-giant:flame-claws fade-away:invisible fey-teleportation:teleport fey-touched:fairy-wand fighting-initiate:swordman flames-of-phlegethos:burning-embers fury-of-the-frost-giant:ice-spear gift-of-the-chromatic-dragon:spiked-dragon-head gift-of-the-gem-dragon:crystal-growth gift-of-the-metallic-dragon:dragon-orb grappler:grab great-weapon-master:relic-blade guile-of-the-cloud-giant:cloud-ring gunner:musket healer:medical-pack heavily-armored:metal-plate heavy-armor-master:armor-upgrade infernal-constitution:horned-skull inspiring-leader:knight-banner keen-mind:brain keenness-of-the-stone-giant:stone-sphere lightly-armored:leather-vest linguist:scroll-unfurled lucky:clover mage-slayer:broken-wall magic-initiate:magic-palm martial-adept:sword-array medium-armor-master:breastplate metamagic-adept:magic-swirl mobile:run moderately-armored:shield mounted-combatant:cavalry observant:spyglass orcish-fury:orc-head piercer:arrowhead poisoner:poison-bottle polearm-master:halberd prodigy:graduate-cap resilient:shield-reflect ritual-caster:pentacle rune-shaper:rune-stone savage-attacker:saber-slash second-chance:return-arrow sentinel:guards shadow-touched:shadow-grasp sharpshooter:archery-target shield-master:shield-bash skill-expert:skills skilled:juggler skulker:hidden slasher:quick-slash soul-of-the-storm-giant:lightning-helix spell-sniper:laser-precision squat-nimbleness:sprint strike-of-the-giants:giant tavern-brawler:beer-stein telekinetic:telepathy telepathic:brain-dump tough:heart-plus vigor-of-the-hill-giant:hill-fort war-caster:spell-book weapon-master:sword-altar wood-elf-magic:pine-tree`;
const icons = Object.fromEntries(FI.split(' ').map((x) => x.split(':')));
const AB = { 'Str.': 'str', 'Dex.': 'dex', 'Con.': 'con', 'Int.': 'int', 'Wis.': 'wis', 'Cha.': 'cha' };
const feats = csv('feats.csv').map((f) => {
  const id = slug(f.Feat), m = f.Description.match(/^\+1 in ((?:(?:Str|Dex|Con|Int|Wis|Cha)\.,? ?(?:or )?)+)/);
  const half = /^\+1 in one ability/.test(f.Description) ? Object.values(AB) : m ? [...m[1].matchAll(/(Str|Dex|Con|Int|Wis|Cha)/g)].map((x) => x[1].toLowerCase()) : undefined;
  const fix = { 'profociency': 'proficiency', 'artificier': 'artificer', 'without malus': 'without penalty', 'disavantage': 'disadvantage', 'againts': 'against', 'lighlly': 'lightly', 'ennemy': 'enemy', 'an heavy': 'a heavy', 'lightning damage ; ': 'lightning damage; ', 'speed increase by': 'speed increases by', 'reduce creature': "reduces a creature", 'can try to restrained': 'can try to restrain' };
  let desc = f.Description.replace(/ ;/g, ';'); for (const [a, b] of Object.entries(fix)) desc = desc.replaceAll(a, b);
  return { id, name: f.Feat === 'Fade away' ? 'Fade Away' : f.Feat, pre: f.Prerequisite === '-' ? '' : f.Prerequisite, desc, half, icon: icons[id] ?? 'star-medal' };
});

// ── backgrounds: each sets the stage (DivineDungeoner backdrop + dnd3d battle map as the floor)
const SCENES = [[/sailor|marine|fisher|shipwright|smuggler|harbor/i, 'ship-at-sea', 'galleon'], [/acolyte|initiate|inquisitor|cloister|vizier/i, 'monastery-hall', 'church'], [/criminal|urchin|faceless|secret|dimir|volstrucker|bounty|grinner|investigator|gambler|prisoner/i, 'city-alley-night', 'thievesden'], [/noble|courtier|aristocrat|house agent|scion|celebrity/i, 'city-gates-open', 'palace'], [/soldier|legion|mercenary|city watch|knight|athlete|sheriff/i, 'city-walls-atop', 'arena'], [/sage|student|scientist|engineer|mage|intern|functionary|scholar|philosopher/i, 'monastery-hall', 'library'], [/folk hero|farm|caravan|merchant|plaintiff|charlatan|hillsfar/i, 'plains-path', 'farmland-road'], [/entertain|witchlight|rakdos/i, 'stone-road-grass', 'theater'], [/hermit|feylost|selesnya|wither/i, 'forest-sunny', 'misty-fey-glade'], [/outlander|uthgardt|gruul|nomad|anthro|far travel|phlan|cormanthor/i, 'forest-path-night', 'large-forest-path'], [/haunted|shade|golgari|orzhov/i, 'crypt-room-coffins', 'graveyard-hill'], [/guild|clan|artisan/i, 'city-gates-open', 'smithy'], [/miner|giant|rune/i, 'mountain-slopes-rocky', 'dwarven-quarry'], [/dragon casual|gate/i, 'hellscape-walkway', 'volcanic-field'], [/archaeo|inherit/i, 'underground-carved-walls', 'ruins'], [/bandit|double agent|insurgent|faction/i, 'forest-path-night', 'bandit-camp']];
const backgrounds = csv('dnd_backgrounds.csv').map((b) => {
  const [, bg, floor] = SCENES.find(([re]) => re.test(b.Background)) ?? [0, 'stone-road-grass', 'forest-crossroads'];
  const sk = b.Skills.replace(/ \((Str|Dex|Con|Int|Wis|Cha)\)/g, '').replace('Animal handling', 'Animal Handling');
  let fixed = [], choose = null;
  const m = sk.match(/choose (\d): (.+)$/i);
  const head = m ? sk.slice(0, m.index).replace(/,? and $|, ?$/, '') : sk;
  if (head.trim()) fixed = head.split(', ').map((x) => x.trim()).filter(Boolean);
  if (m) choose = { n: +m[1], from: /special/.test(m[2]) ? 'any' : m[2].split(', ') };
  return { id: slug(b.Background), name: b.Background, skills: fixed, choose, langs: b.Languages, tools: b.Tools, gold: b.Gold, src: b.Source, bg, floor };
});

// ── spells: facts for all, text only where the SRD (CC-BY 4.0) has it
const srd = new Map(JSON.parse(fs.readFileSync(srdFile, 'utf8')).map((s) => [slug(s.name), s]));
const ELEM = ['fire', 'cold', 'lightning', 'thunder', 'acid', 'poison', 'necrotic', 'radiant', 'force', 'psychic'];
const seen = new Set();
const spells = csv('dnd_spells.csv').filter((s) => s.name && !seen.has(s.name) && seen.add(s.name)).map((s) => {
  const x = srd.get(slug(s.name)) ?? srd.get(slug(s.name.replace(/^\w+(['’]s) /, '')));
  const el = ELEM.find((e) => new RegExp(`${e} damage`, 'i').test(s.description)) ?? (/regains? .{0,30}hit points/i.test(s.description) ? 'heal' : undefined);
  const t = x?.desc?.join(' ');
  return { id: slug(s.name), name: s.name, lvl: +s.level, school: s.school.split(' ')[0].toLowerCase(), cls: s.classes.split(',').map((c) => slug(c)).filter(Boolean), cast: s.cast_time, range: s.range, dur: s.duration, comp: [+s.verbal && 'V', +s.somatic && 'S', +s.material && 'M'].filter(Boolean).join(' '), el, text: t && (t.length > 260 ? t.slice(0, 257).replace(/\s\S*$/, '') + '…' : t) };
}).sort((a, b) => a.lvl - b.lvl || a.name.localeCompare(b.name));

fs.writeFileSync('src/data/content.json', JSON.stringify({ armors, weapons, feats, backgrounds, spells }));

// ── icons (game-icons.net, CC BY 3.0)
const { CLASSES, SUBCLASSES } = await import('../src/data/classes.ts');
const g = JSON.parse(fs.readFileSync('node_modules/@iconify-json/game-icons/icons.json', 'utf8'));
const UI = 'dna1 visored-helm upgrade biceps scroll-unfurled breastplate broadsword star-medal spell-book crown round-shield shield dice-twenty-faces-twenty heart-plus run shield-echoes sound-on sound-off save-arrow photo-camera body-height anatomy spell-book magic-swirl musical-notes oak-leaf feather death-skull maple-leaf gear-hammer rune-stone coins butterfly snowflake-1 sparkles flower-twirl eye-shield raise-zombie fairy-wand fire-ring invisible molecule portal crystal-ball hearts checked-shield clover perspective-dice-six backward-time hazard-sign padlock sword-brandish'.split(' ');
const need = new Set([...UI, ...CLASSES.map((c) => c.icon), ...SUBCLASSES.map((s) => s.icon), ...feats.map((f) => f.icon), ...armors.map((a) => a.icon), ...weapons.map((w) => w.icon)]);
const out = {}, miss = [];
for (const n of need) { const b = g.icons[n]?.body ?? g.icons[g.aliases?.[n]?.parent]?.body; b ? (out[n] = b.match(/ d="([^"]+)"/)[1]) : miss.push(n); }
fs.writeFileSync('src/data/icons.json', JSON.stringify(out));
console.log({ armors: armors.length, weapons: weapons.length, feats: feats.length, half: feats.filter((f) => f.half).length, backgrounds: backgrounds.length, spells: spells.length, srd: spells.filter((s) => s.text).length, icons: Object.keys(out).length, miss });
