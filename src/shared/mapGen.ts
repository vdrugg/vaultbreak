import { createUid, makeItemStack } from './items';
import { DISTRICTS } from './techTree';
import type {
  EnemyArchetype,
  ExtractionZoneState,
  ItemStack,
  LootContainerState,
  WorldBox,
  WorldFloorZone,
  WorldLightPoint,
  WorldMapData,
} from './types';

export function mulberry32(seed: number): () => number {
  let a = seed >>> 0;
  return function () {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function randRange(rng: () => number, min: number, max: number): number {
  return min + rng() * (max - min);
}

function randInt(rng: () => number, min: number, max: number): number {
  return Math.floor(randRange(rng, min, max + 1));
}

function pick<T>(rng: () => number, arr: T[]): T {
  return arr[Math.floor(rng() * arr.length)];
}

export function buildHideoutMap(): WorldMapData {
  const width = 22;
  const depth = 18;
  const boxes: WorldBox[] = [
    // Outer bunker perimeter
    { id: 'b_n', x: 0, z: -depth / 2, w: width, d: 0.8, h: 3.6, kind: 'building_wall', blocksSight: true },
    { id: 'b_s', x: 0, z: depth / 2, w: width, d: 0.8, h: 3.6, kind: 'building_wall', blocksSight: true },
    { id: 'b_w', x: -width / 2, z: 0, w: 0.8, d: depth, h: 3.6, kind: 'building_wall', blocksSight: true },
    { id: 'b_e', x: width / 2, z: 0, w: 0.8, d: depth, h: 3.6, kind: 'building_wall', blocksSight: true },
    // Structural pillars
    { id: 'pil_1', x: -3.2, z: -1.8, w: 0.7, d: 0.7, h: 3.6, kind: 'pillar', blocksSight: true },
    { id: 'pil_2', x: 3.2, z: -1.8, w: 0.7, d: 0.7, h: 3.6, kind: 'pillar', blocksSight: true },
    { id: 'pil_3', x: -3.2, z: 2.2, w: 0.7, d: 0.7, h: 3.6, kind: 'pillar', blocksSight: true },
    { id: 'pil_4', x: 3.2, z: 2.2, w: 0.7, d: 0.7, h: 3.6, kind: 'pillar', blocksSight: true },
    // Station physical plinths (detailed 3D workbenches/racks rendered atop these in WorldRenderer)
    { id: 'st_stash', x: -5.5, z: -4.2, w: 2.2, d: 1.5, h: 0.22, kind: 'desk', blocksSight: false, tint: '#1d242d' },
    { id: 'st_armory', x: 0, z: -5.0, w: 2.8, d: 1.4, h: 0.22, kind: 'desk', blocksSight: false, tint: '#1d242d' },
    { id: 'st_lab', x: 5.5, z: -4.2, w: 2.2, d: 1.5, h: 0.22, kind: 'desk', blocksSight: false, tint: '#1d242d' },
    { id: 'st_atelier', x: -5.8, z: 2.2, w: 1.6, d: 2.4, h: 0.22, kind: 'desk', blocksSight: false, tint: '#1d242d' },
    { id: 'st_medbay', x: 5.8, z: 2.2, w: 1.6, d: 2.4, h: 0.22, kind: 'desk', blocksSight: false, tint: '#1d242d' },
    { id: 'st_range', x: 0, z: 4.5, w: 2.6, d: 1.5, h: 0.22, kind: 'desk', blocksSight: false, tint: '#1d242d' },
  ];

  const floors: WorldFloorZone[] = [
    { x: 0, z: 0, w: width, d: depth, material: 'concrete', indoor: true },
    { x: 0, z: -0.2, w: 8, d: 7, material: 'steel', indoor: true },
    { x: 0, z: 4.5, w: 6, d: 3.5, material: 'tile', indoor: true },
  ];

  const lights: WorldLightPoint[] = [
    { x: 0, y: 3.3, z: -0.5, color: '#ffbe73', intensity: 14, distance: 16 },
    { x: -5.5, y: 3.0, z: -3.5, color: '#8ab4d6', intensity: 8, distance: 10 },
    { x: 5.5, y: 3.0, z: -3.5, color: '#6cb8c9', intensity: 9, distance: 10 },
    { x: 0, y: 3.0, z: 4.4, color: '#e58e26', intensity: 10, distance: 11 },
  ];

  return {
    seed: 1,
    districtId: 'hideout',
    width,
    depth,
    spawns: [
      { x: -1.4, z: 0.6 },
      { x: 1.4, z: 0.6 },
      { x: -1.4, z: -1.0 },
      { x: 1.4, z: -1.0 },
    ],
    boxes,
    floors,
    lights,
    containers: [],
    extractions: [],
    enemySpawns: [],
  };
}

function pointCollidesBoxes(x: number, z: number, radius: number, boxes: WorldBox[]): boolean {
  for (const b of boxes) {
    const hw = b.w / 2 + radius;
    const hd = b.d / 2 + radius;
    if (Math.abs(x - b.x) < hw && Math.abs(z - b.z) < hd) {
      return true;
    }
  }
  return false;
}

function findClearSpot(
  rng: () => number,
  boxes: WorldBox[],
  minX: number,
  maxX: number,
  minZ: number,
  maxZ: number,
  radius = 0.85,
  attempts = 50
): { x: number; z: number } | null {
  for (let i = 0; i < attempts; i++) {
    const x = randRange(rng, minX, maxX);
    const z = randRange(rng, minZ, maxZ);
    if (!pointCollidesBoxes(x, z, radius, boxes)) {
      return { x, z };
    }
  }
  return null;
}

function generateContainerLoot(
  rng: () => number,
  kind: LootContainerState['kind'],
  difficulty: number,
  lootMult: number
): ItemStack[] {
  const items: ItemStack[] = [];
  const tier = kind === 'vault_t4' ? 4 : kind === 'safe_t3' ? 3 : kind === 'safe_t2' ? 2 : kind === 'safe_t1' ? 1 : 0;
  const count = tier >= 3 ? randInt(rng, 3, 5) : tier >= 1 ? randInt(rng, 2, 4) : randInt(rng, 1, 3);

  const commonPool = ['mat_scrap', 'med_bandage', 'ammo_9mm', 'ammo_45', 'mat_electronics'];
  const midPool = ['mat_electronics', 'mat_kevlar_cloth', 'mat_gunparts', 'val_cash_bundle', 'ammo_545', 'med_ifak'];
  const highPool = ['val_watch', 'val_ssd', 'mat_gunparts', 'mat_thermite', 'med_adrenaline', 'ammo_762'];
  const vaultPool = ['val_gold_bar', 'val_ssd', 'mat_thermite', 'wpn_mcx_silenced', 'wpn_ak105', 'armor_plate4'];

  for (let i = 0; i < count; i++) {
    let pickId = 'mat_scrap';
    const roll = rng();
    if (tier === 4) {
      if (i === 0 && difficulty >= 5 && rng() < 0.65) pickId = 'val_ledger';
      else if (i === 0) pickId = 'val_gold_bar';
      else pickId = roll < 0.55 ? pick(rng, vaultPool) : pick(rng, highPool);
    } else if (tier === 3) {
      pickId = roll < 0.45 ? pick(rng, highPool) : roll < 0.8 ? pick(rng, midPool) : 'val_gold_bar';
    } else if (tier === 2) {
      pickId = roll < 0.35 ? pick(rng, highPool) : pick(rng, midPool);
    } else if (tier === 1) {
      pickId = roll < 0.45 ? pick(rng, midPool) : pick(rng, commonPool);
    } else {
      pickId = roll < 0.25 * lootMult ? pick(rng, midPool) : pick(rng, commonPool);
    }

    const qty =
      pickId.startsWith('ammo_') ? randInt(rng, 10, 28) :
      pickId.startsWith('mat_') ? randInt(rng, 1, 3) :
      pickId === 'val_cash_bundle' ? randInt(rng, 1, 2) : 1;

    items.push(makeItemStack(pickId, qty));
  }
  return items;
}

/**
 * Verifies grid connectivity from player spawn to all extraction zones and safes via BFS.
 * If any wall accidentally sealed a zone, carves a doorway through the blocking wall segment.
 */
function ensureConnectivity(map: WorldMapData): void {
  const step = 2.0;
  const cols = Math.floor(map.width / step);
  const rows = Math.floor(map.depth / step);
  const halfW = map.width / 2;
  const halfD = map.depth / 2;

  const toGrid = (x: number, z: number) => ({
    gx: Math.max(1, Math.min(cols - 2, Math.floor((x + halfW) / step))),
    gz: Math.max(1, Math.min(rows - 2, Math.floor((z + halfD) / step))),
  });

  const isBlocked = (gx: number, gz: number) => {
    const wx = -halfW + (gx + 0.5) * step;
    const wz = -halfD + (gz + 0.5) * step;
    return pointCollidesBoxes(wx, wz, 0.4, map.boxes);
  };

  const start = toGrid(map.spawns[0].x, map.spawns[0].z);
  const visited = new Uint8Array(cols * rows);
  const queue: number[] = [start.gz * cols + start.gx];
  visited[start.gz * cols + start.gx] = 1;

  while (queue.length > 0) {
    const idx = queue.shift()!;
    const cx = idx % cols;
    const cz = Math.floor(idx / cols);
    for (const [dx, dz] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const nx = cx + dx;
      const nz = cz + dz;
      if (nx <= 0 || nz <= 0 || nx >= cols - 1 || nz >= rows - 1) continue;
      const nIdx = nz * cols + nx;
      if (visited[nIdx]) continue;
      if (!isBlocked(nx, nz)) {
        visited[nIdx] = 1;
        queue.push(nIdx);
      }
    }
  }

  // Ensure every extraction and container is reachable; if not, clear small obstacles near unreachable targets
  const targets = [
    ...map.extractions.map((e) => ({ x: e.x, z: e.z })),
    ...map.containers.map((c) => ({ x: c.x, z: c.z })),
  ];
  for (const t of targets) {
    const g = toGrid(t.x, t.z);
    let reachable = false;
    for (let ox = -1; ox <= 1; ox++) {
      for (let oz = -1; oz <= 1; oz++) {
        const cx = Math.max(1, Math.min(cols - 2, g.gx + ox));
        const cz = Math.max(1, Math.min(rows - 2, g.gz + oz));
        if (visited[cz * cols + cx]) reachable = true;
      }
    }
    if (!reachable) {
      // Remove non-perimeter boxes blocking a line from center toward target
      map.boxes = map.boxes.filter((b) => {
        if (b.id.startsWith('perim_')) return true;
        const distToTarget = Math.hypot(b.x - t.x, b.z - t.z);
        return distToTarget > 4.2;
      });
    }
  }
}

export function generateDistrictMap(districtId: string, seed: number): WorldMapData {
  const district = DISTRICTS.find((d) => d.id === districtId) ?? DISTRICTS[0];
  const rng = mulberry32(seed);
  const width = district.size;
  const depth = district.size;
  const halfW = width / 2;
  const halfD = depth / 2;

  const boxes: WorldBox[] = [
    { id: 'perim_n', x: 0, z: -halfD, w: width, d: 1.4, h: 4.5, kind: 'wall', blocksSight: true },
    { id: 'perim_s', x: 0, z: halfD, w: width, d: 1.4, h: 4.5, kind: 'wall', blocksSight: true },
    { id: 'perim_w', x: -halfW, z: 0, w: 1.4, d: depth, h: 4.5, kind: 'wall', blocksSight: true },
    { id: 'perim_e', x: halfW, z: 0, w: 1.4, d: depth, h: 4.5, kind: 'wall', blocksSight: true },
  ];

  const floors: WorldFloorZone[] = [
    { x: 0, z: 0, w: width, d: depth, material: 'asphalt', indoor: false },
    // Cross avenues
    { x: 0, z: 0, w: width - 4, d: 9, material: 'concrete', indoor: false },
    { x: 0, z: 0, w: 9, d: depth - 4, material: 'concrete', indoor: false },
  ];

  const lights: WorldLightPoint[] = [
    { x: 0, y: 7.5, z: 0, color: district.accentHex, intensity: 36, distance: 32 },
    { x: -halfW * 0.5, y: 6.5, z: 0, color: '#ffca85', intensity: 28, distance: 26 },
    { x: halfW * 0.5, y: 6.5, z: 0, color: '#ffca85', intensity: 28, distance: 26 },
    { x: 0, y: 6.5, z: -halfD * 0.5, color: '#ffca85', intensity: 28, distance: 26 },
    { x: 0, y: 6.5, z: halfD * 0.5, color: '#ffca85', intensity: 28, distance: 26 },
  ];

  // Generate 4 corner sector buildings with randomized doors, interiors & roofs
  const quadrants = [
    { qx: -1, qz: -1, label: 'nw' },
    { qx: 1, qz: -1, label: 'ne' },
    { qx: -1, qz: 1, label: 'sw' },
    { qx: 1, qz: 1, label: 'se' },
  ];

  const buildingCenters: Array<{ x: number; z: number; w: number; d: number }> = [];

  for (const q of quadrants) {
    const bw = randRange(rng, 14, Math.min(22, width * 0.27));
    const bd = randRange(rng, 14, Math.min(22, depth * 0.27));
    const cx = q.qx * randRange(rng, bw * 0.5 + 7.5, halfW - bw * 0.5 - 5.5);
    const cz = q.qz * randRange(rng, bd * 0.5 + 7.5, halfD - bd * 0.5 - 5.5);
    buildingCenters.push({ x: cx, z: cz, w: bw, d: bd });

    const floorMat =
      district.id === 'bank' ? 'tile' :
      district.id === 'citadel' ? 'steel' :
      district.id === 'motel' ? 'carpet' : 'concrete';

    floors.push({ x: cx, z: cz, w: bw, d: bd, material: floorMat, indoor: true });

    const wallH = 3.8;
    const doorGap = 3.4;
    const wallT = 0.7;
    const segW = (bw - doorGap) / 2;
    const segD = (bd - doorGap) / 2;

    // North & South walls with doorway facing avenue (inner side) + outer breachable flank
    const addSplitWallH = (wz: number, withDoor: boolean, tag: string) => {
      if (withDoor) {
        boxes.push({ id: `${tag}_l`, x: cx - (doorGap / 2 + segW / 2), z: wz, w: segW, d: wallT, h: wallH, kind: 'building_wall', blocksSight: true, indoor: true });
        boxes.push({ id: `${tag}_r`, x: cx + (doorGap / 2 + segW / 2), z: wz, w: segW, d: wallT, h: wallH, kind: 'building_wall', blocksSight: true, indoor: true });
      } else {
        boxes.push({ id: tag, x: cx, z: wz, w: bw, d: wallT, h: wallH, kind: 'building_wall', blocksSight: true, indoor: true });
      }
    };
    const addSplitWallV = (wx: number, withDoor: boolean, tag: string) => {
      if (withDoor) {
        boxes.push({ id: `${tag}_t`, x: wx, z: cz - (doorGap / 2 + segD / 2), w: wallT, d: segD, h: wallH, kind: 'building_wall', blocksSight: true, indoor: true });
        boxes.push({ id: `${tag}_b`, x: wx, z: cz + (doorGap / 2 + segD / 2), w: wallT, d: segD, h: wallH, kind: 'building_wall', blocksSight: true, indoor: true });
      } else {
        boxes.push({ id: tag, x: wx, z: cz, w: wallT, d: bd, h: wallH, kind: 'building_wall', blocksSight: true, indoor: true });
      }
    };

    // Always place at least 2 doorways facing the main streets so every building is tactical and never a dead-end trap
    addSplitWallH(cz - bd / 2, q.qz > 0 || rng() < 0.45, `bld_${q.label}_n`);
    addSplitWallH(cz + bd / 2, q.qz < 0 || rng() < 0.45, `bld_${q.label}_s`);
    addSplitWallV(cx - bw / 2, q.qx > 0 || rng() < 0.45, `bld_${q.label}_w`);
    addSplitWallV(cx + bw / 2, q.qx < 0 || rng() < 0.45, `bld_${q.label}_e`);

    // Interior cover desk / pillar
    boxes.push({
      id: `bld_${q.label}_in1`,
      x: cx + randRange(rng, -2, 2),
      z: cz + randRange(rng, -2, 2),
      w: randRange(rng, 2.2, 3.8),
      d: randRange(rng, 1.1, 1.8),
      h: 1.25,
      kind: 'desk',
      blocksSight: false,
      indoor: true,
    });

    lights.push({
      x: cx,
      y: 3.4,
      z: cz,
      color: q.label === 'ne' && district.difficulty >= 4 ? '#c94040' : '#ffbd70',
      intensity: 16,
      distance: 18,
    });
  }

  // Scatter exterior tactical cover: cargo containers, armored vans, crate stacks
  const propCount = 16 + district.difficulty * 4;
  for (let i = 0; i < propCount; i++) {
    const isContainer = rng() < 0.42;
    const isVan = !isContainer && rng() < 0.3;
    const pw = isContainer ? (rng() < 0.5 ? 5.6 : 2.5) : isVan ? 4.4 : randRange(rng, 1.4, 2.2);
    const pd = isContainer ? (pw > 3 ? 2.5 : 5.6) : isVan ? 2.2 : randRange(rng, 1.4, 2.2);
    const ph = isContainer ? 2.7 : isVan ? 2.1 : randRange(rng, 1.2, 1.7);
    const spot = findClearSpot(rng, boxes, -halfW + 7, halfW - 7, -halfD + 7, halfD - 7, Math.max(pw, pd) * 0.6, 20);
    if (!spot) continue;
    // Keep central avenue intersection clear
    if (Math.hypot(spot.x, spot.z) < 6.5) continue;
    // Keep inside buildings mostly clean
    if (buildingCenters.some((b) => Math.abs(spot.x - b.x) < b.w * 0.55 && Math.abs(spot.z - b.z) < b.d * 0.55)) continue;

    boxes.push({
      id: `prop_${i}`,
      x: spot.x,
      z: spot.z,
      w: pw,
      d: pd,
      h: ph,
      kind: isContainer ? 'container' : isVan ? 'van' : 'crate',
      blocksSight: isContainer || isVan,
      tint: isContainer ? pick(rng, ['#30475e', '#4d3a2c', '#2c3d35', '#42474f']) : undefined,
    });
  }

  // Player team spawn near South or West perimeter road
  const spawnEdge = randInt(rng, 0, 1);
  const baseSpawn = spawnEdge === 0 ? { x: 0, z: halfD - 4.8 } : { x: -halfW + 4.8, z: 0 };
  const spawns = [
    { x: baseSpawn.x - 1.2, z: baseSpawn.z - 0.8 },
    { x: baseSpawn.x + 1.2, z: baseSpawn.z - 0.8 },
    { x: baseSpawn.x - 1.2, z: baseSpawn.z + 0.8 },
    { x: baseSpawn.x + 1.2, z: baseSpawn.z + 0.8 },
  ];

  // Clear tiny obstacles around spawns
  for (let i = boxes.length - 1; i >= 0; i--) {
    const b = boxes[i];
    if (b.id.startsWith('perim_')) continue;
    if (Math.hypot(b.x - baseSpawn.x, b.z - baseSpawn.z) < 4.5) {
      boxes.splice(i, 1);
    }
  }

  // 2 Extraction Zones on opposite sides from spawn
  const extractions: ExtractionZoneState[] =
    spawnEdge === 0
      ? [
          { id: 'ext_1', name: 'Эвакуация «Северные Ворота»', x: randRange(rng, -10, 10), z: -halfD + 4.6, radius: 3.4, active: true, progressSec: 0, requiredSec: 6.0 },
          { id: 'ext_2', name: 'Эвакуация «Восточный Пирс»', x: halfW - 4.6, z: randRange(rng, -12, 8), radius: 3.4, active: true, progressSec: 0, requiredSec: 6.0 },
        ]
      : [
          { id: 'ext_1', name: 'Эвакуация «Восточный Тоннель»', x: halfW - 4.6, z: randRange(rng, -10, 10), radius: 3.4, active: true, progressSec: 0, requiredSec: 6.0 },
          { id: 'ext_2', name: 'Эвакуация «Северная Трасса»', x: randRange(rng, -8, 12), z: -halfD + 4.6, radius: 3.4, active: true, progressSec: 0, requiredSec: 6.0 },
        ];

  for (const ext of extractions) {
    // Ensure extraction pad is clear of props
    for (let i = boxes.length - 1; i >= 0; i--) {
      const b = boxes[i];
      if (b.id.startsWith('perim_')) continue;
      if (Math.hypot(b.x - ext.x, b.z - ext.z) < ext.radius + 1.0) {
        boxes.splice(i, 1);
      }
    }
    lights.push({ x: ext.x, y: 3.5, z: ext.z, color: '#45b872', intensity: 16, distance: 14 });
  }

  // Place Safes inside buildings + regular crates across map
  const containers: LootContainerState[] = [];
  district.safeTiers.forEach((tier, idx) => {
    const b = buildingCenters[idx % buildingCenters.length];
    const sx = b.x + randRange(rng, -b.w * 0.25, b.w * 0.25);
    const sz = b.z + randRange(rng, -b.d * 0.25, b.d * 0.25);
    const kind: LootContainerState['kind'] =
      tier === 4 ? 'vault_t4' : tier === 3 ? 'safe_t3' : tier === 2 ? 'safe_t2' : 'safe_t1';
    containers.push({
      id: createUid('safe'),
      x: sx,
      z: sz,
      rotY: randRange(rng, 0, Math.PI * 2),
      kind,
      requiredBreachTier: tier,
      breachDurationSec: 2.5 + tier * 1.4,
      breachProgress: 0,
      breached: false,
      opened: false,
      alarmed: tier >= 3,
      items: generateContainerLoot(rng, kind, district.difficulty, district.lootMultiplier),
    });
  });

  // Regular free-loot crates & lockers
  const crateTotal = 7 + district.difficulty * 2;
  for (let i = 0; i < crateTotal; i++) {
    const inBuilding = i < 4;
    let spot: { x: number; z: number } | null = null;
    if (inBuilding) {
      const b = buildingCenters[i % buildingCenters.length];
      spot = findClearSpot(rng, boxes, b.x - b.w * 0.35, b.x + b.w * 0.35, b.z - b.d * 0.35, b.z + b.d * 0.35, 0.9, 25);
    } else {
      spot = findClearSpot(rng, boxes, -halfW + 6, halfW - 6, -halfD + 6, halfD - 6, 0.9, 25);
    }
    if (!spot) continue;
    const kind = rng() < 0.5 ? 'crate' : 'locker';
    containers.push({
      id: createUid('cnt'),
      x: spot.x,
      z: spot.z,
      rotY: randRange(rng, 0, Math.PI * 2),
      kind,
      requiredBreachTier: 0,
      breachDurationSec: 0.7,
      breachProgress: 0,
      breached: true,
      opened: false,
      alarmed: false,
      items: generateContainerLoot(rng, kind, district.difficulty, district.lootMultiplier),
    });
  }

  // Spawn enemies far enough from player spawn (>18m)
  const enemySpawns: WorldMapData['enemySpawns'] = [];
  for (let i = 0; i < district.enemyCount; i++) {
    let spot: { x: number; z: number } | null = null;
    for (let attempt = 0; attempt < 40; attempt++) {
      const candidate = findClearSpot(rng, boxes, -halfW + 5, halfW - 5, -halfD + 5, halfD - 5, 0.85, 10);
      if (candidate && Math.hypot(candidate.x - baseSpawn.x, candidate.z - baseSpawn.z) > 18) {
        spot = candidate;
        break;
      }
    }
    if (!spot) continue;

    let archetype: EnemyArchetype = 'scav';
    if (district.hasBoss && i === 0) {
      archetype = 'boss';
      spot = { x: buildingCenters[1].x, z: buildingCenters[1].z };
    } else if (district.difficulty >= 4 && i % 4 === 0) {
      archetype = 'marksman';
    } else if (district.difficulty >= 3 && i % 2 === 0) {
      archetype = 'security';
    } else if (district.difficulty >= 2 && i % 2 === 1) {
      archetype = 'raider';
    }

    const p2 = findClearSpot(rng, boxes, spot.x - 10, spot.x + 10, spot.z - 10, spot.z + 10, 0.8, 15) ?? spot;
    enemySpawns.push({
      x: spot.x,
      z: spot.z,
      archetype,
      patrol: [spot, p2],
    });
  }

  const map: WorldMapData = {
    seed,
    districtId: district.id,
    width,
    depth,
    spawns,
    boxes,
    floors,
    lights,
    containers,
    extractions,
    enemySpawns,
  };

  ensureConnectivity(map);
  return map;
}
