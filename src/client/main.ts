import './styles.css';
import * as THREE from 'three';
import { buildHideoutMap } from '../shared/mapGen';
import { BASE_MODULES } from '../shared/techTree';
import type {
  BaseModuleId,
  PlayerProfile,
  RaidSnapshot,
  SimPlayerInput,
  WorldMapData,
} from '../shared/types';
import { SoundEngine } from './audio/SoundEngine';
import { applyRaidOutcomeToProfile, GameNetClient, getElectronBridge } from './net/NetClient';
import { WorldRenderer } from './render/WorldRenderer';
import { ProfileStore } from './save/ProfileStore';
import { SettingsManager } from './settings/SettingsManager';
import { BaseStationsModal, type BaseModalTab } from './ui/BaseStationsModal';
import { GameHud } from './ui/Hud';
import { InventoryModal } from './ui/InventoryModal';
import { LanLobbyModal } from './ui/LanLobbyModal';
import { MainMenu } from './ui/MainMenu';
import { SettingsModal } from './ui/SettingsModal';

class VaultbreakApp {
  private viewport = document.getElementById('viewport-3d')!;
  private uiLayer = document.getElementById('ui-layer')!;

  private settingsMgr = new SettingsManager();
  private sound = new SoundEngine(this.settingsMgr.get().audio);
  private profileStore = new ProfileStore();
  private renderer: WorldRenderer;
  private net: GameNetClient;

  private profile!: PlayerProfile;
  private screen: 'menu' | 'base' | 'raid' = 'menu';
  private localPlayerId = 'local_1';
  private currentMap: WorldMapData = buildHideoutMap();
  private latestSnapshot: RaidSnapshot | null = null;

  private keysDown = new Set<string>();
  private mouseFire = false;
  private mouseWorld = new THREE.Vector3(0, 0, -1);
  private aimDir = { x: 0, z: -1 };
  private activeWeaponSlot: 1 | 2 = 1;
  private quickHealPending: number | undefined = undefined;
  private prevAlarm = false;
  private prevProjIds = new Set<string>();
  private stepTimer = 0;

  private hud: GameHud;
  private menu: MainMenu;
  private settingsModal: SettingsModal;
  private inventoryModal: InventoryModal;
  private baseModal: BaseStationsModal;
  private lanModal: LanLobbyModal;
  private resultBanner: HTMLElement | null = null;

  private fpsCounter = 60;
  private frameAccum = 0;
  private frameCount = 0;
  private lastRenderTime = performance.now();

  constructor() {
    this.renderer = new WorldRenderer(this.viewport, this.settingsMgr.get().graphics);
    this.settingsMgr.subscribe((all) => {
      this.renderer.applyGraphicsSettings(all.graphics);
      this.sound.updateSettings(all.audio);
      if (this.screen === 'menu' && this.profile) {
        this.syncMenuDiorama();
      } else if (this.latestSnapshot) {
        this.renderer.syncSnapshot(this.latestSnapshot, this.localPlayerId, all.gameplay.showLaserSight);
      }
    });

    this.settingsModal = new SettingsModal(this.settingsMgr, () => this.sound.playUiClick());
    this.inventoryModal = new InventoryModal(
      () => this.persistAndSyncProfile(),
      (cid, uid) => this.net.takeLoot(cid, uid),
      (cid) => this.net.takeAllLoot(cid),
      (from, uid) => this.net.swapEquipInRaid(from, uid),
      () => this.sound.playUiClick()
    );
    this.baseModal = new BaseStationsModal(
      () => this.persistAndSyncProfile(),
      (districtId) => {
        this.clearInputs();
        this.net.startRaid(districtId);
      },
      () => this.sound.playUiClick()
    );
    this.lanModal = new LanLobbyModal(
      (wsUrl, ips, port) => {
        this.hud.setHostBanner(ips, port);
        this.net.connectLan(wsUrl, this.profile);
      },
      (wsUrl) => {
        this.hud.clearHostBanner();
        this.net.connectLan(wsUrl, this.profile);
      },
      () => this.sound.playUiClick()
    );

    this.hud = new GameHud(this.uiLayer, {
      onOpenStation: (tab) => this.openBaseStation(tab),
      onOpenInventory: () => this.toggleInventory(),
      onOpenSettings: () => {
        this.clearInputs();
        this.settingsModal.open(this.uiLayer);
      },
      onExitToMenu: () => this.returnToMainMenu(),
    });

    this.menu = new MainMenu(this.uiLayer, {
      onPlaySolo: () => {
        this.sound.playUiClick();
        this.sound.startAmbient();
        this.hud.clearHostBanner();
        this.net.startSolo(this.profile);
      },
      onOpenLan: () => {
        this.sound.playUiClick();
        this.sound.startAmbient();
        this.lanModal.open(this.uiLayer, this.profile.callsign);
      },
      onOpenWardrobe: () => {
        this.sound.playUiClick();
        this.baseModal.open(this.uiLayer, this.profile, 'wardrobe', () => {
          this.menu.show(this.profile);
          this.syncMenuDiorama();
        });
      },
      onOpenSettings: () => {
        this.sound.playUiClick();
        this.settingsModal.open(this.uiLayer);
      },
      onQuit: () => {
        this.sound.playUiClick();
        const bridge = getElectronBridge();
        if (bridge?.quitApp) void bridge.quitApp();
        else window.close();
      },
    });

    this.net = new GameNetClient({
      onWelcome: (pid, map, mode) => {
        this.localPlayerId = pid;
        this.currentMap = map;
        this.screen = mode;
        this.menu.hide();
        this.hud.show(true);
        this.renderer.buildWorld(map, mode);
        if (mode === 'base') this.renderer.syncBaseModulesVisuals(this.profile.baseLevels);
      },
      onWorldChange: (map, mode) => {
        this.currentMap = map;
        this.screen = mode;
        this.closeAllModals();
        this.clearInputs();
        this.renderer.buildWorld(map, mode);
        if (mode === 'base') this.renderer.syncBaseModulesVisuals(this.profile.baseLevels);
      },
      onSnapshot: (snap) => {
        this.latestSnapshot = snap;
        this.handleSnapshotAudio(snap);
        this.renderer.syncSnapshot(snap, this.localPlayerId, this.settingsMgr.get().gameplay.showLaserSight);
      },
      onRaidResult: (res) => {
        if (res.playerId !== this.localPlayerId) return;
        applyRaidOutcomeToProfile(this.profile, res.extracted, res.backpack, res.safeBox, res.kills, res.safesCracked);
        void this.profileStore.save(this.profile);
        this.showRaidSummary(res.extracted, res.kills, res.safesCracked, res.backpack.length);
      },
      onError: (msg) => {
        alert(msg);
      },
      onDisconnect: () => {
        if (this.screen !== 'menu') {
          this.returnToMainMenu();
        }
      },
    });
  }

  public async init(): Promise<void> {
    this.profile = await this.profileStore.load(this.settingsMgr.get().gameplay.playerName);
    this.bindEvents();
    this.syncMenuDiorama();
    this.menu.show(this.profile);

    // Expose safe debug hook for screenshot capture script
    (window as unknown as Record<string, unknown>).__VAULTBREAK_APP__ = this;

    requestAnimationFrame((t) => this.loop(t));
  }

  private syncMenuDiorama(): void {
    this.currentMap = buildHideoutMap();
    this.screen = 'menu';
    this.renderer.buildWorld(this.currentMap, 'menu');
    this.renderer.syncBaseModulesVisuals(this.profile.baseLevels);
    const fakeSnap: RaidSnapshot = {
      tick: 0,
      mode: 'base',
      districtId: 'hideout',
      seed: 1,
      timeRemainingSec: 9999,
      alarmActive: false,
      alarmTimerSec: 0,
      players: [
        {
          id: 'menu_op',
          name: this.profile.callsign,
          isHost: true,
          x: 0.82,
          z: 0.35,
          vx: 0,
          vz: 0,
          yaw: -0.45,
          hp: 100,
          maxHp: 100,
          armor: 40,
          maxArmor: 40,
          stamina: 100,
          maxStamina: 100,
          downed: false,
          downedTimer: 0,
          extracted: false,
          dead: false,
          activeSlot: 1,
          magAmmo1: 15,
          magAmmo2: 0,
          reloadingTimer: 0,
          flashlightOn: true,
          crouching: false,
          sprinting: false,
          interactedId: null,
          reviveProgress: 0,
          kills: 0,
          customization: this.profile.customization,
          equipment: this.profile.equipment,
          backpack: this.profile.backpack,
          safeBox: this.profile.safeBox,
        },
      ],
      enemies: [],
      containers: [],
      extractions: [],
      projectiles: [],
      events: [],
    };
    this.latestSnapshot = fakeSnap;
    this.renderer.syncSnapshot(fakeSnap, 'menu_op', false);
  }

  private persistAndSyncProfile(): void {
    void this.profileStore.save(this.profile);
    if (this.screen === 'base') {
      this.renderer.syncBaseModulesVisuals(this.profile.baseLevels);
      this.net.syncProfile(this.profile);
    } else if (this.screen === 'menu') {
      this.syncMenuDiorama();
    }
  }

  private clearInputs(): void {
    this.keysDown.clear();
    this.mouseFire = false;
  }

  private closeAllModals(): void {
    this.settingsModal.close();
    this.inventoryModal.close();
    this.baseModal.close();
    this.lanModal.close();
  }

  private hasOpenModal(): boolean {
    return this.settingsModal.isOpen() || this.inventoryModal.isOpen() || this.baseModal.isOpen() || this.lanModal.isOpen() || this.resultBanner !== null;
  }

  private returnToMainMenu(): void {
    this.closeAllModals();
    this.resultBanner?.remove();
    this.resultBanner = null;
    this.clearInputs();
    this.net.disconnect();
    const bridge = getElectronBridge();
    if (bridge?.stopLanServer) void bridge.stopLanServer();
    this.hud.show(false);
    this.syncMenuDiorama();
    this.menu.show(this.profile);
  }

  private getNearestBaseStation(): BaseModuleId | null {
    if (this.screen !== 'base' || !this.latestSnapshot) return null;
    const lp = this.latestSnapshot.players.find((p) => p.id === this.localPlayerId);
    if (!lp) return null;
    let best: BaseModuleId | null = null;
    let bestD = 3.1;
    for (const mod of Object.values(BASE_MODULES)) {
      const d = Math.hypot(mod.position.x - lp.x, mod.position.z - lp.z);
      if (d < bestD) {
        bestD = d;
        best = mod.id;
      }
    }
    return best;
  }

  private openBaseStation(tab: BaseModalTab): void {
    this.clearInputs();
    this.baseModal.open(this.uiLayer, this.profile, tab, () => {
      this.clearInputs();
    });
  }

  private toggleInventory(): void {
    if (this.screen === 'menu') return;
    if (this.inventoryModal.isOpen()) {
      this.inventoryModal.close();
      return;
    }
    this.clearInputs();
    let nearCnt = null;
    if (this.screen === 'raid' && this.latestSnapshot) {
      const lp = this.latestSnapshot.players.find((p) => p.id === this.localPlayerId);
      if (lp) {
        nearCnt = this.latestSnapshot.containers.find((c) => c.breached && Math.hypot(c.x - lp.x, c.z - lp.z) < 2.6) ?? null;
      }
    }
    this.inventoryModal.open(this.uiLayer, this.screen === 'raid' ? 'raid' : 'base', this.profile, this.latestSnapshot, nearCnt, () => {
      this.clearInputs();
    });
  }

  private showRaidSummary(extracted: boolean, kills: number, safes: number, itemsCount: number): void {
    this.clearInputs();
    this.closeAllModals();
    const overlay = document.createElement('div');
    overlay.className = 'modal-backdrop';
    this.resultBanner = overlay;
    overlay.innerHTML = `
      <div class="modal-window" style="width:min(540px,92vw);">
        <div class="modal-header">
          <div class="modal-title" style="color:${extracted ? 'var(--accent-green)' : 'var(--accent-red)'};">
            ${extracted ? 'ЭВАКУАЦИЯ УСПЕШНА' : 'ПОТЕРЯН В РЕЙДЕ'}
          </div>
        </div>
        <div class="modal-body" style="display:flex;flex-direction:column;gap:12px;">
          <p style="margin:0;color:var(--text-muted);font-size:13px;">
            ${extracted
              ? 'Весь вынесенный лут перенесён в схрон базы. Можно разбирать трофеи или прокачивать модули.'
              : 'Содержимое рюкзака утрачено, но вещи в защищённом кейсе спасены.'}
          </p>
          <div class="menu-profile-card">
            <div class="stat-cell"><span class="stat-label">Уничтожено</span><span class="stat-val">${kills}</span></div>
            <div class="stat-cell"><span class="stat-label">Вскрыто сейфов</span><span class="stat-val">${safes}</span></div>
            <div class="stat-cell"><span class="stat-label">В рюкзаке</span><span class="stat-val">${itemsCount} шт.</span></div>
          </div>
          <button class="btn btn-primary" id="raid-res-back">Вернуться на базу</button>
        </div>
      </div>
    `;
    overlay.querySelector('#raid-res-back')?.addEventListener('click', () => {
      this.sound.playUiClick();
      overlay.remove();
      this.resultBanner = null;
      this.net.returnBase();
    });
    this.uiLayer.appendChild(overlay);
  }

  private handleSnapshotAudio(snap: RaidSnapshot): void {
    if (snap.alarmActive && !this.prevAlarm) {
      this.sound.playAlarmSiren();
    }
    this.prevAlarm = snap.alarmActive;

    for (const pr of snap.projectiles) {
      if (this.prevProjIds.has(pr.id)) continue;
      this.prevProjIds.add(pr.id);
      if (this.prevProjIds.size > 300) {
        const first = this.prevProjIds.values().next().value;
        if (first) this.prevProjIds.delete(first);
      }
      const lp = snap.players.find((p) => p.id === this.localPlayerId);
      const dist = lp ? Math.hypot(pr.fromX - lp.x, pr.fromZ - lp.z) : 0;
      const atten = Math.max(0.15, 1 - dist / 45);
      const wId = pr.shooterId === this.localPlayerId && lp
        ? (lp.activeSlot === 1 ? lp.equipment.primaryWeapon?.itemId : lp.equipment.secondaryWeapon?.itemId) ?? 'wpn_korsar9'
        : 'wpn_ak105';
      this.sound.playGunshot(wId, atten);
    }
  }

  private bindEvents(): void {
    window.addEventListener('resize', () => this.renderer.resize());
    window.addEventListener('blur', () => this.clearInputs());

    window.addEventListener('keydown', (e) => {
      if (e.code === 'Tab' && this.screen !== 'menu') {
        e.preventDefault();
        this.toggleInventory();
        return;
      }
      if (e.code === 'Escape' && this.screen !== 'menu') {
        if (this.hasOpenModal()) {
          this.closeAllModals();
        } else {
          this.clearInputs();
          this.settingsModal.open(this.uiLayer);
        }
        return;
      }
      if (this.hasOpenModal()) return;

      this.keysDown.add(e.code);

      if (e.code === 'Digit1') this.activeWeaponSlot = 1;
      else if (e.code === 'Digit2') this.activeWeaponSlot = 2;
      else if (e.code === 'Digit4') this.quickHealPending = 0;
      else if (e.code === 'Digit5') this.quickHealPending = 1;
      else if (e.code === 'Digit6') this.quickHealPending = 2;
      else if (e.code === 'KeyE' && this.screen === 'base') {
        const st = this.getNearestBaseStation();
        if (st) {
          const tabMap: Record<BaseModuleId, BaseModalTab> = {
            stash: 'modules',
            armory: 'craft',
            decryption_lab: 'tech',
            atelier: 'craft',
            medbay: 'craft',
            range: 'raids',
          };
          this.openBaseStation(tabMap[st]);
        }
      }
    });

    window.addEventListener('keyup', (e) => {
      this.keysDown.delete(e.code);
    });

    const raycaster = new THREE.Raycaster();
    const groundPlane = new THREE.Plane(new THREE.Vector3(0, 1, 0), -1.1);
    const ndc = new THREE.Vector2();

    window.addEventListener('mousemove', (e) => {
      const rect = this.viewport.getBoundingClientRect();
      ndc.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
      ndc.y = -((e.clientY - rect.top) / rect.height) * 2 + 1;
      raycaster.setFromCamera(ndc, this.renderer.camera);
      raycaster.ray.intersectPlane(groundPlane, this.mouseWorld);
    });

    this.viewport.addEventListener('mousedown', (e) => {
      if (e.button === 0 && !this.hasOpenModal() && this.screen !== 'menu') {
        this.mouseFire = true;
      }
    });
    window.addEventListener('mouseup', (e) => {
      if (e.button === 0) this.mouseFire = false;
    });
  }

  private pushPlayerInput(dt: number): void {
    if (this.screen === 'menu' || !this.net.isConnected()) return;
    if (this.hasOpenModal()) {
      this.net.sendInput({
        moveX: 0,
        moveZ: 0,
        aimX: this.aimDir.x,
        aimZ: this.aimDir.z,
        sprint: false,
        crouch: false,
        fire: false,
        reload: false,
        interact: false,
        flashlight: false,
        activeSlot: this.activeWeaponSlot,
      });
      return;
    }

    const moveX = (this.keysDown.has('KeyD') ? 1 : 0) - (this.keysDown.has('KeyA') ? 1 : 0);
    const moveZ = (this.keysDown.has('KeyS') ? 1 : 0) - (this.keysDown.has('KeyW') ? 1 : 0);

    const lp = this.latestSnapshot?.players.find((p) => p.id === this.localPlayerId);
    if (lp) {
      const dx = this.mouseWorld.x - lp.x;
      const dz = this.mouseWorld.z - lp.z;
      const len = Math.hypot(dx, dz) || 1;
      this.aimDir = { x: dx / len, z: dz / len };

      if (Math.hypot(lp.vx, lp.vz) > 0.5) {
        this.stepTimer -= dt;
        if (this.stepTimer <= 0) {
          this.sound.playFootstep(lp.sprinting);
          this.stepTimer = lp.sprinting ? 0.28 : 0.42;
        }
      }
    }

    const inp: SimPlayerInput = {
      moveX,
      moveZ,
      aimX: this.aimDir.x,
      aimZ: this.aimDir.z,
      sprint: this.keysDown.has('ShiftLeft') || this.keysDown.has('ShiftRight'),
      crouch: this.keysDown.has('KeyC') || this.keysDown.has('ControlLeft'),
      fire: this.mouseFire,
      reload: this.keysDown.has('KeyR'),
      interact: this.keysDown.has('KeyE'),
      flashlight: this.keysDown.has('KeyF'),
      activeSlot: this.activeWeaponSlot,
      useHealSlot: this.quickHealPending,
    };
    this.quickHealPending = undefined;
    this.net.sendInput(inp);
  }

  private loop(now: number): void {
    requestAnimationFrame((t) => this.loop(t));

    const limit = this.settingsMgr.get().graphics.fpsLimit;
    const minDelta = limit > 0 ? 1000 / limit : 0;
    const elapsedMs = now - this.lastRenderTime;
    if (minDelta > 0 && elapsedMs < minDelta - 1) return;

    this.lastRenderTime = now;
    const dt = Math.min(0.05, elapsedMs / 1000);

    this.frameAccum += elapsedMs;
    this.frameCount += 1;
    if (this.frameAccum >= 500) {
      this.fpsCounter = Math.round((this.frameCount * 1000) / this.frameAccum);
      this.frameAccum = 0;
      this.frameCount = 0;
    }

    this.pushPlayerInput(dt);
    this.renderer.renderFrame(
      dt,
      now / 1000,
      this.latestSnapshot,
      this.screen === 'menu' ? 'menu_op' : this.localPlayerId,
      this.screen,
      this.aimDir
    );

    if (this.screen !== 'menu' && this.latestSnapshot) {
      this.hud.update(
        this.latestSnapshot,
        this.currentMap,
        this.localPlayerId,
        this.profile,
        this.fpsCounter,
        this.settingsMgr.get().graphics.showTelemetry,
        this.getNearestBaseStation()
      );
    }
  }
}

const app = new VaultbreakApp();
void app.init();
