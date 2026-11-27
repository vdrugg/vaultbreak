import {
  addItemToStash,
  computeOperatorStats,
  ITEM_CATALOG,
} from '../../shared/items';
import { getItemSellPrice, getStashCapacity } from '../../shared/techTree';
import type {
  EquipSlotId,
  ItemStack,
  LootContainerState,
  PlayerProfile,
  RaidSnapshot,
} from '../../shared/types';
import { CharacterTurntable } from '../render/WorldRenderer';
import { ICONS } from './SvgIcons';

const SLOT_LABELS: Array<[EquipSlotId, string]> = [
  ['primaryWeapon', 'Основной ствол [1]'],
  ['secondaryWeapon', 'Запасной ствол [2]'],
  ['head', 'Голова / Шлем'],
  ['torso', 'Куртка / Верх'],
  ['armor', 'Бронежилет'],
  ['legs', 'Штаны'],
  ['boots', 'Обувь'],
  ['backpack', 'Рюкзак'],
  ['breacher', 'Устройство взлома'],
];

export class InventoryModal {
  private el: HTMLElement | null = null;
  private turntable: CharacterTurntable | null = null;
  private rafId = 0;

  constructor(
    private onSaveProfile: () => void,
    private onTakeRaidItem: (containerId: string, uid: string) => void,
    private onTakeAllRaid: (containerId: string) => void,
    private onSwapRaidEquip: (from: 'backpack' | 'safeBox', uid: string) => void,
    private onUiClick: () => void
  ) {}

  public isOpen(): boolean {
    return this.el !== null;
  }

  public open(
    parent: HTMLElement,
    mode: 'base' | 'raid',
    profile: PlayerProfile,
    snapshot: RaidSnapshot | null,
    nearbyContainer: LootContainerState | null,
    onClose: () => void
  ): void {
    this.close();
    const backdrop = document.createElement('div');
    backdrop.className = 'modal-backdrop';
    this.el = backdrop;

    const getActiveEquip = () => {
      if (mode === 'raid' && snapshot) {
        const lp = snapshot.players[0];
        if (lp) return { equip: lp.equipment, backpack: lp.backpack, safeBox: lp.safeBox, custom: lp.customization };
      }
      return { equip: profile.equipment, backpack: profile.backpack, safeBox: profile.safeBox, custom: profile.customization };
    };

    const render = () => {
      const { equip, backpack, safeBox, custom } = getActiveEquip();
      const stats = computeOperatorStats(equip, profile.prestigeRank, profile.baseLevels.medbay);
      const stashCap = getStashCapacity(profile);

      const renderItemCard = (stack: ItemStack, area: 'backpack' | 'safeBox' | 'stash' | 'container') => {
        const def = ITEM_CATALOG[stack.itemId];
        if (!def) return '';
        const equippable = ['weapon', 'head', 'torso', 'armor', 'legs', 'boots', 'backpack', 'breacher'].includes(def.category);
        const sellPrice = getItemSellPrice(profile, stack.itemId);
        return `
          <div class="item-card" style="border-left-color:${def.colorHex}">
            <div class="item-card-head">
              <span>${def.shortName}</span>
              <span style="font-family:var(--font-mono);color:var(--accent-amber);">×${stack.qty}</span>
            </div>
            <div class="item-card-meta">${def.description.slice(0, 62)}...</div>
            <div class="item-card-actions">
              ${area === 'container' && nearbyContainer ? `
                <button class="btn btn-primary btn-sm" data-take="${stack.uid}">Взять</button>
              ` : ''}
              ${equippable && area !== 'container' ? `
                <button class="btn btn-sm" data-equip="${area}:${stack.uid}">Надеть</button>
              ` : ''}
              ${mode === 'base' && area === 'backpack' ? `
                <button class="btn btn-sm" data-move="bp_to_stash:${stack.uid}">В схрон</button>
              ` : ''}
              ${mode === 'base' && area === 'stash' ? `
                <button class="btn btn-sm" data-move="stash_to_bp:${stack.uid}">В рейд</button>
                <button class="btn btn-sm" data-sell="${stack.uid}">+${sellPrice} ₽</button>
              ` : ''}
              ${area === 'backpack' ? `
                <button class="btn btn-sm" data-move="bp_to_safe:${stack.uid}">В кейс</button>
              ` : ''}
              ${area === 'safeBox' ? `
                <button class="btn btn-sm" data-move="safe_to_bp:${stack.uid}">В рюкзак</button>
              ` : ''}
            </div>
          </div>
        `;
      };

      backdrop.innerHTML = `
        <div class="modal-window">
          <div class="modal-header">
            <div class="modal-title"><span class="icon">${ICONS.bag}</span> Инвентарь и Снаряжение — ${profile.callsign}</div>
            <div style="display:flex;align-items:center;gap:14px;">
              <span style="font-family:var(--font-mono);color:var(--accent-amber);font-weight:700;">${profile.rubles.toLocaleString('ru-RU')} ₽</span>
              <button class="btn btn-sm" data-act="close"><span class="icon">${ICONS.close}</span></button>
            </div>
          </div>
          <div class="modal-body">
            <div class="inv-layout">
              <div class="turntable-box">
                <div class="turntable-canvas-wrap" id="inv-turntable-mount"></div>
                <div class="turntable-stats">
                  <div>Броня: <b>${stats.armor}</b></div>
                  <div>Скорость: <b>${Math.round(stats.moveSpeedMult * 100)}%</b></div>
                  <div>Шум шага: <b>${Math.round(stats.noiseMult * 100)}%</b></div>
                  <div>Взлом: <b>${Math.round(stats.breachSpeedMult * 100)}%</b></div>
                  <div>Мест рюкзака: <b>${backpack.length}/${stats.backpackSlots}</b></div>
                  <div>Престиж: <b>Ранг ${profile.prestigeRank}</b></div>
                </div>
              </div>

              <div class="equip-col">
                <div style="font-size:12px;color:var(--text-muted);text-transform:uppercase;font-weight:700;margin-bottom:2px;">Слоты экипировки</div>
                ${SLOT_LABELS.map(([slotId, label]) => {
                  const st = equip[slotId];
                  const def = st ? ITEM_CATALOG[st.itemId] : null;
                  return `
                    <div class="equip-slot">
                      <div>
                        <div class="equip-slot-label">${label}</div>
                        <div class="equip-slot-val">${def ? def.shortName : '— Пусто —'}</div>
                      </div>
                      ${st && mode === 'base' ? `<button class="btn btn-sm" data-unequip="${slotId}">Снять</button>` : ''}
                    </div>
                  `;
                }).join('')}
              </div>

              <div style="display:flex;flex-direction:column;gap:14px;overflow-y:auto;max-height:68vh;">
                ${nearbyContainer && mode === 'raid' ? `
                  <div>
                    <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:8px;">
                      <strong style="color:var(--accent-amber);text-transform:uppercase;font-size:12px;">Обыск контейнера (${nearbyContainer.items.length})</strong>
                      <button class="btn btn-primary btn-sm" data-act="take_all">Забрать всё</button>
                    </div>
                    <div class="item-grid">
                      ${nearbyContainer.items.length ? nearbyContainer.items.map((s) => renderItemCard(s, 'container')).join('') : '<div style="color:var(--text-muted);font-size:12px;">Пусто</div>'}
                    </div>
                  </div>
                ` : ''}

                <div>
                  <strong style="text-transform:uppercase;font-size:12px;color:var(--text-muted);">Рюкзак (${backpack.length}/${stats.backpackSlots})</strong>
                  <div class="item-grid" style="margin-top:6px;">
                    ${backpack.length ? backpack.map((s) => renderItemCard(s, 'backpack')).join('') : '<div style="color:var(--text-muted);font-size:12px;">Рюкзак пуст</div>'}
                  </div>
                </div>

                <div>
                  <strong style="text-transform:uppercase;font-size:12px;color:var(--accent-green);">Защищённый кейс (${safeBox.length}/4) — не теряется при смерти</strong>
                  <div class="item-grid" style="margin-top:6px;">
                    ${safeBox.length ? safeBox.map((s) => renderItemCard(s, 'safeBox')).join('') : '<div style="color:var(--text-muted);font-size:12px;">Кейс пуст</div>'}
                  </div>
                </div>

                ${mode === 'base' ? `
                  <div>
                    <strong style="text-transform:uppercase;font-size:12px;color:var(--accent-steel);">Схрон базы (${profile.stash.length}/${stashCap})</strong>
                    <div class="item-grid" style="margin-top:6px;">
                      ${profile.stash.length ? profile.stash.map((s) => renderItemCard(s, 'stash')).join('') : '<div style="color:var(--text-muted);font-size:12px;">Схрон пуст</div>'}
                    </div>
                  </div>
                ` : ''}
              </div>
            </div>
          </div>
        </div>
      `;

      // Mount 3D turntable
      const mount = backdrop.querySelector('#inv-turntable-mount') as HTMLElement | null;
      if (mount) {
        this.turntable?.dispose();
        this.turntable = new CharacterTurntable(mount);
      }

      backdrop.querySelectorAll('[data-act="close"]').forEach((b) =>
        b.addEventListener('click', () => {
          this.onUiClick();
          this.close();
          onClose();
        })
      );

      backdrop.querySelector('[data-act="take_all"]')?.addEventListener('click', () => {
        if (!nearbyContainer) return;
        this.onUiClick();
        this.onTakeAllRaid(nearbyContainer.id);
        setTimeout(render, 60);
      });

      backdrop.querySelectorAll('[data-take]').forEach((b) =>
        b.addEventListener('click', () => {
          if (!nearbyContainer) return;
          this.onUiClick();
          this.onTakeRaidItem(nearbyContainer.id, b.getAttribute('data-take')!);
          setTimeout(render, 60);
        })
      );

      backdrop.querySelectorAll('[data-equip]').forEach((b) =>
        b.addEventListener('click', () => {
          this.onUiClick();
          const [area, uid] = b.getAttribute('data-equip')!.split(':') as ['backpack' | 'safeBox' | 'stash', string];
          if (mode === 'raid' && (area === 'backpack' || area === 'safeBox')) {
            this.onSwapRaidEquip(area, uid);
            setTimeout(render, 60);
            return;
          }
          const list = area === 'backpack' ? profile.backpack : area === 'safeBox' ? profile.safeBox : profile.stash;
          const idx = list.findIndex((i) => i.uid === uid);
          if (idx === -1) return;
          const stack = list[idx];
          const def = ITEM_CATALOG[stack.itemId];
          if (!def) return;
          const slot: EquipSlotId | null =
            def.category === 'weapon' ? (profile.equipment.primaryWeapon ? 'secondaryWeapon' : 'primaryWeapon') :
            ['head', 'torso', 'armor', 'legs', 'boots', 'backpack', 'breacher'].includes(def.category) ? (def.category as EquipSlotId) : null;
          if (!slot) return;
          const prev = profile.equipment[slot];
          profile.equipment[slot] = stack;
          list.splice(idx, 1);
          if (prev) list.push(prev);
          this.onSaveProfile();
          render();
        })
      );

      backdrop.querySelectorAll('[data-unequip]').forEach((b) =>
        b.addEventListener('click', () => {
          this.onUiClick();
          const slot = b.getAttribute('data-unequip') as EquipSlotId;
          const st = profile.equipment[slot];
          if (!st) return;
          profile.equipment[slot] = null;
          profile.stash.push(st);
          this.onSaveProfile();
          render();
        })
      );

      backdrop.querySelectorAll('[data-sell]').forEach((b) =>
        b.addEventListener('click', () => {
          this.onUiClick();
          const uid = b.getAttribute('data-sell')!;
          const idx = profile.stash.findIndex((s) => s.uid === uid);
          if (idx === -1) return;
          const s = profile.stash[idx];
          const price = getItemSellPrice(profile, s.itemId) * s.qty;
          profile.rubles += price;
          profile.stash.splice(idx, 1);
          this.onSaveProfile();
          render();
        })
      );

      backdrop.querySelectorAll('[data-move]').forEach((b) =>
        b.addEventListener('click', () => {
          this.onUiClick();
          const [action, uid] = b.getAttribute('data-move')!.split(':');
          const moveBetween = (from: ItemStack[], to: ItemStack[], limit: number) => {
            if (to.length >= limit) return;
            const i = from.findIndex((x) => x.uid === uid);
            if (i === -1) return;
            const [item] = from.splice(i, 1);
            if (to === profile.stash) addItemToStash(to, item.itemId, item.qty);
            else to.push(item);
          };
          if (action === 'bp_to_stash') moveBetween(backpack, profile.stash, stashCap);
          else if (action === 'stash_to_bp') moveBetween(profile.stash, backpack, stats.backpackSlots);
          else if (action === 'bp_to_safe') moveBetween(backpack, safeBox, 4);
          else if (action === 'safe_to_bp') moveBetween(safeBox, backpack, stats.backpackSlots);
          this.onSaveProfile();
          render();
        })
      );
    };

    render();
    parent.appendChild(backdrop);

    let last = performance.now();
    const tick = (now: number) => {
      if (!this.el) return;
      const dt = Math.min(0.05, (now - last) / 1000);
      last = now;
      const { equip, custom } = getActiveEquip();
      this.turntable?.update(equip, custom, dt, now / 1000);
      this.rafId = requestAnimationFrame(tick);
    };
    this.rafId = requestAnimationFrame(tick);
  }

  public close(): void {
    cancelAnimationFrame(this.rafId);
    this.turntable?.dispose();
    this.turntable = null;
    if (this.el) {
      this.el.remove();
      this.el = null;
    }
  }
}
