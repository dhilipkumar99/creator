import type { Ability } from '../rules';
export interface RaceDef {
  id: string; family: string; name: string; looks: string[]; size: 'S' | 'M'; speed: number; move?: string;
  asi: Partial<Record<Ability, number>>;
  /** free +1s (count), each to a different ability not already raised */
  pick?: number;
  traits: string; langs: string; skills?: string[]; pickSkills?: number; feat?: boolean;
  armor?: string; weapons?: string; ac?: 'natural13' | 'tortle' | 'warforged'; hpPerLevel?: number;
  /** stage height, 1 = human */
  scale: number; src: string; tint?: string; blurb: string;
}
/* family | name | looks | size | speed | asi | traits | languages | scale | source | extras | blurb
   Based on Arcane_Forge's dnd_races.csv (2014 rules) with corrections, plus races your art covers. */
const RAW = `
Human|Human|human-1 human-2 human-3 human-4|M|30|str+1 dex+1 con+1 int+1 wis+1 cha+1||Common, one more|1|PHB||Short-lived, restless, good at everything.
Human|Variant Human|human-4 human-1 human-2 human-3|M|30||Bonus feat|Common, one more|1|PHB|pick:2 pickSkills:1 feat|Trade breadth for a feat at 1st level.
Elf|High Elf|elf-high-1 elf-high-2|M|30|dex+2 int+1|Darkvision, Fey Ancestry, Trance, Wizard Cantrip|Common, Elvish, one more|1|PHB|skills:Perception weapons:longsword,shortsword,shortbow,longbow|Old blood, quick hands, a spell since childhood.
Elf|Wood Elf|elf-wood-1 elf-wood-2|M|35|dex+2 wis+1|Darkvision, Fey Ancestry, Trance, Mask of the Wild|Common, Elvish|1|PHB|skills:Perception weapons:longsword,shortsword,shortbow,longbow|Gone between one leaf and the next.
Elf|Drow|elf-dark-1 elf-dark-2|M|30|dex+2 cha+1|Superior Darkvision, Fey Ancestry, Drow Magic, Sunlight Sensitivity|Common, Elvish|1|PHB|skills:Perception weapons:rapier,shortsword,hand-crossbow|Raised where the sun is a rumor.
Elf|Eladrin|elf-eladrin elf-high-2|M|30|dex+2 cha+1|Darkvision, Fey Ancestry, Trance, Fey Step|Common, Elvish|1|MTF|skills:Perception|Moods turn with the seasons, literally.
Elf|Sea Elf|elf-sea|M|30|dex+2 con+1|Darkvision, Child of the Sea, Friend of the Sea|Common, Elvish, Aquan|1|MTF|move:30S skills:Perception weapons:spear,trident,light-crossbow,net|Followed the tide down and stayed.
Elf|Shadar-kai|elf-shadar|M|30|dex+2 con+1|Darkvision, Necrotic Resistance, Blessing of the Raven Queen|Common, Elvish|1|MTF|skills:Perception|The Raven Queen's pale errand-runners.
Dwarf|Hill Dwarf|dwarf-hill dwarf-mtn-2|M|25|con+2 wis+1|Darkvision, Dwarven Resilience, Stonecunning, Dwarven Toughness|Common, Dwarvish|0.8|PHB|hpPerLevel:1 weapons:battleaxe,handaxe,light-hammer,warhammer|Sturdy, shrewd and very hard to kill.
Dwarf|Mountain Dwarf|dwarf-mtn-1 dwarf-mtn-2|M|25|con+2 str+2|Darkvision, Dwarven Resilience, Stonecunning, Armor Training|Common, Dwarvish|0.8|PHB|armor:light,medium weapons:battleaxe,handaxe,light-hammer,warhammer|Born in the hold, armored since.
Dwarf|Duergar|dwarf-duergar|M|25|con+2 str+1|Superior Darkvision, Duergar Resilience, Duergar Magic, Sunlight Sensitivity|Common, Dwarvish, Undercommon|0.8|SCAG|weapons:battleaxe,handaxe,light-hammer,warhammer|Grey kin who grow huge or vanish outright.
Halfling|Lightfoot Halfling|halfling-1|S|25|dex+2 cha+1|Lucky, Brave, Nimbleness, Naturally Stealthy|Common, Halfling|0.66|PHB||Hides behind anyone bigger, which is anyone.
Halfling|Stout Halfling|halfling-1|S|25|dex+2 con+1|Lucky, Brave, Nimbleness, Stout Resilience|Common, Halfling|0.66|PHB||Some say there is dwarf in the family.
Halfling|Ghostwise Halfling|halfling-1|S|25|dex+2 wis+1|Lucky, Brave, Nimbleness, Silent Speech|Common, Halfling|0.66|SCAG||Speaks mind to mind with trusted friends.
Gnome|Forest Gnome|gnome-2 gnome-1|S|25|int+2 dex+1|Darkvision, Gnome Cunning, Natural Illusionist, Speak with Small Beasts|Common, Gnomish|0.62|PHB||Illusions, badgers and a great deal of talking.
Gnome|Rock Gnome|gnome-1 gnome-2|S|25|int+2 con+1|Darkvision, Gnome Cunning, Artificer's Lore, Tinker|Common, Gnomish|0.62|PHB||Pockets full of things that tick.
Gnome|Deep Gnome|gnome-1|S|25|int+2 dex+1|Superior Darkvision, Gnome Cunning, Stone Camouflage|Common, Gnomish, Undercommon|0.62|MTF|tint:#9aa0b4|Svirfneblin: grey, wary, all but invisible on stone.
Half-Elf|Half-Elf|halfelf-1 halfelf-2|M|30|cha+2|Darkvision, Fey Ancestry, Skill Versatility|Common, Elvish, one more|1|PHB|pick:2 pickSkills:2|Two worlds, fluent in both, home in neither.
Half-Orc|Half-Orc|halforc orc-1|M|30|str+2 con+1|Darkvision, Relentless Endurance, Savage Attacks|Common, Orc|1.05|PHB|skills:Intimidation|Falls last. Gets up once more.
Orc|Orc|orc-1 orc-2|M|30|str+2 con+1|Darkvision, Aggressive, Powerful Build, Primal Intuition|Common, Orc|1.08|ERLW|pickSkills:2|Closes the distance before you finish the sentence.
Dragonborn|Dragonborn (Red)|dragonborn-red|M|30|str+2 cha+1|Breath Weapon: fire cone, Fire Resistance|Common, Draconic|1.08|PHB||Proud scales and a furnace behind them.
Dragonborn|Dragonborn (Blue)|dragonborn-blue|M|30|str+2 cha+1|Breath Weapon: lightning line, Lightning Resistance|Common, Draconic|1.08|PHB||Storm in the throat.
Dragonborn|Dragonborn (Green)|dragonborn-green|M|30|str+2 cha+1|Breath Weapon: poison cone, Poison Resistance|Common, Draconic|1.05|PHB||Patient, venomous, polite.
Dragonborn|Dragonborn (Gold)|dragonborn-gold|M|30|str+2 cha+1|Breath Weapon: fire cone, Fire Resistance|Common, Draconic|1.08|PHB||Gilded nobility, at heart a bonfire.
Dragonborn|Dragonborn (Copper)|dragonborn-copper|M|30|str+2 cha+1|Breath Weapon: acid line, Acid Resistance|Common, Draconic|1.05|PHB||Clever, quick and corrosive.
Tiefling|Tiefling|tiefling-1 tiefling-2 tiefling-3|M|30|int+1 cha+2|Darkvision, Hellish Resistance, Infernal Legacy|Common, Infernal|1.05|PHB||An old bargain shows in the horns.
Tiefling|Feral Tiefling|tiefling-2 tiefling-1|M|30|dex+2 int+1|Darkvision, Hellish Resistance, Infernal Legacy|Common, Infernal|1.05|SCAG||Same devil, wilder branch.
Tiefling|Winged Tiefling|tiefling-3 tiefling-1|M|30|int+1 cha+2|Darkvision, Hellish Resistance, Flight|Common, Infernal|1.05|SCAG|move:30F|Trades hellfire for the sky.
Aasimar|Protector Aasimar|aasimar-protector|M|30|wis+1 cha+2|Darkvision, Celestial Resistance, Healing Hands, Radiant Soul|Common, Celestial|1.04|VGM||Wings of light on borrowed time.
Aasimar|Scourge Aasimar|aasimar-scourge|M|30|con+1 cha+2|Darkvision, Celestial Resistance, Healing Hands, Radiant Consumption|Common, Celestial|1.02|VGM||The light inside burns both ways.
Aasimar|Fallen Aasimar|aasimar-fallen|M|30|str+1 cha+2|Darkvision, Celestial Resistance, Healing Hands, Necrotic Shroud|Common, Celestial|1.04|VGM||Once touched by heaven.
Genasi|Air Genasi|genasi-air-1 genasi-air-2|M|30|con+2 dex+1|Unending Breath, Mingle with the Wind|Common, Primordial|1|EEPC||Never needs to breathe, never stops moving.
Genasi|Earth Genasi|genasi-earth|M|30|con+2 str+1|Earth Walk, Merge with Stone|Common, Primordial|1.06|EEPC||Stone with a pulse.
Genasi|Fire Genasi|genasi-fire|M|30|con+2 int+1|Darkvision, Fire Resistance, Reach to the Blaze|Common, Primordial|1|EEPC||Hair that will not be put out.
Genasi|Water Genasi|genasi-water|M|30|con+2 wis+1|Acid Resistance, Amphibious, Call to the Wave|Common, Primordial|1|EEPC|move:30S|Moves like weather at sea.
Goliath|Goliath|goliath-1 goliath-2|M|30|str+2 con+1|Stone's Endurance, Powerful Build, Mountain Born|Common, Giant|1.14|VGM|skills:Athletics|Keeps score, against the mountain.
Firbolg|Firbolg|firbolg|M|30|wis+2 str+1|Firbolg Magic, Hidden Step, Speech of Beast and Leaf|Common, Elvish, Giant|1.12|VGM||Gentle forest giants who would rather not be seen.
Aarakocra|Aarakocra|aarakocra|M|25|dex+2 wis+1|Flight, Talons|Common, Aarakocra, Auran|1|EEPC|move:50F|Sky patrol since the sky began.
Kenku|Kenku|kenku|M|30|dex+2 wis+1|Expert Forgery, Mimicry|Common, Auran|0.9|VGM|pickSkills:2|Speaks only in stolen voices.
Tabaxi|Tabaxi|tabaxi-1 tabaxi-2|M|30|dex+2 cha+1|Darkvision, Feline Agility, Cat's Claws|Common, one more|1|VGM|move:20C skills:Perception,Stealth|Curious, fast, bored, gone.
Goblin|Goblin|goblin|S|30|dex+2 con+1|Darkvision, Fury of the Small, Nimble Escape|Common, Goblin|0.66|VGM||Small target, big grudge.
Hobgoblin|Hobgoblin|hobgoblin-1 hobgoblin-2|M|30|con+2 int+1|Darkvision, Martial Training, Saving Face|Common, Goblin|1.02|VGM|armor:light weapons:longsword,warhammer|Discipline as a birthright.
Bugbear|Bugbear|bugbear|M|30|str+2 dex+1|Darkvision, Long-Limbed, Surprise Attack|Common, Goblin|1.12|VGM|skills:Stealth|Arms longer than expected, from the dark.
Kobold|Kobold|kobold|S|30|dex+2|Darkvision, Pack Tactics, Sunlight Sensitivity|Common, Draconic|0.62|VGM||Dragon at heart, rabbit in stature.
Lizardfolk|Lizardfolk|lizardfolk-1 lizardfolk-2|M|30|con+2 wis+1|Bite, Cunning Artisan, Hold Breath, Hungry Jaws|Common, Draconic|1.04|VGM|move:30S ac:natural13 pickSkills:2|Sees friends, foes and lunch, in that order.
Yuan-ti|Yuan-ti Pureblood|yuanti|M|30|cha+2 int+1|Darkvision, Magic Resistance, Poison Immunity|Common, Abyssal, Draconic|1|VGM||Immune to poison and most small talk.
Tortle|Tortle|lizardfolk-2|M|30|str+2 wis+1|Claws, Hold Breath, Shell Defense|Common, Aquan|1|TP|ac:tortle skills:Survival tint:#8fae7a|Carries home everywhere. Shown with lizardfolk art.
Triton|Triton|triton|M|30|str+1 con+1 cha+1|Amphibious, Control Air and Water, Guardians of the Depths|Common, Primordial|1.02|VGM|move:30S|Guards the trench so you can sail.
Grung|Grung|grung|S|25|dex+2 con+1|Amphibious, Poisonous Skin, Standing Leap|Grung|0.66|OGA|move:25C skills:Perception|Do not lick.
Locathah|Locathah|locathah|M|30|str+2 dex+1|Leviathan Will, Limited Amphibiousness|Common, Aquan|1|LR|move:30S skills:Athletics,Perception|Proud reef nomads, freed and unforgetting.
Satyr|Satyr|satyr|M|35|cha+2 dex+1|Ram, Magic Resistance, Mirthful Leaps|Common, Sylvan|1|MOT|skills:Performance,Persuasion|Magic resistance and a wine list.
Centaur|Centaur|centaur|M|40|str+2 wis+1|Charge, Hooves, Equine Build|Common, Sylvan|1.14|GGR|pickSkills:1|The mount is included.
Minotaur|Minotaur|minotaur|M|30|str+2 con+1|Horns, Goring Rush, Hammering Horns|Common, Minotaur|1.16|GGR|pickSkills:1|Charges first. Also second.
Harengon|Harengon|harengon|M|30||Hare-Trigger, Leporine Senses, Rabbit Hop|Common, one more|0.92|WBW|pick:3 skills:Perception|Rolls initiative already moving.
Fairy|Fairy|fairy-1 fairy-2|S|30||Fairy Magic, Flight|Common, Sylvan|0.6|WBW|pick:3 move:30F|Four inches of chaos, scaled up.
Warforged|Warforged|warforged-1 warforged-2 warforged-3|M|30|con+2|Constructed Resilience, Sentry's Rest, Integrated Protection|Common, one more|1.08|ERLW|pick:1 pickSkills:1 ac:warforged|Built for war, learning the rest.
Changeling|Changeling|changeling|M|30|cha+2|Change Appearance, Changeling Instincts|Common, two more|1|ERLW|pick:1 pickSkills:2|Whoever you need me to be.
Shifter|Shifter|shifter|M|30|con+1 dex+2|Darkvision, Shifting|Common|1|ERLW|skills:Acrobatics|The beast is near the surface.
Kalashtar|Kalashtar|kalashtar|M|30|wis+2 cha+1|Dual Mind, Mental Discipline, Mind Link|Common, Quori|1|ERLW||Two souls, one exile.
Simic Hybrid|Simic Hybrid|simic|M|30|con+2|Darkvision, Animal Enhancement|Common, Elvish|1.04|GGR|pick:1|Upgraded past the point of recall.
Thri-kreen|Thri-kreen|thrikreen|M|30||Chameleon Carapace, Secondary Arms, Sleepless|Common, Thri-kreen|1.06|SAiS|pick:3 ac:natural13|Four arms, no sleep.
Autognome|Autognome|autognome|S|30||Built for Success, Healing Machine, Mechanical Nature|Common, one more|0.7|SAiS|pick:3 ac:natural13|A gnome's finest work, with opinions.
Lineages|Dhampir|dhampir|M|35||Darkvision, Spider Climb, Vampiric Bite|Common, one more|1|VRGR|pick:3 pickSkills:2|Hungry, and managing it.
Lineages|Reborn|reborn|M|30||Deathless Nature, Knowledge from a Past Life|Common, one more|0.95|VRGR|pick:3 pickSkills:2|Died. Declined.
Lineages|Hexblood|hexblood|M|30||Darkvision, Eerie Token, Hex Magic|Common, one more|0.96|VRGR|pick:3 pickSkills:2|Somebody made a deal with a hag.
`;
export const RACES: RaceDef[] = RAW.trim().split('\n').map((l) => {
  const [family, name, looks, size, speed, asi, traits, langs, scale, src, extra, blurb] = l.split('|');
  const r: RaceDef = { id: name.toLowerCase().replace(/[^a-z]+/g, '-').replace(/-$/, ''), family, name, looks: looks.split(' '), size: size as 'S' | 'M', speed: +speed, asi: {}, traits, langs, scale: +scale, src, blurb };
  for (const a of asi.split(' ').filter(Boolean)) r.asi[a.slice(0, 3) as Ability] = +a.slice(3);
  for (const t of extra.split(' ').filter(Boolean)) {
    const i = t.indexOf(':'), k = i < 0 ? t : t.slice(0, i), v = i < 0 ? '' : t.slice(i + 1);
    const o = r as unknown as Record<string, unknown>;
    o[k] = i < 0 ? true : k === 'skills' ? v.split(',') : /^\d+$/.test(v) ? +v : v;
  }
  return r;
});
export const RACE = Object.fromEntries(RACES.map((r) => [r.id, r])) as Record<string, RaceDef>;
