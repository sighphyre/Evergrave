import { siteById, type SiteId, type Expedition } from './region.ts';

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
  version: 5; bones: number; mana: number; wood: number; corpses: number;
  horseParts: number; serpentParts: number; graves: number; processed: number;
  town: PlacedBuilding[];
  blueprints: Blueprint[];
  expedition: Expedition | null; raidLoot: number; lastRaid: SiteId | null;
};

const emptyJobs = (): Record<Job, number> => ({ excavate: 0, process: 0, woodcut: 0 });
const blueprint = (name: string, anatomy: Anatomy, count = 0): Blueprint => ({ ...anatomy, name, count, assigned: emptyJobs() });
export const initial = (): State => ({
  version: 5, bones: 0, mana: 10, wood: 0, corpses: 0, horseParts: 0, serpentParts: 0,
  graves: 0, processed: 0, town: [],
  blueprints: [blueprint('Gravehand', humanAnatomy), blueprint('Bonehauler', { ...humanAnatomy, body: 'horse' })],
  expedition: null, raidLoot: 0, lastRaid: null,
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

export const capacity = (s: State) => 30 + buildingLevels(s, 'ossuary') * 50;
export const corpseCapacity = (s: State) => 10 + buildingLevels(s, 'crypt') * 20;
export const woodCapacity = (s: State) => 30 + buildingLevels(s, 'lumberyard') * 50;
export const manaCapacity = (s: State) => 30 + buildingLevels(s, 'well') * 20;
export const manaRate = (s: State) => .25 + buildingLevels(s, 'well') * .25;
export const population = (s: State) => s.blueprints.reduce((total, b) => total + b.count, 0);
export const idle = (b: Blueprint) => b.count - jobs.reduce((total, j) => total + b.assigned[j], 0);
export const deployed = (s: State, index: number) => s.expedition?.party[index] ?? 0;
export const availableIdle = (s: State, index: number) => idle(s.blueprints[index]) - deployed(s,index);
export const totalDeployed = (s: State) => s.expedition?.party.reduce((n,count)=>n+count,0) ?? 0;
export const totalIdle = (s: State) => s.blueprints.reduce((total, _, i) => total + availableIdle(s,i), 0);
export const rates = (s: State): Record<Job, number> => {
  const result = emptyJobs();
  for (const b of s.blueprints) for (const j of jobs) result[j] += b.assigned[j] * jobRate(b, j);
  result.excavate *= excavationEfficiency(s);
  result.process *= dissectionEfficiency(s);
  result.woodcut *= woodEfficiency(s);
  return result;
};

// Corpse processing is a continuous flow. Anatomical discoveries are accumulated
// on total throughput, not random rolls or per-tick events.
function processAmount(s: State, amount: number, boneYield: number): State {
  const processed = s.processed + amount;
  const discoveries = (every: number) => Math.floor((processed + 1e-9) / every) - Math.floor((s.processed + 1e-9) / every);
  return {
    ...s, processed,
    bones: Math.min(capacity(s), s.bones + boneYield * amount),
    horseParts: s.horseParts + discoveries(5),
    serpentParts: s.serpentParts + discoveries(8),
  };
}
export function tick(s: State, seconds: number): State {
  if (!Number.isFinite(seconds) || seconds < 0) throw new RangeError('Invalid time');
  if (seconds === 0) return s;
  s = deliverRaidLoot(s);
  // Split at a return boundary so production after the raid can use its cargo.
  if (s.expedition && seconds > s.expedition.remaining) {
    const remaining = s.expedition.remaining;
    return tick(tick(s,remaining),seconds-remaining);
  }
  const r = rates(s);
  // Fresh excavation and processing run simultaneously. If storage fills,
  // excavation pauses rather than inventing discarded corpses.
  const processed = Math.min(r.process * seconds, s.corpses + r.excavate * seconds);
  const dug = Math.min(r.excavate * seconds, corpseCapacity(s) - s.corpses + processed);
  const economy = processAmount({
    ...s,
    corpses: Math.max(0, Math.min(corpseCapacity(s), s.corpses + dug - processed)),
    graves: s.graves + (buildingCount(s, 'graveyard') ? dug : 0),
    wood: Math.min(woodCapacity(s), s.wood + (buildingCount(s, 'lumberyard') ? r.woodcut * seconds : 0)),
    mana: Math.min(manaCapacity(s), s.mana + manaRate(s) * seconds),
  }, processed, automatedBoneYield(s));
  const next = advanceExpedition(economy, seconds);
  // Preserve identity when all production is blocked or capped. Callers can
  // skip rendering and persistence when the simulation had nothing to do.
  return next.corpses === s.corpses && next.graves === s.graves &&
    next.processed === s.processed && next.bones === s.bones &&
    next.mana === s.mana && next.wood === s.wood &&
    next.horseParts === s.horseParts && next.serpentParts === s.serpentParts &&
    next.expedition === s.expedition && next.raidLoot === s.raidLoot && next.lastRaid === s.lastRaid ? s : next;
}

export const scavengeChance = .2;
export const canCollectCorpse = (s: State) => s.corpses + 1 <= corpseCapacity(s) + 1e-9;
export const canProcessCorpse = (s: State) => s.corpses >= 1 - 1e-9;
// The caller supplies a uniform random roll, keeping simulation logic pure and testable.
export function scavenge(s: State, roll: number): State {
  if (!Number.isFinite(roll) || roll < 0 || roll >= 1) throw new RangeError('Invalid scavenging roll');
  if (!canCollectCorpse(s) || roll >= scavengeChance) return s;
  return { ...s, corpses: Math.min(corpseCapacity(s), s.corpses + 1) };
}
export function hackCorpse(s: State): State {
  if (!canProcessCorpse(s)) return s;
  return deliverRaidLoot(processAmount({ ...s, corpses: Math.max(0, s.corpses - 1) }, 1, 1));
}
export function excavate(s: State): State {
  if (!buildingCount(s, 'graveyard') || !canCollectCorpse(s)) return s;
  return { ...s, corpses: Math.min(corpseCapacity(s), s.corpses + 1), graves: s.graves + 1 };
}
export function processCorpse(s: State): State {
  if (!buildingCount(s, 'dissection') || !canProcessCorpse(s)) return s;
  return deliverRaidLoot(processAmount({ ...s, corpses: Math.max(0, s.corpses - 1) }, 1, 2));
}
export function gatherWood(s: State): State {
  if (!buildingCount(s, 'lumberyard') || s.wood >= woodCapacity(s)) return s;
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
  graveyard: { label: 'Graveyard', description: 'Reliable excavation · full gravedigger output', cost: { bones: 4 } },
  dissection: { label: 'Dissection grounds', description: '2 bone per corpse · full dissector output', cost: { bones: 4 } },
  ossuary: { label: 'Ossuary', description: '+50 bone storage', cost: { bones: 10 } },
  forge: { label: 'Skeleton forge', description: 'Design and animate custom blueprints', cost: { bones: 20 } },
  lumberyard: { label: 'Lumber mill', description: 'Unlock woodcutters · +50 wood storage', cost: { bones: 12 } },
  crypt: { label: 'Morgue', description: '+20 corpse storage', cost: { bones: 8, wood: 10 } },
  well: { label: 'Mana well', description: '+0.25 mana/s · +20 mana storage', cost: { bones: 12, wood: 15 } },
} satisfies Record<string, { label: string; description: string; cost: Cost }>;
export type Building = keyof typeof buildings;
export type Plot = { x: number; y: number };
export type PlacedBuilding = Plot & { kind: Building; level: number };
export const townSize = 7;
export const landmarks = [
  { x: 3, y: 3, kind: 'sanctum', label: 'Lich sanctum' },
] as const;
export type Landmark = typeof landmarks[number];
const oldFacilities = [{x:1,y:1,kind:'graveyard',level:1},{x:4,y:2,kind:'dissection',level:1}] as const satisfies readonly PlacedBuilding[];
export const plots: readonly Plot[] = Array.from({ length: townSize * townSize }, (_, i) => ({
  x: i % townSize, y: Math.floor(i / townSize),
})).sort((a, b) => a.x + a.y - b.x - b.y || a.y - b.y);
export const samePlot = (a: Plot, b: Plot) => a.x === b.x && a.y === b.y;
export const plotLabel = (p: Plot) => String.fromCharCode(65 + p.x) + (p.y + 1);
export const validPlot = (p: Plot) => !!p && Number.isInteger(p.x) && Number.isInteger(p.y) &&
  p.x >= 0 && p.y >= 0 && p.x < townSize && p.y < townSize;
export const landmarkAt = (p: Plot): Landmark | undefined => landmarks.find(l => samePlot(l, p));
export const buildingAt = (s: State, p: Plot): PlacedBuilding | undefined => s.town.find(b => samePlot(b, p));
export const vacant = (s: State, p: Plot) => validPlot(p) && !landmarkAt(p) && !buildingAt(s, p);
export const buildingCount = (s: State, kind: Building) => s.town.filter(b => b.kind === kind).length;
export const buildingLevels = (s: State, kind: Building) => s.town.reduce((n, b) => n + (b.kind === kind ? b.level : 0), 0);
export const forgeAvailable = (s: State) => buildingCount(s, 'forge') > 0;
export const excavationEfficiency = (s: State) => buildingLevels(s,'graveyard') ? 1 + .2 * (buildingLevels(s,'graveyard') - 1) : .2;
export const dissectionEfficiency = (s: State) => buildingLevels(s,'dissection') ? 1 + .2 * (buildingLevels(s,'dissection') - 1) : .5;
export const automatedBoneYield = (s: State) => buildingCount(s,'dissection') ? 2 : 1;
// An extra mill provides storage. Refitting an existing mill additionally boosts all woodcutters.
export const woodEfficiency = (s: State) => 1 + .15 * (buildingLevels(s, 'lumberyard') - buildingCount(s, 'lumberyard'));
export const forgeDiscount = (s: State) => Math.max(0, buildingLevels(s, 'forge') - 1);
export function animationCost(s: State, a: Anatomy): Cost {
  const cost = blueprintCost(a);
  return { ...cost, mana: Math.max(1, cost.mana! - forgeDiscount(s)) };
}
export function buildingUnlocked(s: State, kind: Building): boolean {
  switch (kind) {
    case 'graveyard': case 'dissection': return true;
    case 'ossuary': case 'lumberyard': return population(s) > 0 || buildingCount(s, kind) > 0;
    case 'forge': return buildingCount(s, 'ossuary') > 0 && !forgeAvailable(s);
    case 'crypt': case 'well': return buildingCount(s, 'lumberyard') > 0;
  }
}
export function build(s: State, kind: Building, plot: Plot): State {
  if (!vacant(s, plot) || !buildingUnlocked(s, kind) || !canAfford(s, buildings[kind].cost)) return s;
  return { ...spend(s, buildings[kind].cost), town: [...s.town, { x: plot.x, y: plot.y, kind, level: 1 }] };
}
export function upgradeCost(b: PlacedBuilding): Cost | null {
  if (b.level >= Number.MAX_SAFE_INTEGER || (b.kind === 'forge' && b.level >= 5)) return null;
  const base: Cost = buildings[b.kind].cost;
  const scale = 1 + b.level * .5;
  const cost: Cost = { bones: Math.ceil((base.bones ?? 0) * scale) };
  if (base.wood) cost.wood = Math.ceil(base.wood * scale);
  else if (b.kind === 'lumberyard' || b.kind === 'forge') cost.wood = 5 * b.level;
  return cost;
}
export function upgrade(s: State, plot: Plot): State {
  const b = buildingAt(s, plot);
  if (!b) return s;
  const cost = upgradeCost(b);
  if (!cost || !canAfford(s, cost)) return s;
  return { ...spend(s, cost), town: s.town.map(x => x === b ? { ...x, level: x.level + 1 } : x) };
}

export function design(s: State, name: string, anatomy: Anatomy): State {
  name = name.trim().slice(0, 40);
  if (!forgeAvailable(s) || !validAnatomy(anatomy) || !name || s.blueprints.some(b => b.name.toLowerCase() === name.toLowerCase())) return s;
  return { ...s, blueprints: [...s.blueprints, blueprint(name, anatomy)] };
}
export function canManufacture(s: State, index: number): boolean {
  const b = s.blueprints[index];
  return !!b && (index === 0 || forgeAvailable(s)) && canAfford(s, animationCost(s, b));
}
export function manufacture(s: State, index: number): State {
  if (!canManufacture(s, index)) return s;
  const b = s.blueprints[index];
  const first = population(s) === 0;
  return {
    ...spend(s, animationCost(s, b)),
    blueprints: s.blueprints.map((x, i) => i === index ? {
      ...x, count: x.count + 1, assigned: first ? { ...x.assigned, excavate: 1 } : x.assigned,
    } : x),
  };
}
export function assign(s: State, index: number, job: Job, delta: number): State {
  const b = s.blueprints[index];
  if (!b || !jobs.includes(job) || !Number.isSafeInteger(delta) || delta === 0 ||
      (delta > 0 && (availableIdle(s,index) < delta || (job === 'woodcut' && !buildingCount(s, 'lumberyard')))) ||
      b.assigned[job] + delta < 0) return s;
  return { ...s, blueprints: s.blueprints.map((x, i) => i === index ? { ...x, assigned: { ...x.assigned, [job]: x.assigned[job] + delta } } : x) };
}

// Raid combat is deliberately abstract for the first regional-map slice.
// A party that meets the site's defense wins; mobility shortens round trips.
const powerFromStats = (a: Stats) => (a.strength + a.dexterity + a.durability) / 3;
export const raidUnitPower = (a: Anatomy) => powerFromStats(stats(a));
export function raidEstimate(s: State, site: SiteId, party: readonly number[]) {
  const target = siteById(site);
  if (!target || party.length > s.blueprints.length ||
      !Array.from(party).every(n => Number.isSafeInteger(n) && n >= 0)) return null;
  let units = 0, power = 0, mobility = 0;
  for (let i = 0; i < party.length; i++) {
    const n = party[i], a = stats(s.blueprints[i]);
    units += n;
    power += n * powerFromStats(a);
    mobility += n * a.mobility;
  }
  const duration = units ? Math.max(5, Math.ceil(target.seconds / (mobility / units))) : target.seconds;
  return { units, power, duration, sufficient: units > 0 && power + 1e-9 >= target.defense };
}
export function canLaunchRaid(s: State, site: SiteId, party: readonly number[]): boolean {
  const estimate = raidEstimate(s,site,party);
  return !s.expedition && !s.raidLoot && !!estimate?.sufficient &&
    party.every((n,i)=>n<=availableIdle(s,i));
}
export function launchRaid(s: State, site: SiteId, party: readonly number[]): State {
  if (!canLaunchRaid(s,site,party)) return s;
  const {duration} = raidEstimate(s,site,party)!;
  return {...s, expedition:{site,party:[...party],duration,remaining:duration}};
}
function advanceExpedition(s: State, seconds: number): State {
  let next = s;
  if (s.expedition) {
    const remaining = s.expedition.remaining - seconds;
    if (remaining > 0) next = {...s,expedition:{...s.expedition,remaining}};
    else next = {...s,expedition:null,raidLoot:s.raidLoot+siteById(s.expedition.site)!.corpses,lastRaid:s.expedition.site};
  }
  return deliverRaidLoot(next);
}
function deliverRaidLoot(next: State): State {
  if (!next.raidLoot) return next;
  // Transfer whole corpses into the stockpile. The rest waits outside storage,
  // not discarded; a new expedition waits until its predecessor's cargo clears.
  const deliver = Math.max(0,Math.min(next.raidLoot,Math.floor(corpseCapacity(next)-next.corpses+1e-9)));
  return deliver ? {...next,corpses:next.corpses+deliver,raidLoot:next.raidLoot-deliver} : next;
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
  const next = { ...initial(), bones: s.bones, mana: s.mana, graves: s.graves, horseParts: s.horseParts, town: migrateTown({ ossuary: s.ossuaries, forge: Number(s.forge), lumberyard: 0, crypt: 0, well: 0 }) };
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
  return clamp(withLegacyFacilities(next));
}
type Version4 = Omit<State,'version'|'expedition'|'raidLoot'|'lastRaid'> & { version: 4 };
type Version3 = Omit<Version4, 'version'> & { version: 3 };
const addRegion = (s: Omit<State,'version'|'expedition'|'raidLoot'|'lastRaid'>): State =>
  ({...s,version:5,expedition:null,raidLoot:0,lastRaid:null});
type LegacyBuilding = Exclude<Building,'graveyard'|'dissection'>;
type Version2 = Omit<Version4, 'version' | 'town'> & {
  version: 2; ossuaries: number; forge: boolean; lumberyards: number; crypts: number; wells: number;
};
// Place existing buildings near the center, preserving the economic contribution of every
// old building. If a legacy town is larger than the grid, merge excess copies into levels.
function migrateTown(counts: Record<LegacyBuilding, number>): PlacedBuilding[] {
  const free = plots.filter(p => !landmarkAt(p) && !oldFacilities.some(b => samePlot(b,p))).sort((a, b) =>
    Math.abs(a.x - 3) + Math.abs(a.y - 3) - Math.abs(b.x - 3) - Math.abs(b.y - 3) || a.x - b.x || a.y - b.y);
  const town: PlacedBuilding[] = [];
  const kinds = Object.keys(counts) as LegacyBuilding[];
  const remaining = { ...counts };
  while (free.length && kinds.some(k => remaining[k] > 0)) {
    for (const kind of kinds) {
      if (!remaining[kind] || !free.length) continue;
      town.push({ ...free.shift()!, kind, level: 1 });
      remaining[kind]--;
    }
  }
  for (const kind of kinds) {
    if (!remaining[kind]) continue;
    const b = town.find(x => x.kind === kind);
    if (b) b.level += remaining[kind];
  }
  return town;
}
// Established domains already had these facilities as permanent landmarks.
// Preserve both their locations and the old automation rates during migration.
function withLegacyFacilities(s: State): State {
  const played = s.town.length || population(s) || s.graves || s.processed || s.corpses || s.bones;
  return played ? { ...s, town: [...s.town, ...oldFacilities.map(b => ({...b}))] } : s;
}
function validTown(town: PlacedBuilding[]): boolean {
  if (!Array.isArray(town) || town.length > plots.length - landmarks.length ||
      !town.every(b => b && validPlot(b) && !landmarkAt(b) && Object.hasOwn(buildings, b.kind) &&
        integer(b.level) && b.level > 0 && (b.kind !== 'forge' || b.level <= 5))) return false;
  return new Set(town.map(plotLabel)).size === town.length &&
    town.filter(b => b.kind === 'forge').length <= 1 &&
    (Object.keys(buildings) as Building[]).every(kind => Number.isSafeInteger(town.reduce((n, b) => n + (b.kind === kind ? b.level : 0), 0)));
}
function validEconomy(s: State): boolean {
  return [s.bones, s.mana, s.wood, s.corpses, s.graves, s.processed].every(valid) &&
    [s.horseParts, s.serpentParts].every(integer) &&
    Array.isArray(s.blueprints) && s.blueprints.length >= 2 &&
    s.blueprints.every(b => b && validAnatomy(b) && typeof b.name === 'string' && b.name.trim().length > 0 &&
      b.name.length <= 40 && integer(b.count) && b.assigned && jobs.every(j => integer(b.assigned[j])) &&
      idle(b) >= 0 && (buildingCount(s, 'lumberyard') > 0 || b.assigned.woodcut === 0)) &&
    new Set(s.blueprints.map(b => b.name.toLowerCase())).size === s.blueprints.length &&
    (Object.keys(humanAnatomy) as (keyof Anatomy)[]).every(k => s.blueprints[0][k] === humanAnatomy[k]);
}
function validRegion(s: State): boolean {
  if (!integer(s.raidLoot) || !(s.lastRaid === null || siteById(s.lastRaid))) return false;
  if (s.raidLoot > (siteById(s.lastRaid)?.corpses ?? 0)) return false;
  if (s.expedition === null) return true;
  const e = s.expedition;
  if (!e || s.raidLoot || !siteById(e.site) || !Array.isArray(e.party) ||
      !e.party.every((n,i)=>integer(n) && i<s.blueprints.length && n<=idle(s.blueprints[i])) ||
      !valid(e.remaining) || e.remaining <= 0 || !valid(e.duration) || e.remaining > e.duration) return false;
  const estimate = raidEstimate(s,e.site,e.party);
  return !!estimate?.sufficient && e.duration === estimate.duration;
}
export function decode(raw: string | null): State {
  if (!raw) return initial();
  try {
    const parsed = JSON.parse(raw) as State | Version4 | Version3 | Version2 | Legacy;
    if (parsed.version === 1) return migrate(parsed);
    let s: State;
    if (parsed.version === 2) {
      const { version, ossuaries, forge, lumberyards, crypts, wells, ...rest } = parsed;
      if (typeof forge !== 'boolean' || ![ossuaries, lumberyards, crypts, wells].every(integer)) return initial();
      s = addRegion({ ...rest, town: migrateTown({ ossuary: ossuaries, forge: Number(forge), lumberyard: lumberyards, crypt: crypts, well: wells }) });
      if (!validTown(s.town) || !validEconomy(s)) return initial();
      s = withLegacyFacilities(s);
    } else if (parsed.version === 3) {
      s = addRegion(parsed);
      if (!validTown(s.town) || !validEconomy(s) || s.town.some(b => b.kind === 'graveyard' || b.kind === 'dissection' || oldFacilities.some(p => samePlot(b,p)))) return initial();
      s = withLegacyFacilities(s);
    } else if (parsed.version === 4) s = addRegion(parsed);
    else if (parsed.version === 5) s = parsed;
    else return initial();
    return validTown(s.town) && validEconomy(s) && validRegion(s) ? clamp(s) : initial();
  } catch { return initial(); }
}
