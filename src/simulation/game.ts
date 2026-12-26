// Pure economy and blueprint simulation. Time is supplied in seconds.
export const jobs = ['excavate', 'process', 'woodcut'] as const;
export type Job = typeof jobs[number];
export const jobLabels: Record<Job, string> = { excavate: 'Gravedigger', process: 'Dissector', woodcut: 'Woodcutter' };
export type Stats = { strength: number; dexterity: number; mobility: number; durability: number };
export const statLabels: Record<keyof Stats, string> = { strength: 'Strength', dexterity: 'Dexterity', mobility: 'Mobility', durability: 'Durability' };
export type Anatomy = { skull: 'human' | 'serpent'; torso: 'human' | 'braced'; arms: 'human' | 'reinforced'; body: 'human' | 'horse' };
export const humanAnatomy: Anatomy = { skull: 'human', torso: 'human', arms: 'human', body: 'human' };
type Resource = 'bones' | 'mana' | 'wood' | 'horseParts' | 'serpentParts';
export type Cost = Partial<Record<Resource, number>>;
export const resourceLabels: Record<Resource, string> = { bones: 'bone', mana: 'mana', wood: 'wood', horseParts: 'equine remains', serpentParts: 'serpent remains' };
export type Blueprint = Anatomy & { name: string; count: number; assigned: Record<Job, number> };
export type State = {
  version: 2; bones: number; mana: number; wood: number; corpses: number;
  horseParts: number; serpentParts: number; graves: number; processed: number;
  ossuaries: number; forge: boolean; lumberyards: number; crypts: number; wells: number;
  blueprints: Blueprint[];
};

const emptyJobs = (): Record<Job, number> => ({ excavate: 0, process: 0, woodcut: 0 });
const blueprint = (name: string, anatomy: Anatomy, count = 0): Blueprint => ({ ...anatomy, name, count, assigned: emptyJobs() });
export const initial = (): State => ({
  version: 2, bones: 0, mana: 10, wood: 0, corpses: 0, horseParts: 0, serpentParts: 0,
  graves: 0, processed: 0, ossuaries: 0, forge: false, lumberyards: 0, crypts: 0, wells: 0,
  blueprints: [blueprint('Gravehand', humanAnatomy), blueprint('Bonehauler', { ...humanAnatomy, body: 'horse' })],
});

export function stats(a: Anatomy): Stats {
  return {
    strength: 1 + (a.arms === 'reinforced' ? 1.2 : 0) + (a.body === 'horse' ? .2 : 0) - (a.skull === 'serpent' ? .15 : 0),
    dexterity: 1 + (a.skull === 'serpent' ? .9 : 0) - (a.arms === 'reinforced' ? .35 : 0) - (a.body === 'horse' ? .15 : 0),
    mobility: 1 + (a.body === 'horse' ? 1.6 : 0) - (a.torso === 'braced' ? .15 : 0),
    durability: 1 + (a.torso === 'braced' ? 1.2 : 0) - (a.skull === 'serpent' ? .2 : 0),
  };
}
export function jobRate(a: Anatomy, job: Job): number {
  const { strength, dexterity, mobility, durability } = stats(a);
  switch (job) {
    case 'excavate': return .2 * (.55 * strength + .45 * mobility);
    case 'process': return .25 * (.85 * dexterity + .15 * durability);
    case 'woodcut': return .35 * (.7 * strength + .3 * durability);
  }
}
export function blueprintCost(a: Anatomy): Cost {
  return {
    bones: (a.body === 'horse' ? 12 : 6) + (a.arms === 'reinforced' ? 4 : 0) + (a.torso === 'braced' ? 4 : 0),
    mana: 5 + (a.torso === 'braced' ? 2 : 0),
    ...(a.arms === 'reinforced' ? { wood: 3 } : {}),
    ...(a.body === 'horse' ? { horseParts: 1 } : {}),
    ...(a.skull === 'serpent' ? { serpentParts: 1 } : {}),
  };
}

export const capacity = (s: State) => 30 + s.ossuaries * 50;
export const corpseCapacity = (s: State) => 10 + s.crypts * 20;
export const woodCapacity = (s: State) => 30 + s.lumberyards * 50;
export const manaCapacity = (s: State) => 30 + s.wells * 20;
export const manaRate = (s: State) => .25 + s.wells * .25;
export const population = (s: State) => s.blueprints.reduce((total, b) => total + b.count, 0);
export const idle = (b: Blueprint) => b.count - jobs.reduce((total, j) => total + b.assigned[j], 0);
export const totalIdle = (s: State) => s.blueprints.reduce((total, b) => total + idle(b), 0);
export const rates = (s: State): Record<Job, number> => {
  const result = emptyJobs();
  for (const b of s.blueprints) for (const j of jobs) result[j] += b.assigned[j] * jobRate(b, j);
  return result;
};

// Corpse processing is a continuous flow. Anatomical discoveries are accumulated
// on total throughput, not random rolls or per-tick events.
function processAmount(s: State, amount: number): State {
  const processed = s.processed + amount;
  const discoveries = (every: number) => Math.floor((processed + 1e-9) / every) - Math.floor((s.processed + 1e-9) / every);
  return {
    ...s, processed,
    bones: Math.min(capacity(s), s.bones + 2 * amount),
    horseParts: s.horseParts + discoveries(5),
    serpentParts: s.serpentParts + discoveries(8),
  };
}
export function tick(s: State, seconds: number): State {
  if (!Number.isFinite(seconds) || seconds < 0) throw new RangeError('Invalid time');
  if (seconds === 0) return s;
  const r = rates(s);
  // Fresh excavation and processing run simultaneously. If storage fills,
  // excavation pauses rather than inventing discarded corpses.
  const processed = Math.min(r.process * seconds, s.corpses + r.excavate * seconds);
  const dug = Math.min(r.excavate * seconds, corpseCapacity(s) - s.corpses + processed);
  return processAmount({
    ...s,
    corpses: Math.max(0, Math.min(corpseCapacity(s), s.corpses + dug - processed)),
    graves: s.graves + dug,
    wood: Math.min(woodCapacity(s), s.wood + (s.lumberyards ? r.woodcut * seconds : 0)),
    mana: Math.min(manaCapacity(s), s.mana + manaRate(s) * seconds),
  }, processed);
}

export function excavate(s: State): State {
  if (s.corpses + 1 > corpseCapacity(s) + 1e-9) return s;
  return { ...s, corpses: Math.min(corpseCapacity(s), s.corpses + 1), graves: s.graves + 1 };
}
export function processCorpse(s: State): State {
  if (s.corpses < 1 - 1e-9) return s;
  return processAmount({ ...s, corpses: Math.max(0, s.corpses - 1) }, 1);
}
export function gatherWood(s: State): State {
  if (!s.lumberyards || s.wood >= woodCapacity(s)) return s;
  return { ...s, wood: Math.min(woodCapacity(s), s.wood + 1) };
}
export function canAfford(s: State, cost: Cost): boolean {
  return (Object.keys(cost) as Resource[]).every(r => s[r] >= cost[r]! - 1e-9);
}
function spend(s: State, cost: Cost): State {
  const next = { ...s };
  for (const r of Object.keys(cost) as Resource[]) next[r] = Math.max(0, s[r] - cost[r]!);
  return next;
}

export const buildings = {
  ossuary: { label: 'Ossuary', description: '+50 bone storage', cost: { bones: 10 } },
  forge: { label: 'Skeleton forge', description: 'Design and animate custom blueprints', cost: { bones: 20 } },
  lumberyard: { label: 'Lumberyard', description: 'Unlock woodcutters · +50 wood storage', cost: { bones: 12 } },
  crypt: { label: 'Morgue', description: '+20 corpse storage', cost: { bones: 8, wood: 10 } },
  well: { label: 'Mana well', description: '+0.25 mana/s · +20 mana storage', cost: { bones: 12, wood: 15 } },
} satisfies Record<string, { label: string; description: string; cost: Cost }>;
export type Building = keyof typeof buildings;
export const buildingCount = (s: State, kind: Building): number => {
  switch (kind) {
    case 'ossuary': return s.ossuaries;
    case 'forge': return Number(s.forge);
    case 'lumberyard': return s.lumberyards;
    case 'crypt': return s.crypts;
    case 'well': return s.wells;
  }
};
export function buildingUnlocked(s: State, kind: Building): boolean {
  switch (kind) {
    case 'ossuary': case 'lumberyard': return population(s) > 0 || buildingCount(s, kind) > 0;
    case 'forge': return s.ossuaries > 0 && !s.forge;
    case 'crypt': case 'well': return s.lumberyards > 0;
  }
}
export function build(s: State, kind: Building): State {
  if (!buildingUnlocked(s, kind) || !canAfford(s, buildings[kind].cost)) return s;
  const n = spend(s, buildings[kind].cost);
  switch (kind) {
    case 'ossuary': return { ...n, ossuaries: s.ossuaries + 1 };
    case 'forge': return { ...n, forge: true };
    case 'lumberyard': return { ...n, lumberyards: s.lumberyards + 1 };
    case 'crypt': return { ...n, crypts: s.crypts + 1 };
    case 'well': return { ...n, wells: s.wells + 1 };
  }
}

export function design(s: State, name: string, anatomy: Anatomy): State {
  name = name.trim().slice(0, 40);
  if (!s.forge || !validAnatomy(anatomy) || !name || s.blueprints.some(b => b.name.toLowerCase() === name.toLowerCase())) return s;
  return { ...s, blueprints: [...s.blueprints, blueprint(name, anatomy)] };
}
export function canManufacture(s: State, index: number): boolean {
  const b = s.blueprints[index];
  return !!b && (index === 0 || s.forge) && canAfford(s, blueprintCost(b));
}
export function manufacture(s: State, index: number): State {
  if (!canManufacture(s, index)) return s;
  const b = s.blueprints[index];
  const first = population(s) === 0;
  return {
    ...spend(s, blueprintCost(b)),
    blueprints: s.blueprints.map((x, i) => i === index ? {
      ...x, count: x.count + 1, assigned: first ? { ...x.assigned, excavate: 1 } : x.assigned,
    } : x),
  };
}
export function assign(s: State, index: number, job: Job, delta: number): State {
  const b = s.blueprints[index];
  if (!b || !jobs.includes(job) || !Number.isSafeInteger(delta) || delta === 0 ||
      (delta > 0 && (idle(b) < delta || (job === 'woodcut' && !s.lumberyards))) ||
      b.assigned[job] + delta < 0) return s;
  return { ...s, blueprints: s.blueprints.map((x, i) => i === index ? { ...x, assigned: { ...x.assigned, [job]: x.assigned[job] + delta } } : x) };
}

const valid = (n: unknown): n is number => typeof n === 'number' && Number.isFinite(n) && n >= 0;
const integer = (n: unknown): n is number => valid(n) && Number.isSafeInteger(n);
function validAnatomy(a: Anatomy): boolean {
  return !!a && ['human', 'serpent'].includes(a.skull) && ['human', 'braced'].includes(a.torso) &&
    ['human', 'reinforced'].includes(a.arms) && ['human', 'horse'].includes(a.body);
}
function clamp(s: State): State {
  return { ...s, bones: Math.min(capacity(s), s.bones), corpses: Math.min(corpseCapacity(s), s.corpses),
    mana: Math.min(manaCapacity(s), s.mana), wood: Math.min(woodCapacity(s), s.wood) };
}
type Legacy = {
  version: 1; bones: number; mana: number; graves: number; ossuaries: number; forge: boolean;
  horseParts: number; workers: Record<'human' | 'horse', number>;
  blueprints?: { name: string; body: Anatomy['body']; arms: Anatomy['arms']; count: number }[];
};
function migrate(s: Legacy): State {
  if (typeof s.forge !== 'boolean' || ![s.bones, s.mana].every(valid) ||
      ![s.graves, s.ossuaries, s.horseParts, s.workers?.human, s.workers?.horse].every(integer)) return initial();
  if (s.blueprints !== undefined && (!Array.isArray(s.blueprints) || !s.blueprints.every(b => b && typeof b.name === 'string' &&
      ['human', 'horse'].includes(b.body) && ['human', 'reinforced'].includes(b.arms) && integer(b.count)))) return initial();
  const next = { ...initial(), bones: s.bones, mana: s.mana, graves: s.graves, ossuaries: s.ossuaries, forge: s.forge, horseParts: s.horseParts };
  next.blueprints[0].count = s.workers.human;
  next.blueprints[1].count = s.workers.horse;
  for (const b of s.blueprints ?? []) {
    const base = b.name.trim().slice(0, 40) || 'Undead';
    let name = base;
    let suffix = 2;
    while (next.blueprints.some(x => x.name.toLowerCase() === name.toLowerCase())) {
      const tail = ' ' + suffix++;
      name = base.slice(0, 40 - tail.length) + tail;
    }
    next.blueprints.push(blueprint(name, { ...humanAnatomy, body: b.body, arms: b.arms }, b.count));
  }
  // Alternate existing undead between excavation and dissection.
  let digFirst = true;
  for (const b of next.blueprints) {
    b.assigned.excavate = digFirst ? Math.ceil(b.count / 2) : Math.floor(b.count / 2);
    b.assigned.process = b.count - b.assigned.excavate;
    if (b.count % 2) digFirst = !digFirst;
  }
  return clamp(next);
}
export function decode(raw: string | null): State {
  if (!raw) return initial();
  try {
    const parsed = JSON.parse(raw) as State | Legacy;
    if (parsed.version === 1) return migrate(parsed);
    const s = parsed;
    if (s.version !== 2 || typeof s.forge !== 'boolean' ||
        ![s.bones, s.mana, s.wood, s.corpses, s.graves, s.processed].every(valid) ||
        ![s.horseParts, s.serpentParts, s.ossuaries, s.lumberyards, s.crypts, s.wells].every(integer) ||
        !Array.isArray(s.blueprints) || s.blueprints.length < 2 ||
        !s.blueprints.every(b => b && validAnatomy(b) && typeof b.name === 'string' && b.name.trim().length > 0 &&
          b.name.length <= 40 && integer(b.count) && b.assigned && jobs.every(j => integer(b.assigned[j])) &&
          idle(b) >= 0 && (s.lumberyards > 0 || b.assigned.woodcut === 0))) return initial();
    if (new Set(s.blueprints.map(b => b.name.toLowerCase())).size !== s.blueprints.length ||
        (Object.keys(humanAnatomy) as (keyof Anatomy)[]).some(k => s.blueprints[0][k] !== humanAnatomy[k])) return initial();
    return clamp(s);
  } catch { return initial(); }
}
