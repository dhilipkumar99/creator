import { ABILITIES, BACKGROUND, blank, FEAT, skillsFit, SPELL, WEAPON, ARMOR, type Ability, type Boost, type Character } from '../rules';
import { CLASS, SUBCLASS } from '../data/classes';
import { RACE } from '../data/races';

const KEY = 'creator.hero', SAVES = 'creator.saves';
const isAb = (a: unknown): a is Ability => ABILITIES.includes(a as Ability);

/** Make any parsed JSON a valid character: links and files come from outside. */
export function sanitize(x: unknown): Character {
  const c = blank(), o = (x && typeof x === 'object' ? x : {}) as Record<string, unknown>;
  const key = <T>(v: unknown, t: Record<string, T>) => (typeof v === 'string' && Object.hasOwn(t, v) ? v : null);
  const ids = (v: unknown, t: Record<string, unknown>) => (Array.isArray(v) ? [...new Set(v.filter((s): s is string => typeof s === 'string' && Object.hasOwn(t, s)))] : []);
  if (typeof o.name === 'string') c.name = o.name.slice(0, 40);
  if (typeof o.alignment === 'string') c.alignment = o.alignment.slice(0, 20);
  if (typeof o.style === 'string' && ['damage', 'tank', 'control', 'support', 'cunning'].includes(o.style)) c.style = o.style;
  c.race = key(o.race, RACE) ?? c.race;
  c.look = Math.max(0, Math.min(RACE[c.race].looks.length - 1, Number(o.look) | 0));
  c.cls = key(o.cls, CLASS); c.sub = key(o.sub, SUBCLASS); if (c.sub && SUBCLASS[c.sub].cls !== c.cls) c.sub = null;
  c.level = Math.max(1, Math.min(20, Number(o.level) | 0 || 1));
  if (o.method === 'points' || o.method === 'free' || o.method === 'array') c.method = o.method;
  const b = o.base as Record<string, unknown> | undefined;
  if (b && typeof b === 'object') for (const a of ABILITIES) { const n = Math.round(Number(b[a])); if (n >= 3 && n <= 18) c.base[a] = n; }
  if (Array.isArray(o.racePicks)) c.racePicks = [...new Set(o.racePicks.filter(isAb))].filter((a) => !RACE[c.race].asi[a]).slice(0, RACE[c.race].pick ?? 0);
  c.bg = key(o.bg, BACKGROUND); c.armor = key(o.armor, ARMOR); c.shield = o.shield === true; c.main = key(o.main, WEAPON); c.off = key(o.off, WEAPON);
  if (Array.isArray(o.boosts)) c.boosts = o.boosts.slice(0, 9).map((v): Boost => {
    const q = v as Record<string, unknown> | null;
    if (q?.kind === 'asi' && isAb(q.a) && isAb(q.b)) return { kind: 'asi', a: q.a, b: q.b };
    if (q?.kind === 'feat' && key(q.id, FEAT)) return { kind: 'feat', id: q.id as string, a: isAb(q.a) ? q.a : undefined };
    return null;
  });
  c.spells = ids(o.spells, SPELL);
  if (Array.isArray(o.skills)) for (const s of o.skills) if (typeof s === 'string' && skillsFit(c, [...c.skills, s]) && !c.skills.includes(s)) c.skills.push(s);
  return c;
}
export const encode = (c: Character) => btoa(String.fromCharCode(...new TextEncoder().encode(JSON.stringify(c)))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
export function decode(s: string): Character | null {
  try { return sanitize(JSON.parse(new TextDecoder().decode(Uint8Array.from(atob(s.replace(/-/g, '+').replace(/_/g, '/')), (ch) => ch.charCodeAt(0))))); } catch { return null; }
}
const get = (k: string) => { try { return JSON.parse(localStorage.getItem(k) ?? 'null'); } catch { return null; } };
const set = (k: string, v: unknown) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch { /* private mode: lasts until reload */ } };
export function loadHero(): Character {
  const m = location.hash.match(/^#h=([\w-]+)$/), shared = m && decode(m[1]);
  if (m) history.replaceState(null, '', location.pathname + location.search);
  if (shared) return shared;
  const s = get(KEY); return s ? sanitize(s) : blank();
}
export const keepHero = (c: Character) => set(KEY, c);
export interface Save { id: string; at: number; c: Character }
export const saves = (): Save[] => { const s = get(SAVES); return Array.isArray(s) ? s.filter((x) => x && typeof x.id === 'string').map((x) => ({ id: x.id, at: Number(x.at) || 0, c: sanitize(x.c) })) : []; };
export function addSave(c: Character) { set(SAVES, [{ id: crypto.randomUUID(), at: Date.now(), c }, ...saves().filter((s) => s.c.name !== c.name)].slice(0, 30)); }
export function removeSave(id: string) { set(SAVES, saves().filter((s) => s.id !== id)); }
