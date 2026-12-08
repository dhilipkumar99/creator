"""Write src/data/looks.json: every playable figure, its source art and its skeleton.

Skeleton points were found with MediaPipe's pose landmarker on the DivineDungeoner
cutouts (pose.json); figures it could not read (dragonborn, goblins, constructs...) were
placed by hand. Hand-placed points are in contact-sheet pixels: a 420 px tall image
centred on x=165. Output is fractions of the image; A = image-left limb, B = image-right.

    python3 tools/looks.py <pose.json> <monster-art/index.json>
"""
import json, sys

pose = json.load(open(sys.argv[1]))
art = {i['slug']: i for i in json.load(open(sys.argv[2]))['images']}

# look id -> (source slug, label, flags). robe: no leg armour. fly: hovers. The rest is art-side.
LOOKS = {
 'human-1': ('spy', 'Wayfarer', ''), 'human-2': ('shiora-kest', 'Lightbearer', 'robe'), 'human-3': ('commoner', 'Villager', ''), 'human-4': ('martial-arts-adept', 'Disciple', ''),
 'elf-high-1': ('liluqerivl-pledgemage', 'Courtier', 'robe'), 'elf-high-2': ('mavven-coil', 'Highborn', ''),
 'elf-wood-1': ('chirrava', 'Strider', ''), 'elf-wood-2': ('druid', 'Grovekeeper', 'robe'),
 'elf-dark-1': ('drow-elite-warrior', 'House blade', ''), 'elf-dark-2': ('drow', 'Spellsworn', ''),
 'elf-eladrin': ('dryad', 'Verdant', 'robe'), 'elf-sea': ('nessa-brine', 'Tidewarden', ''), 'elf-shadar': ('darkling-elder', 'Ravenborn', ''),
 'dwarf-hill': ('schmelzman', 'Tinkersmith', ''), 'dwarf-mtn-1': ('dalken-mer', 'Clanguard', ''), 'dwarf-mtn-2': ('dovel-patch', 'Prospector', ''), 'dwarf-duergar': ('duergar', 'Deepdelver', ''),
 'halfling-1': ('dross-brothers', 'Burglar', ''),
 'gnome-1': ('kocanigg', 'Lamplighter', ''), 'gnome-2': ('jamna-gleamsilver', 'Duelist', ''),
 'halfelf-1': ('half-elf-priest', 'Devoted', 'robe'), 'halfelf-2': ('shessa-thorn', 'Rover', ''),
 'halforc': ('korrin-saltvein', 'Enforcer', ''), 'orc-1': ('orc', 'Raider', ''), 'orc-2': ('orc-war-chief', 'War chief', ''),
 'tiefling-1': ('zevra-lume-cambion', 'Hellborn', ''), 'tiefling-2': ('cambion', 'Emberguard', ''), 'tiefling-3': ('incubus', 'Silvertongue', ''),
 'dragonborn-blue': ('langdedrosa-cyanwrath', 'Blue', ''), 'dragonborn-red': ('half-red-dragon-gladiator', 'Red', ''), 'dragonborn-green': ('half-green-dragon-assassin', 'Green', ''), 'dragonborn-gold': ('tharvessa-aur', 'Gold', 'robe'), 'dragonborn-copper': ('dragonclaw', 'Copper', ''),
 'aasimar-protector': ('abessa-vorn-curse-of-strahd', 'Protector', 'robe'), 'aasimar-scourge': ('selenelion-twin-jemri-slate-or-kelvo-senn', 'Scourge', 'robe'), 'aasimar-fallen': ('erinyes', 'Fallen', ''),
 'aarakocra': ('aarakocra', 'Skyguard', ''), 'kenku': ('kenku', 'Shade', ''), 'tabaxi-1': ('pasewl', 'Lynx', 'robe'), 'tabaxi-2': ('kelvik-dross', 'Tiger', 'robe'),
 'goblin': ('goblin', 'Skulker', ''), 'hobgoblin-1': ('hobgoblin', 'Legionary', ''), 'hobgoblin-2': ('hobgoblin-captain', 'Captain', ''), 'bugbear': ('bugbear', 'Brute', ''), 'kobold': ('kobold', 'Trapmaker', ''),
 'lizardfolk-1': ('lizardfolk', 'Hunter', ''), 'lizardfolk-2': ('lizard-king', 'Chieftain', ''), 'yuanti': ('yuan-ti-pureblood', 'Pureblood', 'robe'),
 'goliath-1': ('stone-giant', 'Stoneblood', ''), 'goliath-2': ('orog', 'Peakbreaker', ''), 'firbolg': ('zorin', 'Wanderer', 'robe'),
 'genasi-air-1': ('hurricane', 'Gale', ''), 'genasi-air-2': ('skyweaver', 'Zephyr', 'robe fly'), 'genasi-earth': ('dao', 'Earth', ''), 'genasi-fire': ('flamewrath', 'Fire', ''), 'genasi-water': ('shoalar-quanderil', 'Water', ''),
 'triton': ('crushing-wave-priest', 'Tidecaller', 'robe'), 'grung': ('bullywug', 'Bogstalker', ''), 'satyr': ('satyr', 'Reveler', ''), 'centaur': ('centaur', 'Outrider', 'robe'), 'minotaur': ('minotaur', 'Labyrinthine', ''),
 'harengon': ('harengon-brigand', 'Brigand', ''), 'fairy-1': ('pixie', 'Petal', 'fly'), 'fairy-2': ('sprite', 'Thistle', 'fly'),
 'warforged-1': ('shield-guardian', 'Juggernaut', ''), 'warforged-2': ('nimblewright', 'Skirmisher', ''), 'warforged-3': ('duodrone', 'Envoy', ''),
 'changeling': ('doppelganger', 'Unmasked', ''), 'shifter': ('jackalwere', 'Wildhunt', ''), 'kalashtar': ('oracle-of-vaul', 'Dreambound', 'robe'), 'thrikreen': ('mezzoloth', 'Mantis', ''), 'autognome': ('vaul-campus-guide', 'Clockwork', ''),
 'simic': ('kavrel-sorn', 'Adapted', ''), 'dhampir': ('argrave-demenus', 'Nightborn', ''), 'reborn': ('rolog-the-stitched-apprentice', 'Stitched', ''), 'hexblood': ('barovian-witch', 'Hagtouched', 'robe'), 'locathah': ('kuo-toa-monitor', 'Reefborn', ''),
}
# head | shoulder elbow hand (left) | same (right) | hip knee foot (left) | same (right)
HAND = {
 'langdedrosa-cyanwrath': '178,45 140,90 100,150 50,145 205,95 250,160 248,220 150,215 140,300 125,375 190,215 225,290 240,370',
 'half-red-dragon-gladiator': '185,55 105,95 95,145 62,157 195,95 215,140 240,190 125,205 95,290 85,360 180,205 215,275 225,365',
 'half-green-dragon-assassin': '190,50 120,90 105,130 72,150 205,95 235,165 262,200 130,210 125,270 95,380 195,210 245,260 235,340',
 'tharvessa-aur': '160,45 110,95 95,145 77,125 205,95 235,150 222,205 130,210 135,300 130,380 190,210 210,300 215,390',
 'dragonclaw': '205,60 130,85 90,120 50,175 215,110 235,160 265,195 130,205 110,285 80,375 190,205 240,290 255,375',
 'aarakocra': '180,32 140,75 110,140 110,205 218,75 240,140 250,215 145,190 140,275 135,370 205,190 220,270 225,370',
 'kenku': '210,45 135,85 95,130 85,180 230,95 255,160 278,220 150,200 95,260 95,375 205,200 245,270 245,360',
 'pasewl': '165,60 140,95 110,150 92,200 200,95 225,140 262,140 150,180 145,290 165,395 195,180 190,290 180,395',
 'kelvik-dross': '168,45 130,95 95,125 85,90 215,95 245,150 275,190 140,180 135,280 130,390 205,180 205,290 192,390',
 'goblin': '205,75 145,110 95,150 62,195 235,120 275,150 300,180 130,215 90,260 60,360 210,210 285,260 260,340',
 'bugbear': '198,40 100,90 60,145 65,205 235,90 275,150 278,225 130,180 95,280 75,370 205,180 235,270 250,370',
 'kobold': '250,60 185,90 125,133 180,165 255,110 278,165 315,215 165,210 150,280 95,380 210,215 275,270 270,370',
 'lizardfolk': '200,50 125,105 95,150 72,170 225,110 260,145 290,165 140,215 110,260 85,370 200,215 240,280 275,370',
 'lizard-king': '180,50 140,110 105,150 85,165 215,105 250,165 255,215 145,215 145,290 130,370 200,215 225,270 260,360',
 'stone-giant': '190,30 140,75 130,140 115,205 240,85 280,140 285,205 155,200 155,270 155,360 225,200 250,270 260,370',
 'orog': '185,25 110,80 85,130 72,165 225,85 255,150 270,215 125,200 110,280 100,380 215,200 240,285 245,375',
 'zorin': '175,50 130,95 150,150 185,130 200,95 225,140 225,130 145,200 140,300 135,380 190,200 210,300 210,380',
 'dao': '180,40 125,95 115,150 95,185 235,85 280,110 270,55 145,190 145,280 140,360 205,185 225,260 260,370',
 'flamewrath': '172,45 125,80 110,135 95,175 210,80 250,120 268,65 145,180 140,270 138,380 195,180 205,270 225,370',
 'shoalar-quanderil': '165,40 90,90 60,125 65,135 240,90 280,130 230,150 125,200 125,290 110,380 205,200 215,290 235,370',
 'bullywug': '190,65 115,105 85,150 72,185 240,120 280,190 295,240 110,245 100,290 70,380 225,245 245,310 240,360',
 'minotaur': '135,50 75,85 45,150 40,225 215,95 235,140 195,160 110,205 70,265 50,370 185,205 240,290 285,380',
 'harengon-brigand': '180,95 140,130 95,150 50,135 215,140 230,190 265,245 135,215 85,270 70,375 210,220 235,300 255,395',
 'shield-guardian': '165,30 95,70 60,140 60,220 235,70 275,140 270,220 130,215 110,300 100,380 200,215 215,290 230,375',
 'duodrone': '145,35 95,85 70,140 65,215 190,85 225,140 235,180 125,195 95,290 75,390 165,195 190,290 200,380',
 'jackalwere': '190,65 120,110 90,150 55,180 220,120 255,180 275,235 130,210 100,290 60,380 205,210 240,280 225,360',
 'mezzoloth': '190,95 135,115 100,140 75,180 230,115 270,140 275,185 155,220 140,280 140,380 205,220 235,290 225,365',
 'kavrel-sorn': '210,75 130,95 85,140 50,195 225,115 260,165 290,180 130,235 100,270 70,370 200,230 255,285 240,365',
 'kuo-toa-monitor': '165,50 90,100 55,150 90,165 215,110 270,150 245,85 125,210 75,265 55,370 195,210 230,290 255,380',
}
NAMES = 'head sA eA wA sB eB wB hA kA fA hB kB fB'.split()
PATCH = {  # single joints to fix on otherwise good detections
 'drow-elite-warrior': dict(sA='142,85', eA='108,150', wA='85,205', sB='200,75', eB='235,140', wB='248,195'),
 'drow': dict(eA='105,130', wA='75,205'), 'orc': dict(sA='125,80', eA='100,140', wA='62,200'),
 'orc-war-chief': dict(eA='115,140', wA='75,150', eB='270,130', wB='285,200'), 'erinyes': dict(eA='120,150', wA='95,190'),
 'hobgoblin-captain': dict(eB='250,140', wB='255,205'), 'satyr': dict(wB='160,95'), 'oracle-of-vaul': dict(wA='170,130', wB='185,125'),
}
# the halfling is the left of two brothers; build_assets.mjs keeps the left CROP of the width
CROP = {'dross-brothers': 833 / 1291}
out = {}
for lid, (slug, label, flags) in LOOKS.items():
    e, a = pose[slug], art[slug]
    w, h = e['w'], e['h']
    tw = int(w * 420 / h); ox = (330 - tw) // 2
    P = lambda s: [round((float(s.split(',')[0]) - ox) / tw, 3), round(float(s.split(',')[1]) / 420, 3)]
    if slug in HAND:
        b = dict(zip(NAMES, map(P, HAND[slug].split())))
    else:
        b = {n: e[{'hA': 'hipA', 'hB': 'hipB'}.get(n, n)] for n in NAMES}
        if b['sA'][0] > b['sB'][0]:  # seen from behind or crossed: A is always image-left
            for n in 'sewhkf': b[n + 'A'], b[n + 'B'] = b[n + 'B'], b[n + 'A']
        for n, s in PATCH.get(slug, {}).items(): b[n] = P(s)
    c = CROP.get(slug, 1)
    for v in b.values(): v[0] = round(v[0] / c, 3)
    out[lid] = dict(src=slug, label=label, robe='robe' in flags, fly='fly' in flags, w=round(a['full']['w'] * c), h=a['full']['h'], bones=[v for n in NAMES for v in b[n]])
json.dump(out, open('src/data/looks.json', 'w'), separators=(',', ':'))
print(len(out), 'looks')
