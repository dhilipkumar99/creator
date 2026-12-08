import * as R from '../rules';
import { CLASS } from '../data/classes';
import { RACE } from '../data/races';
const esc = (s: string) => s.replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);

/** Fill the hidden print section and open the print dialog. */
export function printSheet(c: R.Character) {
  const s = R.scores(c), ac = R.armorClass(c), k = R.casting(c), sv = R.saves(c), sub = R.activeSub(c), r = RACE[c.race], bg = c.bg ? R.BACKGROUND[c.bg] : null, sp = R.chosenSpells(c);
  const lv = [...new Set(sp.map((x) => x.lvl))].sort((a, b) => a - b);
  document.querySelector('#print')!.innerHTML = `<header><img src="${import.meta.env.BASE_URL}looks/${r.looks[c.look]}.avif" alt=""><div><h1>${esc(c.name || 'Unnamed hero')}</h1><p>Level ${c.level} ${r.name} ${c.cls ? CLASS[c.cls].name : ''}${sub ? `, ${sub.name}` : ''}</p><p>${bg?.name ?? ''} · ${esc(c.alignment)} · proficiency ${R.sign(R.prof(c.level))}</p>
    <div class="v"><b>${ac.ac}<i>AC</i></b><b>${c.cls ? R.hitPoints(c) : ''}<i>HP</i></b><b>${R.speed(c)}<i>Speed</i></b><b>${R.sign(R.initiative(c))}<i>Initiative</i></b><b>${R.passivePerception(c)}<i>Passive Perception</i></b></div></div></header>
    <table><tr>${R.ABILITIES.map((a) => `<th>${R.ABILITY_NAME[a]}</th>`).join('')}</tr><tr>${R.ABILITIES.map((a) => `<td><b>${R.sign(R.mod(s[a]))}</b> ${s[a]}</td>`).join('')}</tr><tr>${R.ABILITIES.map((a) => `<td>Save ${R.sign(sv[a].v)}${sv[a].p ? ' ●' : ''}</td>`).join('')}</tr></table>
    <div class="cols"><section><h2>Skills</h2><ul>${R.skills(c).map((x) => `<li>${x.p ? '●' : '○'} ${x.name} <b>${R.sign(x.v)}</b></li>`).join('')}</ul></section>
    <section><h2>Attacks</h2><ul>${R.attacks(c).map((x) => `<li><b>${x.name}</b> ${R.sign(x.hit)}, ${x.dmg} ${x.note}</li>`).join('')}</ul><h2>Gear</h2><p>${[c.armor && R.ARMOR[c.armor].name, c.shield && 'Shield', c.main && R.WEAPON[c.main].name, c.off && R.WEAPON[c.off].name, bg && `${bg.gold}`].filter(Boolean).join(', ')}</p><h2>Languages and tools</h2><p>${r.langs}${bg && bg.langs !== 'None' ? `; background: ${bg.langs}` : ''}${bg && bg.tools !== 'None' ? `; ${bg.tools}` : ''}</p></section>
    <section><h2>Traits and features</h2><ul>${[...r.traits.split(', ').filter(Boolean), ...R.classFeatures(c).map((f) => f.name)].map((x) => `<li>${x}</li>`).join('')}</ul><h2>Feats</h2><ul>${R.feats(c).map((f) => `<li><b>${R.FEAT[f].name}.</b> ${R.FEAT[f].desc}</li>`).join('') || '<li>None yet</li>'}</ul></section></div>
    ${k ? `<h2>Spells</h2><p>Save DC ${k.dc}, ${R.sign(k.atk)} to hit. Slots: ${k.pact ? `${k.pact.n} of level ${k.pact.lvl}` : k.slots.map((n, i) => `level ${i + 1} ${'○'.repeat(n)}`).join(', ')}</p>${lv.map((l) => `<p><b>${l ? `Level ${l}` : 'Cantrips'}:</b> ${sp.filter((x) => x.lvl === l).map((x) => x.name).join(', ')}</p>`).join('')}` : ''}`;
  const img = document.querySelector<HTMLImageElement>('#print img')!;
  const go = () => window.print();
  img.complete ? go() : ((img.onload = go), (img.onerror = go));
}
