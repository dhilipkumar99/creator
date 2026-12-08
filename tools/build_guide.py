"""Turn the RPGBOT ratings spreadsheet into src/data/guide.json and codex.json.
   python3 tools/build_guide.py path/to/rpgbot_5e_class_recommendations.xlsx
   Only names and ratings are kept. The article text in the Notes column is RPGBOT's and is not published."""
import json, re, sys
from collections import Counter
import openpyxl

rows = list(openpyxl.load_workbook(sys.argv[1], read_only=True)['Recommendations'].iter_rows(min_row=2, values_only=True))
content = json.load(open('src/data/content.json'))
slug = lambda s: re.sub(r'[^a-z0-9]+', '-', s.lower().replace('’', '').replace("'", '')).strip('-')
clean = lambda s: re.sub(r'\s+', ' ', (s or '').replace('’', "'")).strip()
R = {'bad': 1, 'ok': 2, 'good': 3, 'great': 4}
def rate(t):
    p = [R[x.strip().lower()] for x in (t or '').split('/') if x.strip().lower() in R]
    return None if not p else p[0] if len(p) == 1 else p   # "Bad / Great" depends on the build: keep both

src = open('src/data/races.ts').read()
races = [l.split('|')[:2] for l in re.search(r'const RAW = `\n(.*?)\n`', src, re.S)[1].split('\n')]
# app race -> (subcategory, option) in the sheet, where the plain name does not match
SPECIAL = {'Human': ('Human', 'Standard'), 'Variant Human': ('Human', 'Variant'), 'Half-Elf': ('Half-Elf', 'Standard Half-Elf'), 'Deep Gnome': ('Gnome', 'Deep (Svirfneblin)'),
           'Tiefling': ('Tiefling', 'Asmodeus'), 'Feral Tiefling': ('Tiefling', 'Variant: Feral'), 'Winged Tiefling': ('Tiefling', 'Variant: Winged'), 'Yuan-ti Pureblood': (None, 'Yuan-Ti')}
VARIANT = ['Default Rules', 'Classic (Default Rules)', None, 'Customized Origin', 'Classic (Customized Origin)', 'Updated']  # the app uses each race's own 2014 bonuses
def race_rating(mine, fam, name):
    if fam == 'Dragonborn': want = [('Dragonborn', 'Classic')]
    elif name in SPECIAL: want = [SPECIAL[name]]
    else:
        bare = name.replace(' ' + fam, '')
        want = [(fam, name), (fam, bare), (None, name)]
    for w in want:
        hit = [r for r in mine if (r[3] or '').lower() == (w[0] or '').lower() and r[5].lower() == w[1].lower() and rate(r[7])]
        for v in VARIANT:
            for r in hit:
                if r[4] == v: return rate(r[7])
    return None

feats = {f['id'] for f in content['feats']}; spells = {s['id'] for s in content['spells']}
alias = {'mounted-combat': 'mounted-combatant', 'clairvoyance-clairaudience': 'clairvoyance', 'green-flame': 'green-flame-blade', 'snillocs-snowball-swarm': 'snillocs-snowball-storm', 'maximilians-earthen-grasp': 'maximillians-earthen-grasp', 'create-homonculus': 'create-homunculus'}
fix = lambda s: alias.get(s, s)
def spell_ids(opt):
    for p in opt.split(' / '):
        s = fix(slug(p))
        for k in (s, s + '-ua'):
            if k in spells: yield k

guide, codex, miss = {}, {}, Counter()
CODEX = ['Class Features', 'Subclasses', 'Feats', 'Races', 'Spells', 'Eldritch Invocations', 'Pact Boons', 'Metamagic', 'Artificer Infusions', 'Wild Shape Forms', 'Magical Secrets', 'Spells (Eldritch Knight)', 'Spells (Arcane Trickster)', 'Magic Items', 'Multiclassing']
for cls in sorted({r[0] for r in rows}):
    k = cls.lower(); mine = [r for r in rows if r[0] == cls]; sec = lambda s: [r for r in mine if r[2] == s]
    g = {'races': {}, 'subs': {}, 'feats': {}, 'spells': {}, 'abilities': {}, 'url': next(r[12] for r in mine if r[1] == 'main'), 'urls': {}}
    for r in mine: g['urls'].setdefault(r[2], r[12].split('#')[0])
    for fam, name in races:
        v = race_rating(sec('Races'), fam, name)
        if v: g['races'][slug(name)] = v
        else: miss[f'race {name}'] += 1
    for r in sec('Subclasses'):
        if r[3] is None and rate(r[7]): g['subs'][f"{k}-{slug(r[5].replace('Purple Dragon Knight / ', ''))}"] = rate(r[7])
    for r in sec('Feats'):
        if fix(slug(r[5])) in feats and rate(r[7]): g['feats'][fix(slug(r[5]))] = rate(r[7])
    for r in mine:
        if r[2].startswith('Spells') and rate(r[7]):
            hit = list(spell_ids(r[5]))
            for s in hit: g['spells'][s] = rate(r[7])
            if not hit: miss[f'spell {r[5]}'] += 1
    for r in sec('Ability Scores'): g['abilities'][r[5].lower()] = rate(r[7])
    guide[k] = g
    out = {}
    for s in CODEX:
        seen = {}
        for r in sec(s):
            v = rate(r[7]); name = clean(r[5]); group = clean(r[3])
            if not v or name.lower() in ('red', 'orange', 'green', 'blue'): continue   # scraper leftovers
            if s == 'Races':
                if r[4] and 'Customized' in r[4]: continue
                if group and not group.startswith('Dragonmarked') and group.lower() not in name.lower(): name = f'{name} {group}' if not name.startswith('Variant') else f'{group} ({name[9:]})'
                if r[4] == 'Updated': name += ' (2022)'
                group = ''
            # group headings differ a lot between pages: tidy the common ones
            group = re.sub(r' for Bards|Bard (?=Cantrips)| Bard(?= Spells)|(?<=-Level) Spells|:$', '', group).replace(' Magic Items', '').replace('-Level Replicatable Items', ' level replica').replace('-Level Artificer Infusions', ' level')
            seen.setdefault((group, name), max(v) if isinstance(v, list) else v)
        if seen: out[s] = [[n, v, gr] for (gr, n), v in seen.items()]
    codex[k] = out
json.dump(guide, open('src/data/guide.json', 'w'), separators=(',', ':'))
json.dump(codex, open('src/data/codex.json', 'w'), separators=(',', ':'), ensure_ascii=False)
print({k: {x: len(v[x]) for x in ('races', 'subs', 'feats', 'spells', 'abilities')} for k, v in guide.items()}); print('unmatched', dict(miss))
