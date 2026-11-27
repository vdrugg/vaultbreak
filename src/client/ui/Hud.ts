import { getAmmoQty, getBreachTier, ITEM_CATALOG } from '../../shared/items';
import { BASE_MODULES, DISTRICTS } from '../../shared/techTree';
import type { BaseModuleId, PlayerProfile, RaidSnapshot, WorldMapData } from '../../shared/types';
import { ICONS } from './SvgIcons';

export interface HudActions {
  onOpenStation: (tab: 'modules' | 'tech' | 'craft' | 'wardrobe' | 'wipe' | 'raids') => void;
  onOpenInventory: () => void;
  onOpenSettings: () => void;
  onExitToMenu: () => void;
}

export class GameHud {
  private root: HTMLElement;
  private minimapCtx: CanvasRenderingContext2D | null = null;
  private hostInfoText = '';

  constructor(private parent: HTMLElement, private actions: HudActions) {
    this.root = document.createElement('div');
    this.root.className = 'hud-root';
    this.root.style.display = 'none';
    this.parent.appendChild(this.root);
  }

  public setHostBanner(ips: string[], port: number): void {
    this.hostInfoText = ips.length ? `LAN ХОСТ: ${ips[0]}:${port}` : `LAN ХОСТ :${port}`;
  }

  public clearHostBanner(): void {
    this.hostInfoText = '';
  }

  public show(v: boolean): void {
    this.root.style.display = v ? 'flex' : 'none';
  }

  public update(
    snap: RaidSnapshot,
    map: WorldMapData,
    localPlayerId: string,
    profile: PlayerProfile,
    fps: number,
    showTelemetry: boolean,
    nearestStation: BaseModuleId | null
  ): void {
    const lp = snap.players.find((p) => p.id === localPlayerId) ?? snap.players[0];
    if (!lp) return;

    const district = DISTRICTS.find((d) => d.id === snap.districtId);
    const mins = Math.floor(snap.timeRemainingSec / 60);
    const secs = Math.floor(snap.timeRemainingSec % 60);
    const timerStr = `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;

    const w1 = lp.equipment.primaryWeapon?.itemId ? ITEM_CATALOG[lp.equipment.primaryWeapon.itemId] : null;
    const w2 = lp.equipment.secondaryWeapon?.itemId ? ITEM_CATALOG[lp.equipment.secondaryWeapon.itemId] : null;
    const res1 = w1?.weapon ? (snap.mode === 'base' ? 999 : getAmmoQty(lp.backpack, w1.weapon.ammoId)) : 0;
    const res2 = w2?.weapon ? (snap.mode === 'base' ? 999 : getAmmoQty(lp.backpack, w2.weapon.ammoId)) : 0;

    // Context prompt (Revive / Safe / Station / Extraction)
    let promptHtml = '';
    if (lp.downed) {
      promptHtml = `<div class="hud-prompt" style="border-color:var(--accent-red);color:#ffb3b3;">ВЫ ТЯЖЕЛО РАНЕНЫ (${Math.ceil(lp.downedTimer)}с) — ждите напарника</div>`;
    } else if (snap.mode === 'base' && nearestStation) {
      promptHtml = `<div class="hud-prompt"><strong>[E]</strong> Открыть: ${BASE_MODULES[nearestStation].name}</div>`;
    } else if (snap.mode === 'raid') {
      const downedMate = snap.players.find((o) => o.id !== lp.id && o.downed && !o.dead && Math.hypot(o.x - lp.x, o.z - lp.z) < 2.2);
      if (downedMate) {
        const pct = Math.round((lp.reviveProgress / 2.5) * 100);
        promptHtml = `<div class="hud-prompt"><strong>[E]</strong> Поднять напарника ${downedMate.name} ${pct > 0 ? `(${pct}%)` : ''}</div>`;
      } else {
        const nearCnt = snap.containers.find((c) => Math.hypot(c.x - lp.x, c.z - lp.z) < 2.4);
        if (nearCnt) {
          if (!nearCnt.breached) {
            const tier = getBreachTier(lp.equipment);
            const pct = Math.round((nearCnt.breachProgress / nearCnt.breachDurationSec) * 100);
            promptHtml = tier < nearCnt.requiredBreachTier
              ? `<div class="hud-prompt" style="border-color:var(--accent-red);">Требуется взломщик Ур.${nearCnt.requiredBreachTier} (у вас Ур.${tier})</div>`
              : `<div class="hud-prompt"><strong>[E]</strong> Взлом сейфа Ур.${nearCnt.requiredBreachTier}${pct > 0 ? ` — ${pct}%` : ''}</div>`;
          } else {
            promptHtml = `<div class="hud-prompt"><strong>[Tab]</strong> Обыскать контейнер (${nearCnt.items.length} предм.)</div>`;
          }
        } else {
          const nearExt = snap.extractions.find((e) => Math.hypot(e.x - lp.x, e.z - lp.z) <= e.radius);
          if (nearExt) {
            const pct = Math.round((nearExt.progressSec / nearExt.requiredSec) * 100);
            promptHtml = `<div class="hud-prompt" style="border-color:var(--accent-green);">Эвакуация «${nearExt.name}»: ${pct}%</div>`;
          }
        }
      }
    }

    const meds = lp.backpack.filter((s) => ITEM_CATALOG[s.itemId]?.category === 'medical');

    this.root.innerHTML = `
      <div class="hud-top">
        <div style="display:flex;flex-direction:column;gap:8px;">
          <div class="hud-pill">
            <strong>${snap.mode === 'base' ? 'БАЗА-БУНКЕР' : district?.name ?? 'РЕЙД'}</strong>
            ${snap.mode === 'raid' ? `<span style="font-family:var(--font-mono);color:var(--accent-amber);">${timerStr}</span>` : `<span style="font-family:var(--font-mono);color:var(--accent-amber);">${profile.rubles.toLocaleString('ru-RU')} ₽</span>`}
            ${this.hostInfoText ? `<span style="font-family:var(--font-mono);color:var(--accent-green);font-size:12px;">${this.hostInfoText}</span>` : ''}
            ${showTelemetry ? `<span style="font-family:var(--font-mono);color:var(--text-muted);font-size:12px;">${fps} FPS</span>` : ''}
          </div>
          ${snap.alarmActive ? `<div class="hud-pill hud-alarm">СИГНАЛИЗАЦИЯ АКТИВНА (${Math.ceil(snap.alarmTimerSec)}с)</div>` : ''}
          <div class="hud-events">
            ${snap.events.slice(-4).map((ev) => `<div class="hud-event-line">${ev.text}</div>`).join('')}
          </div>
        </div>

        <div style="display:flex;flex-direction:column;align-items:flex-end;gap:8px;">
          <div style="display:flex;gap:8px;pointer-events:auto;">
            ${snap.mode === 'base' ? `
              <button class="btn btn-primary btn-sm" data-hud="raids"><span class="icon">${ICONS.map}</span> В рейд</button>
              <button class="btn btn-sm" data-hud="tech"><span class="icon">${ICONS.chip}</span> Изучения</button>
              <button class="btn btn-sm" data-hud="craft">Крафт</button>
              <button class="btn btn-sm" data-hud="wardrobe">Тату</button>
            ` : ''}
            <button class="btn btn-sm" data-hud="inv"><span class="icon">${ICONS.bag}</span> Tab</button>
            <button class="btn btn-sm" data-hud="settings"><span class="icon">${ICONS.sliders}</span></button>
            <button class="btn btn-sm" data-hud="menu"><span class="icon">${ICONS.exit}</span></button>
          </div>
          ${snap.mode === 'raid' ? `<canvas class="hud-minimap" id="hud-minimap-canvas" width="150" height="150"></canvas>` : ''}
        </div>
      </div>

      ${promptHtml}

      <div class="hud-bottom">
        <div class="hud-vitals">
          <div style="display:flex;justify-content:space-between;font-size:12px;">
            <span>Здоровье</span><strong style="font-family:var(--font-mono);">${Math.ceil(lp.hp)} / ${lp.maxHp}</strong>
          </div>
          <div class="bar-wrap"><div class="bar-fill" style="width:${(lp.hp / lp.maxHp) * 100}%;background:var(--accent-red);"></div></div>

          <div style="display:flex;justify-content:space-between;font-size:12px;">
            <span>Броня</span><strong style="font-family:var(--font-mono);">${Math.ceil(lp.armor)} / ${lp.maxArmor}</strong>
          </div>
          <div class="bar-wrap"><div class="bar-fill" style="width:${lp.maxArmor > 0 ? (lp.armor / lp.maxArmor) * 100 : 0}%;background:var(--accent-steel);"></div></div>

          <div style="display:flex;justify-content:space-between;font-size:12px;">
            <span>Выносливость</span><strong style="font-family:var(--font-mono);">${Math.round(lp.stamina)}%</strong>
          </div>
          <div class="bar-wrap"><div class="bar-fill" style="width:${lp.stamina}%;background:var(--accent-amber);"></div></div>

          <div style="display:flex;gap:8px;font-size:11px;color:var(--text-muted);margin-top:2px;">
            <span>[F] Фонарь: ${lp.flashlightOn ? 'ВКЛ' : 'ВЫКЛ'}</span>
            ${meds.slice(0, 2).map((m, i) => `<span>[${4 + i}] ${ITEM_CATALOG[m.itemId]?.shortName}×${m.qty}</span>`).join('')}
          </div>
        </div>

        <div class="hud-weapons">
          <div class="weapon-hud-box ${lp.activeSlot === 1 ? 'active' : ''}">
            <div style="font-size:10px;color:var(--text-muted);">[1] ОСНОВНОЕ</div>
            <div style="font-size:13px;font-weight:700;">${w1 ? w1.shortName : '—'}</div>
            <div style="font-family:var(--font-mono);font-size:16px;color:var(--accent-amber);">${lp.activeSlot === 1 && lp.reloadingTimer > 0 ? 'ПЕРЕЗАРЯДКА...' : `${lp.magAmmo1} / ${res1}`}</div>
          </div>
          <div class="weapon-hud-box ${lp.activeSlot === 2 ? 'active' : ''}">
            <div style="font-size:10px;color:var(--text-muted);">[2] ЗАПАСНОЕ</div>
            <div style="font-size:13px;font-weight:700;">${w2 ? w2.shortName : '—'}</div>
            <div style="font-family:var(--font-mono);font-size:16px;color:var(--accent-amber);">${lp.activeSlot === 2 && lp.reloadingTimer > 0 ? 'ПЕРЕЗАРЯДКА...' : `${lp.magAmmo2} / ${res2}`}</div>
          </div>
        </div>
      </div>
    `;

    this.root.querySelector('[data-hud="raids"]')?.addEventListener('click', () => this.actions.onOpenStation('raids'));
    this.root.querySelector('[data-hud="tech"]')?.addEventListener('click', () => this.actions.onOpenStation('tech'));
    this.root.querySelector('[data-hud="craft"]')?.addEventListener('click', () => this.actions.onOpenStation('craft'));
    this.root.querySelector('[data-hud="wardrobe"]')?.addEventListener('click', () => this.actions.onOpenStation('wardrobe'));
    this.root.querySelector('[data-hud="inv"]')?.addEventListener('click', () => this.actions.onOpenInventory());
    this.root.querySelector('[data-hud="settings"]')?.addEventListener('click', () => this.actions.onOpenSettings());
    this.root.querySelector('[data-hud="menu"]')?.addEventListener('click', () => this.actions.onExitToMenu());

    if (snap.mode === 'raid') {
      const canvas = this.root.querySelector('#hud-minimap-canvas') as HTMLCanvasElement | null;
      if (canvas) {
        this.minimapCtx = canvas.getContext('2d');
        this.drawMinimap(snap, map, lp.id);
      }
    }
  }

  private drawMinimap(snap: RaidSnapshot, map: WorldMapData, localId: string): void {
    const ctx = this.minimapCtx;
    if (!ctx) return;
    const size = 150;
    const scaleX = size / map.width;
    const scaleZ = size / map.depth;
    const toX = (x: number) => (x + map.width / 2) * scaleX;
    const toY = (z: number) => (z + map.depth / 2) * scaleZ;

    ctx.clearRect(0, 0, size, size);
    ctx.fillStyle = '#0c1117';
    ctx.fillRect(0, 0, size, size);

    ctx.fillStyle = '#2d3745';
    for (const b of map.boxes) {
      ctx.fillRect(toX(b.x - b.w / 2), toY(b.z - b.d / 2), Math.max(2, b.w * scaleX), Math.max(2, b.d * scaleZ));
    }

    for (const c of snap.containers) {
      if (c.requiredBreachTier === 0) continue;
      ctx.fillStyle = c.breached ? '#45b872' : '#e58e26';
      ctx.fillRect(toX(c.x) - 2, toY(c.z) - 2, 4, 4);
    }

    for (const ext of snap.extractions) {
      ctx.strokeStyle = '#45b872';
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.arc(toX(ext.x), toY(ext.z), ext.radius * scaleX, 0, Math.PI * 2);
      ctx.stroke();
    }

    for (const p of snap.players) {
      if (p.dead || p.extracted) continue;
      ctx.fillStyle = p.id === localId ? '#ffffff' : '#58b4c9';
      ctx.beginPath();
      ctx.arc(toX(p.x), toY(p.z), 3.2, 0, Math.PI * 2);
      ctx.fill();
    }
  }
}
