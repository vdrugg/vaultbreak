import {
  addItemToStash,
  computeOperatorStats,
  createUid,
  getAmmoQty,
  getBreachTier,
  ITEM_CATALOG,
  takeAmmoQty,
} from './items';
import { buildHideoutMap, generateDistrictMap } from './mapGen';
import { DISTRICTS } from './techTree';
import type {
  EnemyArchetype,
  EquipSlotId,
  ItemStack,
  LootContainerState,
  PlayerProfile,
  RaidHudEvent,
  RaidSnapshot,
  SimEnemyState,
  SimPlayerInput,
  SimPlayerState,
  SimProjectileEvent,
  WorldBox,
  WorldMapData,
} from './types';

function clamp(v: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, v));
}

function rayIntersectAabb2D(
  ox: number,
  oz: number,
  dx: number,
  dz: number,
  maxDist: number,
  box: WorldBox
): number | null {
  const minX = box.x - box.w / 2;
  const maxX = box.x + box.w / 2;
  const minZ = box.z - box.d / 2;
  const maxZ = box.z + box.d / 2;

  let tmin = 0;
  let tmax = maxDist;

  if (Math.abs(dx) < 1e-6) {
    if (ox < minX || ox > maxX) return null;
  } else {
    const invD = 1 / dx;
    let t1 = (minX - ox) * invD;
    let t2 = (maxX - ox) * invD;
    if (t1 > t2) [t1, t2] = [t2, t1];
    tmin = Math.max(tmin, t1);
    tmax = Math.min(tmax, t2);
    if (tmin > tmax) return null;
  }

  if (Math.abs(dz) < 1e-6) {
    if (oz < minZ || oz > maxZ) return null;
  } else {
    const invD = 1 / dz;
    let t1 = (minZ - oz) * invD;
    let t2 = (maxZ - oz) * invD;
    if (t1 > t2) [t1, t2] = [t2, t1];
    tmin = Math.max(tmin, t1);
    tmax = Math.min(tmax, t2);
    if (tmin > tmax) return null;
  }

  return tmin;
}

export function hasLineOfSight(
  x1: number,
  z1: number,
  x2: number,
  z2: number,
  boxes: WorldBox[],
  requireSightBlocker = true
): boolean {
  const vx = x2 - x1;
  const vz = z2 - z1;
  const dist = Math.hypot(vx, vz);
  if (dist < 0.05) return true;
  const dx = vx / dist;
  const dz = vz / dist;
  for (const b of boxes) {
    if (requireSightBlocker && !b.blocksSight) continue;
    const hit = rayIntersectAabb2D(x1, z1, dx, dz, dist, b);
    if (hit !== null && hit < dist - 0.1) return false;
  }
  return true;
}

function resolveCircleBoxes(x: number, z: number, radius: number, boxes: WorldBox[], halfW: number, halfD: number): { x: number; z: number } {
  let nx = clamp(x, -halfW + 1.2, halfW - 1.2);
  let nz = clamp(z, -halfD + 1.2, halfD - 1.2);

  for (let pass = 0; pass < 2; pass++) {
    for (const b of boxes) {
      const minX = b.x - b.w / 2;
      const maxX = b.x + b.w / 2;
      const minZ = b.z - b.d / 2;
      const maxZ = b.z + b.d / 2;

      const closestX = clamp(nx, minX, maxX);
      const closestZ = clamp(nz, minZ, maxZ);
      const dx = nx - closestX;
      const dz = nz - closestZ;
      const distSq = dx * dx + dz * dz;

      if (distSq < radius * radius) {
        const dist = Math.sqrt(distSq);
        if (dist > 0.0001) {
          const push = radius - dist;
          nx += (dx / dist) * push;
          nz += (dz / dist) * push;
        } else {
          // Inside box fallback: push out along shallowest axis
          const ox = Math.min(Math.abs(nx - minX), Math.abs(maxX - nx));
          const oz = Math.min(Math.abs(nz - minZ), Math.abs(maxZ - nz));
          if (ox < oz) {
            nx = Math.abs(nx - minX) < Math.abs(maxX - nx) ? minX - radius : maxX + radius;
          } else {
            nz = Math.abs(nz - minZ) < Math.abs(maxZ - nz) ? minZ - radius : maxZ + radius;
          }
        }
      }
    }
  }
  return { x: nx, z: nz };
}

function makeEnemyFromSpawn(
  id: string,
  archetype: EnemyArchetype,
  x: number,
  z: number,
  patrol: Array<{ x: number; z: number }>
): SimEnemyState {
  const configs: Record<EnemyArchetype, { name: string; hp: number; armor: number; weaponId: string; speed: number }> = {
    scav: { name: 'Мародёр', hp: 75, armor: 0, weaponId: 'wpn_korsar9', speed: 3.8 },
    raider: { name: 'Налётчик банды', hp: 105, armor: 15, weaponId: 'wpn_vektor45', speed: 4.3 },
    security: { name: 'Боец ЧВК', hp: 145, armor: 35, weaponId: 'wpn_ak105', speed: 4.2 },
    marksman: { name: 'Стрелок СБ', hp: 115, armor: 20, weaponId: 'wpn_svch', speed: 3.7 },
    boss: { name: 'Босс «КУВАЛДА»', hp: 460, armor: 65, weaponId: 'wpn_ak105', speed: 4.0 },
  };
  const c = configs[archetype];
  return {
    id,
    archetype,
    name: c.name,
    x,
    z,
    yaw: 0,
    hp: c.hp,
    maxHp: c.hp,
    armor: c.armor,
    alertState: 'patrol',
    alive: true,
    weaponId: c.weaponId,
    speed: c.speed,
    patrol,
    patrolIndex: 0,
    fireCooldown: 0.4,
    investigateX: x,
    investigateZ: z,
    alertTimer: 0,
  };
}

export interface RaidCompletionCallback {
  (playerId: string, extracted: boolean, player: SimPlayerState, safesCracked: number): void;
}

export class GameSimulation {
  public mode: 'base' | 'raid' = 'base';
  public districtId = 'hideout';
  public seed = 1;
  public map: WorldMapData;
  public tick = 0;
  public timeRemainingSec = 9999;
  public alarmActive = false;
  public alarmTimerSec = 0;
  public players = new Map<string, SimPlayerState>();
  public inputs = new Map<string, SimPlayerInput>();
  public profiles = new Map<string, PlayerProfile>();
  public fireCooldowns = new Map<string, number>();
  public prevInteract = new Map<string, boolean>();
  public prevFlashlight = new Map<string, boolean>();
  public enemies: SimEnemyState[] = [];
  public containers: LootContainerState[] = [];
  public projectiles: SimProjectileEvent[] = [];
  public events: RaidHudEvent[] = [];
  public safesCrackedThisRaid = 0;
  private onRaidFinish?: RaidCompletionCallback;

  constructor(onRaidFinish?: RaidCompletionCallback) {
    this.onRaidFinish = onRaidFinish;
    this.map = buildHideoutMap();
  }

  public pushEvent(text: string, tone: RaidHudEvent['tone'] = 'info'): void {
    this.events.push({
      id: createUid('ev'),
      text,
      tone,
      timestamp: Date.now(),
    });
    if (this.events.length > 10) this.events.shift();
  }

  public addOrUpdatePlayer(id: string, name: string, isHost: boolean, profile: PlayerProfile): SimPlayerState {
    this.profiles.set(id, JSON.parse(JSON.stringify(profile)));
    const idx = this.players.size % this.map.spawns.length;
    const spawn = this.map.spawns[idx] ?? { x: 0, z: 0 };
    const medLv = profile.baseLevels?.medbay ?? 1;
    const maxHp = medLv >= 4 ? 115 : 100;
    const stats = computeOperatorStats(profile.equipment, profile.prestigeRank, medLv);
    const w1 = profile.equipment.primaryWeapon?.itemId;
    const w2 = profile.equipment.secondaryWeapon?.itemId;

    const existing = this.players.get(id);
    const state: SimPlayerState = {
      id,
      name,
      isHost,
      x: existing ? existing.x : spawn.x,
      z: existing ? existing.z : spawn.z,
      vx: 0,
      vz: 0,
      yaw: existing ? existing.yaw : 0,
      hp: existing && this.mode === 'raid' ? existing.hp : maxHp,
      maxHp,
      armor: stats.armor,
      maxArmor: stats.armor,
      stamina: 100,
      maxStamina: 100,
      downed: false,
      downedTimer: 0,
      extracted: false,
      dead: false,
      activeSlot: existing ? existing.activeSlot : 1,
      magAmmo1: w1 ? ITEM_CATALOG[w1]?.weapon?.magSize ?? 0 : 0,
      magAmmo2: w2 ? ITEM_CATALOG[w2]?.weapon?.magSize ?? 0 : 0,
      reloadingTimer: 0,
      flashlightOn: existing ? existing.flashlightOn : true,
      crouching: false,
      sprinting: false,
      interactedId: null,
      reviveProgress: 0,
      kills: existing ? existing.kills : 0,
      customization: JSON.parse(JSON.stringify(profile.customization)),
      equipment: JSON.parse(JSON.stringify(profile.equipment)),
      backpack: JSON.parse(JSON.stringify(profile.backpack)),
      safeBox: JSON.parse(JSON.stringify(profile.safeBox)),
    };

    this.players.set(id, state);
    if (!this.inputs.has(id)) {
      this.inputs.set(id, {
        moveX: 0,
        moveZ: 0,
        aimX: 0,
        aimZ: -1,
        sprint: false,
        crouch: false,
        fire: false,
        reload: false,
        interact: false,
        flashlight: false,
        activeSlot: 1,
      });
    }
    return state;
  }

  public removePlayer(id: string): void {
    this.players.delete(id);
    this.inputs.delete(id);
    this.profiles.delete(id);
  }

  public setInput(id: string, input: SimPlayerInput): void {
    this.inputs.set(id, input);
  }

  public startHideout(): WorldMapData {
    this.mode = 'base';
    this.districtId = 'hideout';
    this.seed = 1;
    this.map = buildHideoutMap();
    this.enemies = [];
    this.containers = [];
    this.projectiles = [];
    this.alarmActive = false;
    this.alarmTimerSec = 0;
    this.timeRemainingSec = 9999;

    let idx = 0;
    for (const [id, p] of this.players.entries()) {
      const profile = this.profiles.get(id);
      const sp = this.map.spawns[idx % this.map.spawns.length];
      idx++;
      p.x = sp.x;
      p.z = sp.z;
      p.hp = p.maxHp;
      p.downed = false;
      p.dead = false;
      p.extracted = false;
      p.reloadingTimer = 0;
      p.reviveProgress = 0;
      p.kills = 0;
      if (profile) {
        const stats = computeOperatorStats(profile.equipment, profile.prestigeRank, profile.baseLevels.medbay);
        p.armor = stats.armor;
        p.maxArmor = stats.armor;
        p.equipment = JSON.parse(JSON.stringify(profile.equipment));
        p.backpack = JSON.parse(JSON.stringify(profile.backpack));
        p.safeBox = JSON.parse(JSON.stringify(profile.safeBox));
        p.customization = JSON.parse(JSON.stringify(profile.customization));
      }
    }
    this.pushEvent('Оперативники вернулись на базу.', 'info');
    return this.map;
  }

  public startRaid(districtId: string, seed = Math.floor(Math.random() * 899999 + 100000)): WorldMapData {
    const district = DISTRICTS.find((d) => d.id === districtId) ?? DISTRICTS[0];
    this.mode = 'raid';
    this.districtId = district.id;
    this.seed = seed;
    this.map = generateDistrictMap(district.id, seed);
    this.containers = JSON.parse(JSON.stringify(this.map.containers));
    this.enemies = this.map.enemySpawns.map((s, idx) =>
      makeEnemyFromSpawn(`en_${idx}`, s.archetype, s.x, s.z, s.patrol)
    );
    this.projectiles = [];
    this.alarmActive = false;
    this.alarmTimerSec = 0;
    this.safesCrackedThisRaid = 0;
    this.timeRemainingSec = district.raidDurationSec;

    let idx = 0;
    for (const [id, p] of this.players.entries()) {
      const profile = this.profiles.get(id);
      const sp = this.map.spawns[idx % this.map.spawns.length];
      idx++;
      p.x = sp.x;
      p.z = sp.z;
      p.downed = false;
      p.downedTimer = 0;
      p.dead = false;
      p.extracted = false;
      p.reloadingTimer = 0;
      p.kills = 0;
      if (profile) {
        const stats = computeOperatorStats(profile.equipment, profile.prestigeRank, profile.baseLevels.medbay);
        p.maxHp = profile.baseLevels.medbay >= 4 ? 115 : 100;
        p.hp = p.maxHp;
        p.armor = stats.armor;
        p.maxArmor = stats.armor;
        p.equipment = JSON.parse(JSON.stringify(profile.equipment));
        p.backpack = JSON.parse(JSON.stringify(profile.backpack));
        p.safeBox = JSON.parse(JSON.stringify(profile.safeBox));
        p.customization = JSON.parse(JSON.stringify(profile.customization));
        const w1 = profile.equipment.primaryWeapon?.itemId;
        const w2 = profile.equipment.secondaryWeapon?.itemId;
        p.magAmmo1 = w1 ? ITEM_CATALOG[w1]?.weapon?.magSize ?? 0 : 0;
        p.magAmmo2 = w2 ? ITEM_CATALOG[w2]?.weapon?.magSize ?? 0 : 0;
      }
    }
    this.pushEvent(`Начало рейда: ${district.name} (Зона #${seed})`, 'warn');
    return this.map;
  }

  public takeLootItem(playerId: string, containerId: string, itemUid: string): boolean {
    const player = this.players.get(playerId);
    const container = this.containers.find((c) => c.id === containerId);
    if (!player || !container || !container.breached || player.dead || player.downed) return false;
    const idx = container.items.findIndex((i) => i.uid === itemUid);
    if (idx === -1) return false;
    const item = container.items[idx];
    const stats = computeOperatorStats(player.equipment);
    if (player.backpack.length >= stats.backpackSlots && ITEM_CATALOG[item.itemId]?.stackMax === 1) {
      return false;
    }
    container.items.splice(idx, 1);
    addItemToStash(player.backpack, item.itemId, item.qty);
    return true;
  }

  public takeAllLoot(playerId: string, containerId: string): number {
    const container = this.containers.find((c) => c.id === containerId);
    if (!container || !container.breached) return 0;
    let moved = 0;
    const copy = [...container.items];
    for (const item of copy) {
      if (this.takeLootItem(playerId, containerId, item.uid)) moved++;
    }
    return moved;
  }

  public swapEquipFromRaid(
    playerId: string,
    fromArea: 'backpack' | 'safeBox',
    uid: string,
    targetSlot?: EquipSlotId
  ): boolean {
    const player = this.players.get(playerId);
    if (!player || player.dead) return false;
    const list = fromArea === 'backpack' ? player.backpack : player.safeBox;
    const idx = list.findIndex((s) => s.uid === uid);
    if (idx === -1) return false;
    const stack = list[idx];
    const def = ITEM_CATALOG[stack.itemId];
    if (!def) return false;

    let slot: EquipSlotId | null = targetSlot ?? null;
    if (!slot) {
      if (def.category === 'weapon') slot = player.equipment.primaryWeapon ? 'secondaryWeapon' : 'primaryWeapon';
      else if (def.category === 'head' || def.category === 'torso' || def.category === 'armor' || def.category === 'legs' || def.category === 'boots' || def.category === 'backpack' || def.category === 'breacher') {
        slot = def.category;
      }
    }
    if (!slot) return false;
    if (slot === 'primaryWeapon' || slot === 'secondaryWeapon') {
      if (def.category !== 'weapon') return false;
    } else if (def.category !== slot) {
      return false;
    }

    const prev = player.equipment[slot];
    player.equipment[slot] = stack;
    list.splice(idx, 1);
    if (prev) list.push(prev);
    const stats = computeOperatorStats(player.equipment);
    player.maxArmor = stats.armor;
    player.armor = Math.min(player.armor, stats.armor);
    return true;
  }

  private getActiveWeaponId(p: SimPlayerState): string | null {
    const slotStack = p.activeSlot === 1 ? p.equipment.primaryWeapon : p.equipment.secondaryWeapon;
    return slotStack?.itemId ?? null;
  }

  private useMedicalItem(p: SimPlayerState, beltIndex: number): void {
    const meds = p.backpack.filter((s) => ITEM_CATALOG[s.itemId]?.category === 'medical');
    const stack = meds[beltIndex];
    if (!stack) return;
    const def = ITEM_CATALOG[stack.itemId];
    if (!def) return;
    if (def.healAmount) p.hp = Math.min(p.maxHp, p.hp + def.healAmount);
    if (def.staminaRestore) p.stamina = Math.min(p.maxStamina, p.stamina + def.staminaRestore);
    stack.qty -= 1;
    if (stack.qty <= 0) {
      const idx = p.backpack.indexOf(stack);
      if (idx !== -1) p.backpack.splice(idx, 1);
    }
  }

  private fireWeapon(
    shooterId: string,
    sx: number,
    sz: number,
    yaw: number,
    weaponId: string,
    isPlayer: boolean
  ): void {
    const def = ITEM_CATALOG[weaponId];
    if (!def?.weapon) return;
    const w = def.weapon;

    for (let pellet = 0; pellet < w.pellets; pellet++) {
      const spreadRad = ((Math.random() - 0.5) * 2 * w.spreadDeg * Math.PI) / 180;
      const angle = yaw + spreadRad;
      const dx = Math.sin(angle);
      const dz = Math.cos(angle);

      // Find nearest wall hit
      let bestDist = w.range;
      let hitKind: SimProjectileEvent['hitKind'] = 'none';
      for (const b of this.map.boxes) {
        const hit = rayIntersectAabb2D(sx, sz, dx, dz, bestDist, b);
        if (hit !== null && hit < bestDist) {
          bestDist = hit;
          hitKind = 'wall';
        }
      }

      if (isPlayer) {
        let hitEnemy: SimEnemyState | null = null;
        for (const en of this.enemies) {
          if (!en.alive) continue;
          const vx = en.x - sx;
          const vz = en.z - sz;
          const proj = vx * dx + vz * dz;
          if (proj < 0 || proj > bestDist) continue;
          const perp = Math.abs(vx * dz - vz * dx);
          if (perp <= 0.55) {
            bestDist = proj;
            hitEnemy = en;
          }
        }
        if (hitEnemy) {
          hitKind = 'enemy';
          const dmgAfterArmor = Math.max(4, w.damage * (1 - hitEnemy.armor / 160));
          hitEnemy.hp -= dmgAfterArmor;
          hitEnemy.alertState = 'combat';
          hitEnemy.investigateX = sx;
          hitEnemy.investigateZ = sz;
          hitEnemy.alertTimer = 10;
          if (hitEnemy.hp <= 0) {
            hitEnemy.hp = 0;
            hitEnemy.alive = false;
            const p = this.players.get(shooterId);
            if (p) p.kills += 1;
            this.pushEvent(`${hitEnemy.name} нейтрализован`, 'info');
          }
        }
      } else {
        let hitPlayer: SimPlayerState | null = null;
        for (const p of this.players.values()) {
          if (p.dead || p.extracted) continue;
          const vx = p.x - sx;
          const vz = p.z - sz;
          const proj = vx * dx + vz * dz;
          if (proj < 0 || proj > bestDist) continue;
          const perp = Math.abs(vx * dz - vz * dx);
          if (perp <= 0.52) {
            bestDist = proj;
            hitPlayer = p;
          }
        }
        if (hitPlayer) {
          hitKind = 'player';
          const armorBlock = Math.min(hitPlayer.armor, w.damage * 0.45);
          hitPlayer.armor = Math.max(0, hitPlayer.armor - armorBlock * 0.5);
          const hpDmg = Math.max(3, w.damage - armorBlock);
          hitPlayer.hp -= hpDmg;
          if (hitPlayer.hp <= 0 && !hitPlayer.downed) {
            const aliveTeammates = [...this.players.values()].filter((o) => o.id !== hitPlayer!.id && !o.dead && !o.downed && !o.extracted);
            if (aliveTeammates.length > 0) {
              hitPlayer.hp = 0;
              hitPlayer.downed = true;
              hitPlayer.downedTimer = 30;
              this.pushEvent(`${hitPlayer.name} тяжело ранен! Помогите ему ([E])`, 'danger');
            } else {
              hitPlayer.hp = 0;
              hitPlayer.dead = true;
              this.pushEvent(`${hitPlayer.name} погиб в рейде!`, 'danger');
              this.onRaidFinish?.(hitPlayer.id, false, hitPlayer, this.safesCrackedThisRaid);
            }
          }
        }
      }

      this.projectiles.push({
        id: createUid('prj'),
        fromX: sx + dx * 0.6,
        fromY: 1.25,
        fromZ: sz + dz * 0.6,
        toX: sx + dx * bestDist,
        toY: 1.22,
        toZ: sz + dz * bestDist,
        color: isPlayer ? '#ffd27a' : '#ff6b57',
        shooterId,
        hitKind,
        timestamp: Date.now(),
      });
    }

    // Alert nearby enemies on gunshot noise
    if (isPlayer && this.mode === 'raid') {
      for (const en of this.enemies) {
        if (!en.alive) continue;
        const d = Math.hypot(en.x - sx, en.z - sz);
        if (d <= w.noiseRadius) {
          if (en.alertState === 'patrol') en.alertState = 'suspicious';
          en.investigateX = sx;
          en.investigateZ = sz;
          en.alertTimer = 9;
        }
      }
    }
  }

  public step(dt: number): void {
    this.tick += 1;
    const now = Date.now();
    this.projectiles = this.projectiles.filter((p) => now - p.timestamp < 240);

    if (this.mode === 'raid') {
      this.timeRemainingSec = Math.max(0, this.timeRemainingSec - dt);
      if (this.alarmActive) {
        this.alarmTimerSec -= dt;
        if (this.alarmTimerSec <= 0) this.alarmActive = false;
      }
    }

    const halfW = this.map.width / 2;
    const halfD = this.map.depth / 2;

    // 1. Update Players
    for (const [id, p] of this.players.entries()) {
      if (p.dead || p.extracted) continue;
      const inp = this.inputs.get(id);
      if (!inp) continue;

      if (p.downed) {
        p.downedTimer -= dt;
        p.vx = 0;
        p.vz = 0;
        if (p.downedTimer <= 0) {
          p.dead = true;
          this.pushEvent(`${p.name} не дождался помощи.`, 'danger');
          this.onRaidFinish?.(p.id, false, p, this.safesCrackedThisRaid);
        }
        continue;
      }

      // Flashlight toggle on edge
      const prevF = this.prevFlashlight.get(id) ?? false;
      if (inp.flashlight && !prevF) p.flashlightOn = !p.flashlightOn;
      this.prevFlashlight.set(id, inp.flashlight);

      // Quick heal
      if (inp.useHealSlot !== undefined) {
        this.useMedicalItem(p, inp.useHealSlot);
        inp.useHealSlot = undefined;
      }

      // Slot switch
      if (inp.activeSlot !== p.activeSlot) {
        p.activeSlot = inp.activeSlot;
        p.reloadingTimer = 0;
      }

      const stats = computeOperatorStats(p.equipment);
      const isMoving = Math.abs(inp.moveX) > 0.05 || Math.abs(inp.moveZ) > 0.05;
      p.crouching = inp.crouch;
      p.sprinting = inp.sprint && !inp.crouch && isMoving && p.stamina > 4;

      if (p.sprinting) {
        p.stamina = Math.max(0, p.stamina - 22 * dt);
      } else {
        p.stamina = Math.min(p.maxStamina, p.stamina + 16 * stats.staminaRegenMult * dt);
      }

      const baseSpeed = 5.4 * stats.moveSpeedMult;
      const speed = p.crouching ? baseSpeed * 0.56 : p.sprinting ? baseSpeed * 1.42 : baseSpeed;
      const len = Math.hypot(inp.moveX, inp.moveZ) || 1;
      const nx = isMoving ? (inp.moveX / len) * speed : 0;
      const nz = isMoving ? (inp.moveZ / len) * speed : 0;
      p.vx = nx;
      p.vz = nz;

      const resolved = resolveCircleBoxes(p.x + nx * dt, p.z + nz * dt, 0.42, this.map.boxes, halfW, halfD);
      p.x = resolved.x;
      p.z = resolved.z;

      if (Math.hypot(inp.aimX, inp.aimZ) > 0.01) {
        p.yaw = Math.atan2(inp.aimX, inp.aimZ);
      }

      // Reload & Fire
      const activeWeaponId = this.getActiveWeaponId(p);
      const weaponDef = activeWeaponId ? ITEM_CATALOG[activeWeaponId]?.weapon : undefined;

      if (p.reloadingTimer > 0) {
        p.reloadingTimer -= dt;
        if (p.reloadingTimer <= 0 && weaponDef) {
          const curMag = p.activeSlot === 1 ? p.magAmmo1 : p.magAmmo2;
          const need = Math.max(0, weaponDef.magSize - curMag);
          const loaded = this.mode === 'base' ? need : takeAmmoQty(p.backpack, weaponDef.ammoId, need);
          if (p.activeSlot === 1) p.magAmmo1 += loaded;
          else p.magAmmo2 += loaded;
          p.reloadingTimer = 0;
        }
      } else if (inp.reload && weaponDef) {
        const curMag = p.activeSlot === 1 ? p.magAmmo1 : p.magAmmo2;
        const reserve = this.mode === 'base' ? 99 : getAmmoQty(p.backpack, weaponDef.ammoId);
        if (curMag < weaponDef.magSize && reserve > 0) {
          p.reloadingTimer = weaponDef.reloadSec;
        }
      }

      const cd = Math.max(0, (this.fireCooldowns.get(id) ?? 0) - dt);
      this.fireCooldowns.set(id, cd);
      if (inp.fire && weaponDef && activeWeaponId && p.reloadingTimer <= 0 && cd <= 0 && !p.sprinting) {
        const mag = p.activeSlot === 1 ? p.magAmmo1 : p.magAmmo2;
        if (mag > 0) {
          if (this.mode === 'raid') {
            if (p.activeSlot === 1) p.magAmmo1 -= 1;
            else p.magAmmo2 -= 1;
          }
          this.fireCooldowns.set(id, 60 / weaponDef.rpm);
          this.fireWeapon(id, p.x, p.z, p.yaw, activeWeaponId, true);
        } else {
          // Auto-reload on empty click
          const reserve = this.mode === 'base' ? 99 : getAmmoQty(p.backpack, weaponDef.ammoId);
          if (reserve > 0) p.reloadingTimer = weaponDef.reloadSec;
        }
      }

      // Raid Interactions: Revive downed teammate OR Breach Safe/Container
      p.interactedId = null;
      if (this.mode === 'raid' && inp.interact) {
        // 1) Check downed teammate
        const downedMate = [...this.players.values()].find(
          (o) => o.id !== p.id && o.downed && !o.dead && Math.hypot(o.x - p.x, o.z - p.z) < 2.1
        );
        if (downedMate) {
          p.reviveProgress += dt;
          if (p.reviveProgress >= 2.5) {
            downedMate.downed = false;
            downedMate.hp = 40;
            p.reviveProgress = 0;
            this.pushEvent(`${p.name} поднял напарника ${downedMate.name}!`, 'success');
          }
        } else {
          p.reviveProgress = 0;
          // 2) Nearest container/safe
          let nearest: LootContainerState | null = null;
          let bestD = 2.4;
          for (const c of this.containers) {
            const d = Math.hypot(c.x - p.x, c.z - p.z);
            if (d < bestD) {
              bestD = d;
              nearest = c;
            }
          }
          if (nearest) {
            p.interactedId = nearest.id;
            if (!nearest.breached) {
              const tier = getBreachTier(p.equipment);
              if (tier < nearest.requiredBreachTier) {
                const prevI = this.prevInteract.get(id) ?? false;
                if (!prevI) {
                  this.pushEvent(`Нужен взломщик Ур. ${nearest.requiredBreachTier} для этого сейфа!`, 'warn');
                }
              } else {
                nearest.breachProgress += dt * stats.breachSpeedMult;
                if (nearest.breachProgress >= nearest.breachDurationSec) {
                  nearest.breached = true;
                  nearest.opened = true;
                  this.safesCrackedThisRaid += 1;
                  this.pushEvent(`${p.name} вскрыл сейф (Ур. ${nearest.requiredBreachTier})!`, 'success');
                  if (nearest.alarmed && !this.alarmActive) {
                    this.alarmActive = true;
                    this.alarmTimerSec = 25;
                    this.pushEvent('СРАБОТАЛА СИГНАЛИЗАЦИЯ ХРАНИЛИЩА! Охрана стягивается!', 'danger');
                    for (const en of this.enemies) {
                      if (!en.alive) continue;
                      if (Math.hypot(en.x - nearest.x, en.z - nearest.z) < 42) {
                        en.alertState = 'combat';
                        en.investigateX = nearest.x;
                        en.investigateZ = nearest.z;
                        en.alertTimer = 18;
                      }
                    }
                  }
                }
              }
            }
          }
        }
      } else {
        p.reviveProgress = 0;
      }
      this.prevInteract.set(id, inp.interact);

      // Extraction Zone check
      if (this.mode === 'raid') {
        let inZone = false;
        for (const ext of this.map.extractions) {
          if (Math.hypot(p.x - ext.x, p.z - ext.z) <= ext.radius) {
            inZone = true;
            ext.progressSec += dt;
            if (ext.progressSec >= ext.requiredSec) {
              p.extracted = true;
              this.pushEvent(`${p.name} успешно эвакуировался с добычей!`, 'success');
              this.onRaidFinish?.(p.id, true, p, this.safesCrackedThisRaid);
            }
          }
        }
        if (!inZone) {
          // Gently decay extraction progress if everyone left zone
          for (const ext of this.map.extractions) {
            const anyoneInside = [...this.players.values()].some(
              (pl) => !pl.dead && !pl.extracted && Math.hypot(pl.x - ext.x, pl.z - ext.z) <= ext.radius
            );
            if (!anyoneInside) ext.progressSec = Math.max(0, ext.progressSec - dt * 1.5);
          }
        }
      }
    }

    // 2. Update AI Enemies in Raid
    if (this.mode === 'raid') {
      const activePlayers = [...this.players.values()].filter((pl) => !pl.dead && !pl.downed && !pl.extracted);
      for (const en of this.enemies) {
        if (!en.alive) continue;
        en.fireCooldown = Math.max(0, en.fireCooldown - dt);

        // Find visible target
        let target: SimPlayerState | null = null;
        let bestDist = en.archetype === 'marksman' ? 32 : 22;
        for (const pl of activePlayers) {
          const d = Math.hypot(pl.x - en.x, pl.z - en.z);
          const detectMult = pl.crouching ? 0.65 : pl.sprinting ? 1.25 : 1.0;
          if (d < bestDist * detectMult && hasLineOfSight(en.x, en.z, pl.x, pl.z, this.map.boxes, true)) {
            bestDist = d;
            target = pl;
          }
        }

        if (target) {
          en.alertState = 'combat';
          en.investigateX = target.x;
          en.investigateZ = target.z;
          en.alertTimer = 8;
          const desiredYaw = Math.atan2(target.x - en.x, target.z - en.z);
          en.yaw = desiredYaw;

          // Keep tactical distance
          const preferDist = en.archetype === 'marksman' ? 16 : en.archetype === 'boss' ? 8 : 10;
          if (bestDist > preferDist) {
            const mx = Math.sin(desiredYaw) * en.speed * dt;
            const mz = Math.cos(desiredYaw) * en.speed * dt;
            const res = resolveCircleBoxes(en.x + mx, en.z + mz, 0.42, this.map.boxes, halfW, halfD);
            en.x = res.x;
            en.z = res.z;
          }

          if (en.fireCooldown <= 0) {
            const w = ITEM_CATALOG[en.weaponId]?.weapon;
            const delay = en.archetype === 'boss' ? 0.28 : en.archetype === 'security' ? 0.35 : 0.65;
            en.fireCooldown = delay + Math.random() * 0.25;
            if (w) {
              // Slight inaccuracy so fights feel fair and tactical
              const aimJitter = (Math.random() - 0.5) * 0.16;
              this.fireWeapon(en.id, en.x, en.z, desiredYaw + aimJitter, en.weaponId, false);
            }
          }
        } else if (en.alertState !== 'patrol') {
          en.alertTimer -= dt;
          const dx = en.investigateX - en.x;
          const dz = en.investigateZ - en.z;
          const dist = Math.hypot(dx, dz);
          if (dist > 1.2) {
            en.yaw = Math.atan2(dx, dz);
            const res = resolveCircleBoxes(
              en.x + (dx / dist) * en.speed * 0.85 * dt,
              en.z + (dz / dist) * en.speed * 0.85 * dt,
              0.42,
              this.map.boxes,
              halfW,
              halfD
            );
            en.x = res.x;
            en.z = res.z;
          }
          if (en.alertTimer <= 0) en.alertState = 'patrol';
        } else if (en.patrol.length > 0) {
          const wp = en.patrol[en.patrolIndex % en.patrol.length];
          const dx = wp.x - en.x;
          const dz = wp.z - en.z;
          const dist = Math.hypot(dx, dz);
          if (dist < 1.0) {
            en.patrolIndex = (en.patrolIndex + 1) % en.patrol.length;
          } else {
            en.yaw = Math.atan2(dx, dz);
            const res = resolveCircleBoxes(
              en.x + (dx / dist) * en.speed * 0.55 * dt,
              en.z + (dz / dist) * en.speed * 0.55 * dt,
              0.42,
              this.map.boxes,
              halfW,
              halfD
            );
            en.x = res.x;
            en.z = res.z;
          }
        }
      }

      // Raid timer expiration
      if (this.timeRemainingSec <= 0) {
        for (const p of this.players.values()) {
          if (!p.dead && !p.extracted) {
            p.dead = true;
            this.pushEvent(`${p.name} не успел на эвакуацию (MIA)!`, 'danger');
            this.onRaidFinish?.(p.id, false, p, this.safesCrackedThisRaid);
          }
        }
      }
    }
  }

  public getSnapshot(): RaidSnapshot {
    return {
      tick: this.tick,
      mode: this.mode,
      districtId: this.districtId,
      seed: this.seed,
      timeRemainingSec: this.timeRemainingSec,
      alarmActive: this.alarmActive,
      alarmTimerSec: this.alarmTimerSec,
      players: [...this.players.values()],
      enemies: this.enemies,
      containers: this.containers,
      extractions: this.map.extractions,
      projectiles: this.projectiles,
      events: this.events,
    };
  }
}
