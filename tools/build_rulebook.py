"""Builds src/data/rulebook.json, the rules text on the printed sheet.
   python3 tools/build_rulebook.py <5e-SRD-Spells.json> <5e-SRD-Features.json>
SRD 5.1 text (CC BY 4.0) where there is some; otherwise the summaries in tools/text."""
import json, re, sys
from pathlib import Path

root = Path(__file__).resolve().parent.parent
text = root / 'tools/text'
slug = lambda s: re.sub(r'[^a-z0-9]+', '-', re.sub(r"['’]", '', s.lower())).strip('-')
lines = lambda f: [l for l in (text / f).read_text().splitlines() if l.strip() and not l.startswith('# ')]
clean = lambda ps: [re.sub(r'\*{2,3}', '', re.sub(r'^#+ ', '', p)).strip() for p in ps if p.strip()]
content = json.loads((root / 'src/data/content.json').read_text())

# spells
srd = {slug(s['name']): s for s in json.load(open(sys.argv[1]))}
srd['bigbys-hand'], srd['mordenkainens-sword'], srd['nystuls-magic-aura'] = srd['arcane-hand'], srd['arcane-sword'], srd['arcanists-magic-aura']
own = {}
for l in lines('spells.txt'):
    n, t, *h = l.split('|')
    own[slug(n)] = {'t': [t], **({'h': h[0]} if h else {})}
WHEN = {'counterspell': 'Reaction, taken when you see a creature within 60 feet casting a spell.', 'shield': 'Reaction, taken when you are hit by an attack or targeted by Magic Missile.', 'feather-fall': 'Reaction, taken when you or a creature within 60 feet of you falls.', 'hellish-rebuke': 'Reaction, taken when a creature within 60 feet that you can see damages you.'}
spells, missing = {}, []
for s in content['spells']:
    x = srd.get(s['id']) or srd.get(slug(re.sub(r"^\w+['’]s ", '', s['name'])))
    if s['id'] in own: spells[s['id']] = own[s['id']]
    elif x:
        e = spells[s['id']] = {'t': ([WHEN[s['id']]] if s['id'] in WHEN else []) + clean(x['desc'])}
        if x.get('higher_level'): e['h'] = ' '.join(x['higher_level'])
        if x.get('material'): e['m'] = x['material'].rstrip('.')
        if x.get('ritual'): e['r'] = 1
    else: missing.append(s['name'])

feats = {slug(l.split('|')[0]): l.split('|')[1] for l in lines('feats.txt')}
missing += [f['name'] for f in content['feats'] if f['id'] not in feats]
traits = dict(l.split('|', 1) for l in lines('traits.txt'))

# class and subclass features: {id: [{l, n, t, o?}]}; o marks one option of a list to choose from
SUB = {'Berserker': 'barbarian-path-of-the-berserker', 'Lore': 'bard-college-of-lore', 'Life': 'cleric-life-domain', 'Land': 'druid-circle-of-the-land', 'Champion': 'fighter-champion', 'Open Hand': 'monk-way-of-the-open-hand', 'Devotion': 'paladin-oath-of-devotion', 'Hunter': 'ranger-hunter', 'Thief': 'rogue-thief', 'Draconic': 'sorcerer-draconic-bloodline', 'Fiend': 'warlock-the-fiend', 'Evocation': 'wizard-evocation'}
SKIP = re.compile(r' feature$|^Ability Score|^Spellcasting|^Pact Magic$|^(Domain|Oath) Spells$|^(Primal Path|Bard College|Divine Domain|Druid Circle|Martial Archetype|Monastic Tradition|Sacred Oath|Ranger Archetype|Roguish Archetype|Sorcerous Origin|Otherworldly Patron|Arcane Tradition)$|^Circle of the Land: |^Dragon Ancestor: |^Circle Spells$')
classes, subs, seen = {}, {}, set()
for f in sorted(json.load(open(sys.argv[2])), key=lambda f: f['level']):
    name = re.sub(r' \([^)]*\)$', '', f['name'])
    sub = 'Life' if name == 'Supreme Healing' else (f.get('subclass') or {}).get('name')
    key = SUB[sub] if sub else f['class']['index']
    if SKIP.search(f['name']) or (key, name) in seen: continue
    seen.add((key, name))
    opt = re.match(r"(Fighting Style|Metamagic|Eldritch Invocation|Hunter's Prey|Defensive Tactics|Multiattack|Superior Hunter's Defense): ", name)
    e = {'l': f['level'], 'n': name, 't': clean(f['desc'])}
    if name.startswith('Pact of the'): e['o'] = 'Pact Boon'
    if opt: e['o'] = opt[1].replace('Invocation', 'Invocations'); e['n'] = name[len(opt[0]):]
    if e.get('o') == 'Eldritch Invocations':
        pre = [p for p in f.get('prerequisites', [])]
        need = [x for x in ('Pact of the Blade', 'Pact of the Chain', 'Pact of the Tome') if slug(x) in json.dumps(pre)]
        if need: e['n'] += f' ({need[0]})'
    (subs if sub else classes).setdefault(key, []).append(e)

granted = {}
cur, box = None, None
for f in ('classes.txt', 'subclasses1.txt', 'subclasses2.txt'):
    for l in lines(f):
        if l[0] == '#': cur = l[1:]; box = classes if f == 'classes.txt' else subs; box.setdefault(cur, [])
        elif l[0] == '+':
            for part in l[1:].split('; '):
                lv, names = part.split(' ', 1)
                for n in names.split(', '):
                    i = slug(n)
                    if i not in spells: missing.append(f'{cur}: {n}')
                    granted.setdefault(cur, []).append([int(lv), i])
        else:
            lv, n, t = l.split('|')
            if n != 'Spellcasting': box[cur].append({'l': int(lv), 'n': n, 't': [t]})

out = dict(spells=spells, feats=feats, traits=traits, classes=classes, subs=subs, granted=granted)
(root / 'src/data/rulebook.json').write_text(json.dumps(out, ensure_ascii=False, separators=(',', ':')))
print({k: len(v) for k, v in out.items()}, 'missing:', missing)
