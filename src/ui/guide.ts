// Drawing for the build guide: tier badges, the inspect card, the build shape chart and the codex. Returns HTML strings.
import * as A from '../advisor';
import { CLASS, CLASSES } from '../data/classes';
import { icon } from '../scene/glyphs';

export const esc = (s: string) => s.replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);
export const badge = (t: A.Tier | null, cls = '') => (t ? `<span class="tier t-${t} ${cls}" title="${A.TIER_WORD[t]}"><span class="sr">Tier </span>${t}</span>` : '');
export const plural = (cls: string) => `${CLASS[cls].name.toLowerCase()}s`;

export interface Pick { do: string; name: string; art: string; v: A.Verdict; on: boolean }
export function picks(title: string, l: Pick[], extra = '') {
  if (!l.length) return '';
  return `<section class="picks"><h3>${title}${extra}</h3><div>${l.map((p, i) => `<button class="pick t-${p.v.tier ?? A.grade(p.v.score)} ${i ? '' : 'first'}" data-do="${p.do}" aria-pressed="${p.on}">${p.art}<b>${esc(p.name)}</b><i>${esc([p.v.pro[0], p.v.pro.length > 1 ? p.v.pro[p.v.pro.length - 1] : ''].filter(Boolean).join('. '))}</i>${badge(p.v.tier ?? A.grade(p.v.score), 'corner')}</button>`).join('')}</div></section>`;
}
export function inspect(name: string, kind: A.Kind, cls: string | null, v: A.Verdict | null, diff: ReturnType<typeof A.compare>) {
  const says = v?.tier ? (v.rated ? `${A.TIER_WORD[v.tier]} ${kind === 'class' ? 'match for your race' : `for ${plural(cls!)}`}` : `${A.TIER_WORD[v.tier]} for your hero`) : '';
  if (!v && !diff.length) return '';
  return `<header>${v ? badge(v.tier) : ''}<div><b>${esc(name)}</b>${says ? `<i>${says}</i>` : v && !v.tier ? '<i>Not rated</i>' : ''}</div></header>
    ${v ? `<div class="fit"><span>Fit for your build</span><u style="--v:${v.score / 100}" class="t-${A.grade(v.score)}"></u><b>${v.score}</b></div>` : ''}
    ${v && (v.pro.length || v.con.length) ? `<ul>${v.pro.slice(0, 4).map((x) => `<li class="pro">${esc(x)}</li>`).join('')}${v.con.slice(0, 3).map((x) => `<li class="con">${esc(x)}</li>`).join('')}</ul>` : ''}
    ${diff.length ? `<table>${diff.map((d) => `<tr class="${d.up ? 'up' : 'down'}"><th>${d.name}</th><td>${d.from}</td><td>${d.to}</td><td>${d.up ? '▲' : '▼'}</td></tr>`).join('')}</table>` : ''}`;
}
/** Five-sided chart of what the hero is good at. */
export function radar(v: number[]) {
  const cx = 130, cy = 88, r = 58, at = (i: number, k: number) => { const a = (i / 5) * Math.PI * 2 - Math.PI / 2; return [cx + Math.cos(a) * r * k, cy + Math.sin(a) * r * k]; };
  const poly = (f: (i: number) => number) => [0, 1, 2, 3, 4].map((i) => at(i, f(i)).map((n) => n.toFixed(1)).join()).join(' ');
  const anchor = ['middle', 'start', 'start', 'end', 'end'];
  return `<svg class="radar" viewBox="0 0 260 166" role="img" aria-label="${A.STYLES.map((s, i) => `${s.name} ${v[i]}`).join(', ')}">
    ${[0.33, 0.66, 1].map((k) => `<polygon class="ring" points="${poly(() => k)}"/>`).join('')}${A.STYLES.map((_, i) => { const [x, y] = at(i, 1); return `<line class="ring" x1="${cx}" y1="${cy}" x2="${x}" y2="${y}"/>`; }).join('')}
    <polygon class="area" points="${poly((i) => Math.max(0.05, v[i] / 100))}"/>
    ${A.STYLES.map((s, i) => { const [x, y] = at(i, Math.max(0.05, v[i] / 100)), [tx, ty] = at(i, 1.14); return `<circle cx="${x}" cy="${y}" r="3.5" fill="${s.color}"/><text x="${tx}" y="${ty + (i === 0 ? -2 : i === 2 || i === 3 ? 9 : 4)}" text-anchor="${anchor[i]}">${s.name}</text>`; }).join('')}</svg>`;
}

// ── codex ──────────────────────────────────────────────────────
type Entry = [name: string, rating: number, group: string];
export type Codex = Record<string, Record<string, Entry[]>>;
const TAB_ICON: Record<string, string> = { 'Class Features': 'visored-helm', Subclasses: 'upgrade', Feats: 'star-medal', Races: 'dna1', Spells: 'spell-book', 'Eldritch Invocations': 'warlock-eye', 'Pact Boons': 'pentacle', Metamagic: 'magic-swirl', 'Artificer Infusions': 'gears', 'Wild Shape Forms': 'bear-head', 'Magical Secrets': 'open-book', 'Magic Items': 'crystal-ball', Multiclassing: 'crossed-swords' };
const T: [A.Tier, number][] = [['S', 4], ['A', 3], ['B', 2], ['C', 1]];
export function codexView(data: Codex, cls: string, tab: string, group: string, q: string, known: (section: string, name: string) => string | null, mine: Set<string>) {
  const secs = Object.keys(data[cls]), t = secs.includes(tab) ? tab : secs[0], all = data[cls][t];
  const groups = [...new Set(all.map((e) => e[2]).filter(Boolean))], g = groups.includes(group) ? group : '', k = q.trim().toLowerCase();
  const l = all.filter((e) => (!g || e[2] === g) && (!k || e[0].toLowerCase().includes(k)));
  const url = A.GUIDE[cls].urls[t] ?? A.GUIDE[cls].url;
  return `<div class="cx-top"><h2>Codex</h2><label><span class="sr">Class</span><select data-in="cxcls">${CLASSES.map((c) => `<option value="${c.id}" ${c.id === cls ? 'selected' : ''}>${c.name}</option>`).join('')}</select></label><button data-do="cxclose" class="x" aria-label="Close codex">×</button></div>
    <nav class="cx-tabs" aria-label="Codex sections">${secs.map((s) => `<button data-do="cxtab|${s}" aria-pressed="${s === t}">${icon(TAB_ICON[s] ?? 'spell-book')}${s}</button>`).join('')}</nav>
    <div class="cx-bar"><input class="search" type="search" data-in="cxq" placeholder="Search ${t.toLowerCase()}" aria-label="Search ${t.toLowerCase()}" value="${esc(q)}">${groups.length > 1 ? `<select data-in="cxgroup" aria-label="Group"><option value="">All groups</option>${groups.map((x) => `<option ${x === g ? 'selected' : ''}>${esc(x)}</option>`).join('')}</select>` : ''}</div>
    <div class="cx-body">${T.map(([n, r]) => { const e = l.filter((x) => x[1] === r); return e.length ? `<section class="cx-row t-${n}"><header><b>${n}</b><i>${A.TIER_WORD[n]}</i></header><ul>${e.map((x) => { const go = known(t, x[0]), on = mine.has(x[0].toLowerCase()); const sub = !g && x[2] ? `<small>${esc(x[2])}</small>` : ''; return `<li>${go ? `<button data-do="${esc(go)}" class="${on ? 'on' : ''}">${esc(x[0])}${sub}</button>` : `<span class="${on ? 'on' : ''}">${esc(x[0])}${sub}</span>`}</li>`; }).join('')}</ul></section>` : ''; }).join('') || '<p class="none">Nothing matches.</p>'}</div>
    <p class="cx-foot">Ratings by <a href="${url}" target="_blank" rel="noopener">RPGBOT</a>, where you can read the reasons.</p>`;
}
