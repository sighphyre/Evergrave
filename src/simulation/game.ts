export const parts = {
  human: { label: 'Human legs', rate: 0.5, bone: 6 },
  horse: { label: 'Horse legs', rate: 1.5, bone: 12 },
} as const;
export type Body = keyof typeof parts;
export type Blueprint = { name: string; body: Body; arms: 'human' | 'reinforced'; count: number };
export const blueprintCost = (b: Blueprint) => parts[b.body].bone + (b.arms === 'reinforced' ? 4 : 0);
export const blueprintRate = (b: Blueprint) => parts[b.body].rate + (b.arms === 'reinforced' ? 0.5 : 0);
export type State = { version: 1; blueprints?: Blueprint[]; bones: number; mana: number; graves: number; ossuaries: number; forge: boolean; horseParts: number; workers: Record<Body, number> };
export const initial = (): State => ({ version: 1, bones: 0, mana: 10, graves: 0, ossuaries: 0, forge: false, horseParts: 0, workers: { human: 0, horse: 0 } });
export const capacity = (s: State) => 30 + s.ossuaries * 50;
export const rate = (s: State) => s.workers.human * parts.human.rate + s.workers.horse * parts.horse.rate + (s.blueprints ?? []).reduce((sum,b)=>sum+b.count*blueprintRate(b),0);
export function tick(s: State, seconds: number): State {
  if (!Number.isFinite(seconds) || seconds < 0) throw new RangeError('Invalid time');
  return { ...s, bones: Math.min(capacity(s), s.bones + rate(s) * seconds), mana: Math.min(30, s.mana + seconds * 0.25) };
}
export function excavate(s: State): State {
  const graves = s.graves + 1;
  return { ...s, graves, bones: Math.min(capacity(s), s.bones + 2), horseParts: s.horseParts + (graves % 5 === 0 ? 1 : 0) };
}
export function build(s: State, kind: 'ossuary' | 'forge'): State {
  const cost = kind === 'ossuary' ? 10 : 20;
  if (s.bones < cost || (kind === 'forge' && (s.forge || !s.ossuaries))) return s;
  return { ...s, bones: s.bones - cost, ossuaries: s.ossuaries + (kind === 'ossuary' ? 1 : 0), forge: s.forge || kind === 'forge' };
}
export function raise(s: State, body: Body): State {
  const cost = parts[body].bone;
  if (s.bones < cost || s.mana < 5 || (body === 'horse' && (!s.forge || !s.horseParts))) return s;
  return { ...s, bones: s.bones - cost, mana: s.mana - 5, horseParts: s.horseParts - (body === 'horse' ? 1 : 0), workers: { ...s.workers, [body]: s.workers[body] + 1 } };
}
export function decode(raw: string | null): State {
  if (!raw) return initial();
  try {
    const s = JSON.parse(raw) as State;
    const valid = (n: unknown) => typeof n === 'number' && Number.isFinite(n) && n >= 0;
    if (s.version !== 1 || typeof s.forge !== 'boolean' || ![s.bones,s.mana,s.graves,s.ossuaries,s.horseParts,s.workers?.human,s.workers?.horse].every(valid) || ![s.graves,s.ossuaries,s.horseParts,s.workers.human,s.workers.horse].every(Number.isSafeInteger)) return initial();
    if (s.blueprints !== undefined && (!Array.isArray(s.blueprints) || !s.blueprints.every(b=>b && typeof b.name==='string' && (b.body==='human'||b.body==='horse') && (b.arms==='human'||b.arms==='reinforced') && Number.isSafeInteger(b.count) && b.count>=0))) return initial();
    return { ...s, bones: Math.min(capacity(s), s.bones), mana: Math.min(30,s.mana) };
  } catch { return initial(); }
}

export function design(s: State, name: string, body: Body, arms: Blueprint['arms']): State {
  name=name.trim().slice(0,40);
  if(!s.forge || !name || (s.blueprints??[]).some(b=>b.name.toLowerCase()===name.toLowerCase())) return s;
  return {...s,blueprints:[...(s.blueprints??[]),{name,body,arms,count:0}]};
}
export function manufacture(s: State, name: string): State {
  const b=s.blueprints?.find(b=>b.name===name);
  if(!s.forge || !b || s.bones<blueprintCost(b) || s.mana<5 || (b.body==='horse' && s.horseParts<1)) return s;
  return {...s,bones:s.bones-blueprintCost(b),mana:s.mana-5,horseParts:s.horseParts-(b.body==='horse'?1:0),blueprints:s.blueprints!.map(x=>x===b?{...x,count:x.count+1}:x)};
}
