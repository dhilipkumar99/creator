import type { Ability } from '../rules';

export interface ClassDef {
  id: string; name: string; icon: string; color: string; color2: string; field: string;
  hd: number; saves: [Ability, Ability]; primary: Ability[]; subLevel: number; subLabel: string;
  skills: number; skillList: string[] | 'any';
  armor: string; weapons: string;
  cast?: { ability: Ability; kind: 'full' | 'half' | 'pact' | 'artificer' };
  blurb: string; features: string;
  /** Standard-array order the "Suggested" button uses. */
  order: Ability[];
  kit: { armor: string | null; shield?: boolean; main: string; off?: string };
}

const martial = 'simple,martial';
export const CLASSES: ClassDef[] = [
  { id: 'artificer', name: 'Artificer', icon: 'gears', color: '#ffb454', color2: '#4fd6ff', field: 'gears', hd: 8, saves: ['con', 'int'], primary: ['int'], subLevel: 3, subLabel: 'Specialist', skills: 2, skillList: ['Arcana', 'History', 'Investigation', 'Medicine', 'Nature', 'Perception', 'Sleight of Hand'], armor: 'light,medium,shield', weapons: 'simple', cast: { ability: 'int', kind: 'artificer' }, blurb: 'Inventor who channels magic through tools, potions and machines.', features: '1 Magical Tinkering; 2 Infuse Item; 3 The Right Tool; 6 Tool Expertise; 7 Flash of Genius; 10 Magic Item Adept; 11 Spell-Storing Item; 14 Magic Item Savant; 18 Magic Item Master; 20 Soul of Artifice', order: ['int', 'con', 'dex', 'wis', 'str', 'cha'], kit: { armor: 'scale-mail', shield: true, main: 'light-hammer' } },
  { id: 'barbarian', name: 'Barbarian', icon: 'barbarian', color: '#ff4a2b', color2: '#ffb03a', field: 'embers', hd: 12, saves: ['str', 'con'], primary: ['str'], subLevel: 3, subLabel: 'Primal path', skills: 2, skillList: ['Animal Handling', 'Athletics', 'Intimidation', 'Nature', 'Perception', 'Survival'], armor: 'light,medium,shield', weapons: martial, blurb: 'Fury made flesh: rage shrugs off blows and hits back harder.', features: '1 Rage; 1 Unarmored Defense; 2 Reckless Attack; 2 Danger Sense; 5 Extra Attack; 5 Fast Movement; 7 Feral Instinct; 9 Brutal Critical; 11 Relentless Rage; 15 Persistent Rage; 18 Indomitable Might; 20 Primal Champion', order: ['str', 'con', 'dex', 'wis', 'cha', 'int'], kit: { armor: null, main: 'greataxe' } },
  { id: 'bard', name: 'Bard', icon: 'lyre', color: '#ff6fb5', color2: '#ffd36b', field: 'notes', hd: 8, saves: ['dex', 'cha'], primary: ['cha'], subLevel: 3, subLabel: 'College', skills: 3, skillList: 'any', armor: 'light', weapons: 'simple,hand-crossbow,longsword,rapier,shortsword', cast: { ability: 'cha', kind: 'full' }, blurb: 'Weaves music and words into magic that lifts friends and undoes foes.', features: '1 Bardic Inspiration; 2 Jack of All Trades; 2 Song of Rest; 3 Expertise; 5 Font of Inspiration; 6 Countercharm; 10 Magical Secrets; 20 Superior Inspiration', order: ['cha', 'dex', 'con', 'wis', 'int', 'str'], kit: { armor: 'leather', main: 'rapier' } },
  { id: 'cleric', name: 'Cleric', icon: 'holy-symbol', color: '#ffe28a', color2: '#fff8e0', field: 'holy', hd: 8, saves: ['wis', 'cha'], primary: ['wis'], subLevel: 1, subLabel: 'Divine domain', skills: 2, skillList: ['History', 'Insight', 'Medicine', 'Persuasion', 'Religion'], armor: 'light,medium,shield', weapons: 'simple', cast: { ability: 'wis', kind: 'full' }, blurb: "A god's chosen hand, mending the faithful and smiting the rest.", features: '1 Spellcasting; 2 Channel Divinity; 5 Destroy Undead; 10 Divine Intervention; 20 Improved Intervention', order: ['wis', 'con', 'str', 'cha', 'dex', 'int'], kit: { armor: 'chain-shirt', shield: true, main: 'mace' } },
  { id: 'druid', name: 'Druid', icon: 'oak-leaf', color: '#7bd453', color2: '#d8f28a', field: 'leaves', hd: 8, saves: ['int', 'wis'], primary: ['wis'], subLevel: 2, subLabel: 'Circle', skills: 2, skillList: ['Animal Handling', 'Arcana', 'Insight', 'Medicine', 'Nature', 'Perception', 'Religion', 'Survival'], armor: 'light,medium,shield', weapons: 'club,dagger,dart,javelin,mace,quarterstaff,scimitar,sickle,sling,spear', cast: { ability: 'wis', kind: 'full' }, blurb: 'Keeper of the wild who wears the shapes of beasts.', features: '1 Druidic; 1 Spellcasting; 2 Wild Shape; 18 Beast Spells; 18 Timeless Body; 20 Archdruid', order: ['wis', 'con', 'dex', 'int', 'cha', 'str'], kit: { armor: 'leather', shield: true, main: 'scimitar' } },
  { id: 'fighter', name: 'Fighter', icon: 'crossed-swords', color: '#d9e2ee', color2: '#ff7a4d', field: 'sparks', hd: 10, saves: ['str', 'con'], primary: ['str', 'dex'], subLevel: 3, subLabel: 'Archetype', skills: 2, skillList: ['Acrobatics', 'Animal Handling', 'Athletics', 'History', 'Insight', 'Intimidation', 'Perception', 'Survival'], armor: 'light,medium,heavy,shield', weapons: martial, blurb: 'Master of arms: more attacks, more armor, more staying power.', features: '1 Fighting Style; 1 Second Wind; 2 Action Surge; 5 Extra Attack; 9 Indomitable; 11 Extra Attack (2); 20 Extra Attack (3)', order: ['str', 'con', 'dex', 'wis', 'cha', 'int'], kit: { armor: 'chain-mail', shield: true, main: 'longsword' } },
  { id: 'monk', name: 'Monk', icon: 'meditation', color: '#59e3d0', color2: '#f4fff8', field: 'chi', hd: 8, saves: ['str', 'dex'], primary: ['dex', 'wis'], subLevel: 3, subLabel: 'Monastic way', skills: 2, skillList: ['Acrobatics', 'Athletics', 'History', 'Insight', 'Religion', 'Stealth'], armor: '', weapons: 'simple,shortsword', blurb: 'Body as weapon, breath as fuel: ki turns discipline into miracles.', features: '1 Martial Arts; 1 Unarmored Defense; 2 Ki; 2 Unarmored Movement; 3 Deflect Missiles; 4 Slow Fall; 5 Extra Attack; 5 Stunning Strike; 6 Ki-Empowered Strikes; 7 Evasion; 10 Purity of Body; 14 Diamond Soul; 18 Empty Body; 20 Perfect Self', order: ['dex', 'wis', 'con', 'str', 'int', 'cha'], kit: { armor: null, main: 'quarterstaff' } },
  { id: 'paladin', name: 'Paladin', icon: 'winged-shield', color: '#ffd24a', color2: '#fff3c4', field: 'holy', hd: 10, saves: ['wis', 'cha'], primary: ['str', 'cha'], subLevel: 3, subLabel: 'Sacred oath', skills: 2, skillList: ['Athletics', 'Insight', 'Intimidation', 'Medicine', 'Persuasion', 'Religion'], armor: 'light,medium,heavy,shield', weapons: martial, cast: { ability: 'cha', kind: 'half' }, blurb: 'Oathbound champion whose conviction burns through the blade.', features: '1 Divine Sense; 1 Lay on Hands; 2 Fighting Style; 2 Divine Smite; 3 Divine Health; 5 Extra Attack; 6 Aura of Protection; 10 Aura of Courage; 11 Improved Divine Smite; 14 Cleansing Touch', order: ['str', 'cha', 'con', 'wis', 'dex', 'int'], kit: { armor: 'chain-mail', shield: true, main: 'longsword' } },
  { id: 'ranger', name: 'Ranger', icon: 'bowman', color: '#6fbf6a', color2: '#e6d28a', field: 'leaves', hd: 10, saves: ['str', 'dex'], primary: ['dex', 'wis'], subLevel: 3, subLabel: 'Conclave', skills: 3, skillList: ['Animal Handling', 'Athletics', 'Insight', 'Investigation', 'Nature', 'Perception', 'Stealth', 'Survival'], armor: 'light,medium,shield', weapons: martial, cast: { ability: 'wis', kind: 'half' }, blurb: 'Hunter of the borderlands, tracker of things that hunt back.', features: '1 Favored Enemy; 1 Natural Explorer; 2 Fighting Style; 3 Primeval Awareness; 5 Extra Attack; 8 Land\'s Stride; 10 Hide in Plain Sight; 14 Vanish; 18 Feral Senses; 20 Foe Slayer', order: ['dex', 'wis', 'con', 'str', 'int', 'cha'], kit: { armor: 'studded-leather', main: 'longbow', off: 'shortsword' } },
  { id: 'rogue', name: 'Rogue', icon: 'cloak-dagger', color: '#9a8cff', color2: '#4be38f', field: 'shadow', hd: 8, saves: ['dex', 'int'], primary: ['dex'], subLevel: 3, subLabel: 'Archetype', skills: 4, skillList: ['Acrobatics', 'Athletics', 'Deception', 'Insight', 'Intimidation', 'Investigation', 'Perception', 'Performance', 'Persuasion', 'Sleight of Hand', 'Stealth'], armor: 'light', weapons: 'simple,hand-crossbow,longsword,rapier,shortsword', blurb: 'One good opening is all it takes.', features: "1 Expertise; 1 Sneak Attack; 1 Thieves' Cant; 2 Cunning Action; 5 Uncanny Dodge; 7 Evasion; 11 Reliable Talent; 14 Blindsense; 15 Slippery Mind; 18 Elusive; 20 Stroke of Luck", order: ['dex', 'con', 'wis', 'int', 'cha', 'str'], kit: { armor: 'leather', main: 'rapier', off: 'dagger' } },
  { id: 'sorcerer', name: 'Sorcerer', icon: 'fire-silhouette', color: '#ff5ea0', color2: '#ffbe5c', field: 'arcane', hd: 6, saves: ['con', 'cha'], primary: ['cha'], subLevel: 1, subLabel: 'Origin', skills: 2, skillList: ['Arcana', 'Deception', 'Insight', 'Intimidation', 'Persuasion', 'Religion'], armor: '', weapons: 'dagger,dart,sling,quarterstaff,light-crossbow', cast: { ability: 'cha', kind: 'full' }, blurb: 'Magic in the blood, barely on a leash.', features: '1 Spellcasting; 2 Font of Magic; 3 Metamagic; 20 Sorcerous Restoration', order: ['cha', 'con', 'dex', 'wis', 'int', 'str'], kit: { armor: null, main: 'dagger' } },
  { id: 'warlock', name: 'Warlock', icon: 'warlock-eye', color: '#b04dff', color2: '#6cff8e', field: 'eldritch', hd: 8, saves: ['wis', 'cha'], primary: ['cha'], subLevel: 1, subLabel: 'Patron', skills: 2, skillList: ['Arcana', 'Deception', 'History', 'Intimidation', 'Investigation', 'Nature', 'Religion'], armor: 'light', weapons: 'simple', cast: { ability: 'cha', kind: 'pact' }, blurb: 'Bargained with something vast. It is standing right behind you.', features: '1 Pact Magic; 2 Eldritch Invocations; 3 Pact Boon; 11 Mystic Arcanum; 20 Eldritch Master', order: ['cha', 'con', 'dex', 'wis', 'int', 'str'], kit: { armor: 'leather', main: 'dagger' } },
  { id: 'wizard', name: 'Wizard', icon: 'spell-book', color: '#5aa2ff', color2: '#c9e4ff', field: 'runes', hd: 6, saves: ['int', 'wis'], primary: ['int'], subLevel: 2, subLabel: 'Arcane tradition', skills: 2, skillList: ['Arcana', 'History', 'Insight', 'Investigation', 'Medicine', 'Religion'], armor: '', weapons: 'dagger,dart,sling,quarterstaff,light-crossbow', cast: { ability: 'int', kind: 'full' }, blurb: 'Reality has rules. You read the appendix.', features: '1 Spellcasting; 1 Arcane Recovery; 18 Spell Mastery; 20 Signature Spells', order: ['int', 'con', 'dex', 'wis', 'cha', 'str'], kit: { armor: null, main: 'quarterstaff' } },
];
export const CLASS = Object.fromEntries(CLASSES.map((c) => [c.id, c])) as Record<string, ClassDef>;

export interface SubclassDef { id: string; cls: string; name: string; icon: string; c1: string; c2: string; field: string; blurb: string; src: string; loom?: string; pet?: string; vein?: string; echo?: boolean; bolt?: boolean; hands?: boolean; halo?: boolean; blades?: boolean; wings?: string }

/* class: then one line per subclass:
   name | icon | colour 1 | colour 2 | particle field | effects | source | what it does */
const RAW = `
#artificer
Alchemist|potion-ball|#7dffb0|#ffd36b|bubbles|hands|TCE|Brews experimental elixirs and amplifies healing and acid, fire or poison.
Armorer|battle-mech|#4fd6ff|#ffb454|gears|vein:runes|TCE|Turns a suit of armor into a second skin with built-in weapons.
Artillerist|cannon|#ff8a3d|#4fd6ff|sparks|hands|TCE|Conjures eldritch cannons and fires spells through a carved wand.
Battle Smith|clockwork|#8fd4ff|#ffcf7a|gears|pet:iron-golem|TCE|Fights beside a loyal steel defender and attacks with Intelligence.
#barbarian
Path of the Ancestral Guardian|ghost-ally|#8fe8ff|#e8fbff|ghosts|echo|XGE|Ancestor spirits harry whoever you strike and shield your allies.
Path of the Battlerager|spiked-armor|#c9ced8|#ff5a36|sparks|blades|SCAG|Dwarven fury in spiked armor: every grapple draws blood.
Path of the Beast|wolf-head|#ff7a3d|#d94a2b|embers|loom:werewolf|TCE|Rage sprouts claws, fangs or a lashing tail.
Path of the Berserker|enrage|#ff2a1c|#ff9a3a|embers|vein:fire|PHB|Frenzy past exhaustion for an extra attack every turn.
Path of the Giant|giant|#ffa64d|#8fc9ff|stones|loom:storm-giant bolt|BGG|Grow to giant size and hurl weapons wreathed in elements.
Path of the Storm Herald|lightning-storm|#6fc8ff|#fff3a0|wind|bolt|XGE|Your rage spills out as desert, sea or tundra storms.
Path of the Totem Warrior|bear-head|#e0a35a|#8fd46a|leaves|loom:brown-bear|PHB|Bear, eagle, wolf: a spirit animal lends you its gifts.
Path of Wild Magic|magic-swirl|#ff6af2|#6affea|arcane|bolt hands|TCE|Each rage detonates a random burst of wild magic.
Path of the Zealot|angel-outfit|#ffd86b|#ff5a3a|holy|halo vein:fire|XGE|Divine fury makes each turn's first hit burn, and death is a suggestion.
#bard
College of Creation|star-swirl|#ffcf6b|#ff7ad9|stars|hands|TCE|Notes of the Song of Creation animate objects and make new ones.
College of Eloquence|public-speaker|#7ad0ff|#ffe08a|notes||TCE|Never rolls low when persuading, and unsettles with a word.
College of Glamour|butterfly|#ff8af0|#a8ffea|petals|loom:dryad|XGE|Feywild beauty that enthralls a crowd and commands a room.
College of Lore|open-book|#c9a0ff|#ffd98a|runes||PHB|Extra skills, cutting words and stolen secrets from every class.
College of Spirits|candle-skull|#8fffd6|#c9a8ff|ghosts|loom:ghost|VRGR|Channels tales of the dead through seances and spirit stories.
College of Swords|sword-spin|#ff9a5a|#e8eef8|sparks|blades|XGE|Blade flourishes that turn inspiration into steel.
College of Valor|flying-flag|#ffc24a|#ff5a4a|sparks||PHB|War-skald: armor, shields, and inspiration that lands as damage.
College of Whispers|conversation|#7a6aff|#2bd9a0|shadow|vein:shadow|XGE|Psychic blades, stolen shadows and well-placed fear.
#cleric
Arcana Domain|crystal-ball|#8a7aff|#ffe28a|runes|hands|SCAG|Wizard cantrips in holy hands; banishes what doesn't belong.
Death Domain|grim-reaper|#7dff8a|#b9a8ff|bones|loom:wraith vein:shadow|DMG|Necrotic touch that ignores resistance.
Forge Domain|anvil-impact|#ff8a2b|#ffd36b|embers|vein:fire|XGE|Blesses arms and armor with heat from the first forge.
Grave Domain|tombstone|#a8b8c8|#8affc9|ghosts|loom:specter|XGE|Guards the line between life and death, and marks foes for it.
Knowledge Domain|book-cover|#6ab8ff|#ffe9a0|runes||PHB|Expert in two lores, and can read minds or learn any tool.
Life Domain|healing|#ffe9a0|#8affb0|holy|halo hands|PHB|The finest healer alive, in heavy armor.
Light Domain|sun-radiations|#fff0a0|#ff9a3a|holy|halo hands|PHB|Blinding flares and searing radiance.
Nature Domain|three-leaves|#8ad45a|#ffe28a|leaves|loom:treant|PHB|Druidic cantrips and heavy armor in service of the green.
Order Domain|scales|#9ad0ff|#ffe28a|runes||TCE|Cast on an ally and they strike at once, as commanded.
Peace Domain|dove|#ffffff|#8ad8ff|feathers|halo|TCE|Binds allies together so they share strength and harm.
Tempest Domain|lightning-trio|#5ab0ff|#f8f8ff|wind|bolt|PHB|Thunder answers when you are struck; storms do maximum harm.
Trickery Domain|duality-mask|#b06aff|#5affb0|shadow|echo|PHB|An illusory double and a blessing of stealth.
Twilight Domain|night-sky|#7a8aff|#ffd9a8|stars|halo|TCE|A dim sanctuary that heals, and eyes that see through all dark.
War Domain|sword-altar|#ff6a4a|#ffe28a|sparks|blades|PHB|Extra attacks and guided strikes in heavy armor.
#druid
Circle of Dreams|fairy-wings|#ffa8e8|#a8ffd0|petals|loom:pixie|XGE|Summer Court blessings: healing at range and fey waypoints.
Circle of the Land|forest|#6ac84a|#c9a86a|leaves||PHB|Terrain magic and recovered spell slots.
Circle of the Moon|moon|#c9dcff|#8ad45a|stars|loom:polar-bear|PHB|Wild shapes into bears, then elementals.
Circle of the Shepherd|deer-head|#9affd0|#ffe9a0|ghosts|loom:unicorn|XGE|Spirit totems aid a host of summoned beasts.
Circle of Spores|mushrooms|#b8d45a|#a87aff|spores|vein:spores|TCE|Symbiotic fungus: a halo of rot and reanimation.
Circle of Stars|star-formation|#ffe9a0|#6a9aff|stars|vein:stars|TCE|Wear a constellation: archer, chalice or dragon.
Circle of Wildfire|burning-tree|#ff7a2b|#8ad45a|embers|pet:fire-snake|TCE|A wildfire spirit burns and renews at your side.
#fighter
Arcane Archer|bullseye|#8a7aff|#5ad8ff|runes|hands|XGE|Elven arrows that banish, seek, burst or grasp.
Banneret|flag-objective|#b06aff|#ffd36b|sparks||SCAG|Your second wind and surge rally everyone near you.
Battle Master|sword-clash|#ffcf6b|#e8eef8|sparks||PHB|Superiority dice fuel trips, ripostes and commands.
Cavalier|mounted-knight|#c9d4e0|#5a8aff|dust|loom:warhorse|XGE|Unmovable guardian, on or off a horse.
Champion|laurel-crown|#ffd24a|#ffffff|sparks||PHB|Crits on 19, then 18. Simple, lethal.
Echo Knight|ghost-ally|#7ab8ff|#c9a8ff|arcane|echo|EGtW|Fights alongside a self from an unrealized timeline.
Eldritch Knight|magic-shield|#5a9aff|#c9e4ff|runes|hands|PHB|Wizard spells and a weapon bound to your call.
Psi Warrior|psychic-waves|#ff6ad0|#8a7aff|psi|hands|TCE|Telekinetic force as shield, strike and leap.
Rune Knight|rune-stone|#ffa64d|#5ad8ff|runes|vein:runes|TCE|Giant runes on your gear, giant size when it matters.
Samurai|samurai-helmet|#ff4a5a|#ffd9d9|petals||XGE|Fighting spirit: advantage on demand and a refusal to fall.
#monk
Way of Mercy|plague-doctor-profile|#8affc9|#b06a8a|chi|hands|TCE|Hands that heal or harm, behind a mask.
Way of the Ascendant Dragon|dragon-head|#ff8a3a|#5ad8ff|embers|loom:pseudodragon vein:scales|FTD|Draconic breath, wings and presence through ki.
Way of the Astral Self|third-eye|#b08aff|#5affea|psi|echo hands|TCE|Manifests spectral arms, and then the whole astral body.
Way of the Drunken Master|beer-stein|#ffb85a|#c9ffb0|bubbles||XGE|Sways out of reach and back with a flurry.
Way of the Four Elements|yin-yang|#5ad8ff|#ff7a3a|wind|hands|PHB|Ki shaped into fire, water, stone and wind.
Way of the Kensei|katana|#e8eef8|#59e3d0|sparks|blades|XGE|Weapon and monk become one brushstroke.
Way of the Long Death|death-skull|#8aff9a|#5a5a7a|bones|vein:shadow|SCAG|Studies dying closely, mostly in others.
Way of the Open Hand|palm|#ffe9c0|#59e3d0|chi|hands|PHB|Topple, push or stun with the flurry itself.
Way of Shadow|ninja-mask|#6a5aff|#2a2a4a|shadow|vein:shadow|PHB|Steps from one shadow into another.
Way of the Sun Soul|sun|#ffcf4a|#fff6d0|holy|hands halo|XGE|Hurls bolts of searing radiant ki.
#paladin
Oath of the Ancients|tree-face|#7bd453|#ffe28a|leaves|loom:treant|PHB|Guards light and life; spells slide off your aura.
Oath of Conquest|crowned-skull|#b01c2b|#c9ced8|embers|vein:metal|XGE|Fear pins them down. You finish it.
Oath of the Crown|crown|#ffd24a|#5a8aff|holy||SCAG|Loyalty and law: challenges foes, takes blows for others.
Oath of Devotion|holy-grail|#fff3c4|#8ad0ff|holy|halo|PHB|The classic knight: sacred weapon, unshakeable will.
Oath of Glory|trophy-cup|#ffb93a|#ff6a5a|sparks|halo|TCE|Legend in the making, faster and stronger for all to see.
Oath of Redemption|peace-dove|#e8f4ff|#ffd9a0|feathers|halo|XGE|Violence is the last resort; rebukes it when it comes.
Oath of Vengeance|winged-sword|#ff3a4a|#ffd24a|embers|blades|PHB|Swears one enemy and hunts it down.
Oath of the Watchers|semi-closed-eye|#8a9aff|#5affd8|runes||TCE|Guards the mortal world from things beyond it.
Oathbreaker|broken-shield|#7a3aff|#ff3a3a|shadow|loom:death-knight vein:shadow|DMG|The broken vow festers into command over undead and fiends.
#ranger
Beast Master|wolf-howl|#c9a05a|#8ad45a|leaves|pet:dire-wolf|PHB|A beast companion fights as you do.
Drakewarden|dragon-spiral|#5ac88a|#ffb04a|embers|pet:guard-drake|FTD|Raises a drake from small shadow to mount.
Fey Wanderer|fairy-wand|#ff9ae8|#8affd8|petals||TCE|Fey charm and psychic-edged strikes.
Gloom Stalker|hooded-figure|#5a6aff|#1a1a3a|shadow|vein:shadow|XGE|First strike from darkness, unseen even by darkvision.
Horizon Walker|magic-portal|#5ad8ff|#b06aff|arcane|echo|XGE|Guards the planes and steps between them.
Hunter|crossed-bones|#e6d28a|#a85a3a|dust||PHB|Picks the right tool for killing colossi or hordes.
Monster Slayer|fangs|#c93a4a|#e8eef8|sparks|blades|XGE|Studies its quarry and counters its magic.
Swarmkeeper|butterfly-warning|#d8c85a|#8ad45a|swarm|loom:swarm-of-insects|TCE|A living swarm moves, shoves and carries you.
#rogue
Arcane Trickster|magic-hat|#8a6aff|#5ad8ff|arcane|hands|PHB|Illusion, enchantment and an invisible mage hand.
Assassin|hood|#ff2a4a|#3a3a4a|shadow|vein:shadow|PHB|Surprise means death.
Inquisitive|magnifying-glass|#ffd98a|#5a8ac9|dust||XGE|Reads lies and openings alike.
Mastermind|chess-king|#c9a0ff|#e8eef8|dust||XGE|Directs the fight from across the room.
Phantom|ghost|#8affd8|#6a7aff|ghosts|echo loom:shadow|TCE|Takes a token from every death.
Scout|footprint|#8ad45a|#c9a05a|leaves||XGE|Skirmisher, never where the blow lands.
Soulknife|psychic-waves|#ff5ad8|#8a7aff|psi|hands blades|TCE|Blades of pure thought, gone without a mark.
Swashbuckler|crossed-sabres|#ff8a5a|#ffe28a|sparks||XGE|Duels with charm and slips away clean.
Thief|lockpicks|#4be38f|#ffd24a|coins||PHB|Fast hands, faster feet, any wall.
#sorcerer
Aberrant Mind|brain-tentacle|#c95aff|#5affb0|psi|loom:mind-flayer|TCE|Alien thoughts bloom into telepathy and tentacles.
Clockwork Soul|clockwork|#ffcf7a|#c9e4ff|gears|halo|TCE|Mechanus evens every odd.
Draconic Bloodline|dragon-head|#ff6a2b|#ffd24a|embers|loom:ancient-red-dragon-korzath-cr-25 vein:scales|PHB|Dragon scales, dragon element and, in time, wings.
Divine Soul|angel-wings|#fff0b0|#ff9ad0|feathers|loom:solar halo|XGE|A spark of divinity opens the whole cleric list.
Lunar Sorcery|moon-orbit|#c9dcff|#8a7aff|stars|halo|DSotDQ|Full, new and crescent: the moon's phases change your spells.
Shadow Magic|shadow-follower|#6a4aff|#1a1a2a|shadow|loom:shadow-demon vein:shadow|XGE|Shadowfell blood: hounds of ill omen and refusal to die.
Storm Sorcery|lightning-tree|#5ad0ff|#f4f4ff|wind|bolt hands|XGE|Rides gusts and throws thunder when casting.
Wild Magic|dice-twenty-faces-twenty|#ff5af2|#5affea|arcane|bolt hands|PHB|Roll and see.
#warlock
The Archfey|fairy|#ff8ae8|#8affc9|petals|loom:iggwilv-the-witch-queen-archdruid-eleanor|PHB|A lord of the fey teaches charm, fear and vanishing.
The Celestial|angel-wings|#fff0b0|#ffb04a|feathers|loom:solar halo|XGE|Healing light and radiant flame from the Upper Planes.
The Fathomless|kraken-tentacle|#2bb8c9|#5affd8|bubbles|loom:kraken-deren-ulm|TCE|Deep-sea tentacles and a thirst for lightning.
The Fiend|daemon-skull|#ff3a1c|#ffa03a|embers|loom:balor-rulden-saff vein:fire|PHB|Hell-sent resilience, and a trip through it for your foes.
The Genie|magic-lamp|#5ab8ff|#ffd24a|wind|loom:djinni|TCE|A vessel to rest in and an elemental edge.
The Great Old One|cracked-disc|#8a5aff|#5affa0|eldritch|loom:mind-flayer|PHB|Telepathy from something that has not noticed you yet.
The Hexblade|rune-sword|#8a3aff|#c9ced8|shadow|blades vein:shadow|XGE|A sentient weapon lends Charisma to your strikes.
The Undead|skull-crossed-bones|#8aff9a|#b9a8ff|bones|loom:lich vein:shadow|VRGR|Take on a form of dread.
The Undying|mummy-head|#c9d48a|#8a8a7a|dust|loom:mummy|SCAG|Cheats death, and the dead barely notice you.
#wizard
School of Abjuration|checked-shield|#5ab8ff|#e8f8ff|runes|halo|PHB|An arcane ward drinks the damage for you.
Bladesinging|sword-spin|#8affea|#c9a8ff|petals|blades|TCE|Elven dance of sword and spell.
Chronurgy Magic|hourglass|#ffd98a|#8ad0ff|sand|echo|EGtW|Rewinds rolls and freezes moments.
Conjuration|magic-portal|#ffb04a|#5ad8ff|arcane||PHB|Makes objects from nothing and trades places.
Divination|third-eye|#c9a8ff|#ffe9a0|stars|halo|PHB|Two rolls of tomorrow, spent today.
Enchantment|charm|#ff7ad0|#ffd9f0|petals||PHB|A gaze that holds and a charm that rebounds.
Evocation|fireball|#ff7a2b|#ffe28a|embers|hands vein:fire|PHB|Sculpts blasts around allies and overloads them.
Graviturgy Magic|gravitation|#7a5aff|#c9c9ff|stones|hands|EGtW|Bends weight and space.
Illusion|duality-mask|#c98aff|#8affea|arcane|echo|PHB|Illusions that change, and briefly become real.
Necromancy|raise-zombie|#8aff7a|#9a8ac9|bones|pet:skeleton|PHB|Harvests life and commands the dead.
Order of Scribes|quill-ink|#ffd98a|#5a8aff|runes||TCE|An awakened spellbook swaps damage types.
Transmutation|stone-sphere|#ffb85a|#8affb0|dust|vein:metal|PHB|Alchemy and a stone of many gifts.
War Magic|fire-shield|#ff5a4a|#8ad0ff|sparks|halo|XGE|Deflects, concentrates, retaliates.
`;
export const slug = (s: string) => s.toLowerCase().replace(/['’]/g, '').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
export const SUBCLASSES: SubclassDef[] = [];
let cur = '';
for (const line of RAW.trim().split('\n')) {
  if (line[0] === '#') { cur = line.slice(1); continue; }
  const [name, icon, c1, c2, field, fx, src, blurb] = line.split('|');
  const s: SubclassDef = { id: `${cur}-${slug(name)}`, cls: cur, name, icon, c1, c2, field, blurb, src };
  for (const t of fx.split(' ').filter(Boolean)) {
    const [k, v] = t.split(':');
    (s as unknown as Record<string, unknown>)[k] = v ?? true;
  }
  SUBCLASSES.push(s);
}
export const SUBCLASS = Object.fromEntries(SUBCLASSES.map((s) => [s.id, s])) as Record<string, SubclassDef>;
