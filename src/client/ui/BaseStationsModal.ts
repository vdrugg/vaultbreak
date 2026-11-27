import {
  countItemInContainers,
  getBreachTier,
  ITEM_CATALOG,
  TATTOO_CATALOG,
  WEAPON_SKIN_CATALOG,
} from '../../shared/items';
import {
  BASE_MODULES,
  canTriggerPrestigeWipe,
  CRAFT_RECIPES,
  craftItem,
  DISTRICTS,
  executePrestigeWipe,
  TECH_TREE,
  unlockTechNode,
  upgradeBaseModule,
} from '../../shared/techTree';
import type { BaseModuleId, PlayerProfile } from '../../shared/types';
import { ICONS } from './SvgIcons';

export type BaseModalTab = 'modules' | 'tech' | 'craft' | 'wardrobe' | 'wipe' | 'raids';

export class BaseStationsModal {
  private el: HTMLElement | null = null;
  private activeTab: BaseModalTab = 'modules';
  private toast = '';

  constructor(
    private onSaveProfile: () => void,
    private onStartRaid: (districtId: string) => void,
    private onUiClick: () => void
  ) {}

  public isOpen(): boolean {
    return this.el !== null;
  }

  public open(parent: HTMLElement, profile: PlayerProfile, initialTab: BaseModalTab, onClose: () => void): void {
    this.close();
    this.activeTab = initialTab;
    this.toast = '';
    const backdrop = document.createElement('div');
    backdrop.className = 'modal-backdrop';
    this.el = backdrop;

    const formatMaterials = (mats: Record<string, number>) => {
      const entries = Object.entries(mats);
      if (entries.length === 0) return 'Без материалов';
      return entries
        .map(([id, need]) => {
          const have = countItemInContainers(profile, id);
          const name = ITEM_CATALOG[id]?.shortName ?? id;
          const color = have >= need ? 'var(--accent-green)' : 'var(--accent-red)';
          return `<span style="color:${color}">${name} ${have}/${need}</span>`;
        })
        .join(' · ');
    };

    const render = () => {
      const breachTier = getBreachTier(profile.equipment);
      const wipeCheck = canTriggerPrestigeWipe(profile);

      backdrop.innerHTML = `
        <div class="modal-window">
          <div class="modal-header">
            <div class="modal-title"><span class="icon">${ICONS.wrench}</span> Командный центр базы</div>
            <div style="display:flex;align-items:center;gap:14px;">
              <span style="font-family:var(--font-mono);color:var(--accent-amber);font-weight:700;">${profile.rubles.toLocaleString('ru-RU')} ₽</span>
              <button class="btn btn-sm" data-act="close"><span class="icon">${ICONS.close}</span></button>
            </div>
          </div>
          <div class="modal-tabs">
            <button class="tab-btn ${this.activeTab === 'modules' ? 'active' : ''}" data-tab="modules">Модули базы</button>
            <button class="tab-btn ${this.activeTab === 'tech' ? 'active' : ''}" data-tab="tech">Изучения</button>
            <button class="tab-btn ${this.activeTab === 'craft' ? 'active' : ''}" data-tab="craft">Верстак / Крафт</button>
            <button class="tab-btn ${this.activeTab === 'wardrobe' ? 'active' : ''}" data-tab="wardrobe">Кастомизация и Тату</button>
            <button class="tab-btn ${this.activeTab === 'wipe' ? 'active' : ''}" data-tab="wipe">Вайп (Престиж)</button>
            <button class="tab-btn ${this.activeTab === 'raids' ? 'active' : ''}" data-tab="raids">Карта рейдов</button>
          </div>
          <div class="modal-body">
            ${this.toast ? `<div style="margin-bottom:12px;padding:9px 14px;background:rgba(229,142,38,0.14);border-left:3px solid var(--accent-amber);font-size:13px;">${this.toast}</div>` : ''}

            ${this.activeTab === 'modules' ? `
              <div class="settings-grid">
                ${(Object.values(BASE_MODULES)).map((mod) => {
                  const lv = profile.baseLevels[mod.id] ?? 1;
                  const next = mod.upgradeCosts.find((c) => c.level === lv + 1);
                  return `
                    <div class="tech-node-card">
                      <div style="display:flex;justify-content:space-between;align-items:center;">
                        <strong>${mod.name}</strong>
                        <span style="font-family:var(--font-mono);color:var(--accent-amber);">Ур. ${lv} / ${mod.maxLevel}</span>
                      </div>
                      <div style="font-size:12px;color:var(--text-muted);">${mod.description}</div>
                      ${next ? `
                        <div style="font-size:12px;color:var(--text-main);margin-top:4px;">Улучшение до Ур.${next.level}: ${next.bonusText}</div>
                        <div style="font-size:11px;color:var(--text-muted);">${next.rub.toLocaleString('ru-RU')} ₽ · ${formatMaterials(next.materials)}</div>
                        <button class="btn btn-primary btn-sm" style="margin-top:6px;" data-upgrade="${mod.id}">Улучшить модуль</button>
                      ` : `<div style="font-size:12px;color:var(--accent-green);font-weight:700;">Максимальный уровень</div>`}
                    </div>
                  `;
                }).join('')}
              </div>
            ` : this.activeTab === 'tech' ? `
              <div class="tech-grid">
                ${([
                  ['breaching', 'Взлом и Сейфы'],
                  ['weapons', 'Вооружение'],
                  ['gear', 'Броня и Разгрузки'],
                  ['base', 'Медицина и Выход'],
                ] as const).map(([branch, title]) => `
                  <div class="tech-branch-col">
                    <strong style="font-size:12px;text-transform:uppercase;color:var(--accent-amber);">${title}</strong>
                    ${TECH_TREE.filter((n) => n.branch === branch).map((node) => {
                      const unlocked = profile.unlockedTechs.includes(node.id);
                      const prereqsOk = node.prereqs.every((p) => profile.unlockedTechs.includes(p));
                      return `
                        <div class="tech-node-card ${unlocked ? 'unlocked' : ''}">
                          <div style="display:flex;justify-content:space-between;font-size:12px;">
                            <strong>${node.name}</strong>
                            <span style="font-family:var(--font-mono);">T${node.tier}</span>
                          </div>
                          <div style="font-size:11px;color:var(--text-muted);">${node.description}</div>
                          ${!unlocked ? `
                            <div style="font-size:11px;">${node.costRub.toLocaleString('ru-RU')} ₽ · ${formatMaterials(node.materials)}</div>
                            <button class="btn btn-sm ${prereqsOk ? 'btn-primary' : ''}" ${prereqsOk ? '' : 'disabled'} data-tech="${node.id}">Изучить</button>
                          ` : `<div style="font-size:11px;color:var(--accent-green);font-weight:700;">Изучено</div>`}
                        </div>
                      `;
                    }).join('')}
                  </div>
                `).join('')}
              </div>
            ` : this.activeTab === 'craft' ? `
              <div class="item-grid" style="grid-template-columns:repeat(auto-fill,minmax(240px,1fr));gap:10px;">
                ${CRAFT_RECIPES.map((rec) => {
                  const def = ITEM_CATALOG[rec.outputItemId];
                  const stLv = profile.baseLevels[rec.station] ?? 1;
                  const techOk = !rec.requiredTech || profile.unlockedTechs.includes(rec.requiredTech);
                  const lvOk = stLv >= rec.requiredStationLevel;
                  const can = techOk && lvOk;
                  return `
                    <div class="tech-node-card">
                      <div style="display:flex;justify-content:space-between;align-items:center;">
                        <strong>${def?.shortName ?? rec.outputItemId} ×${rec.outputQty}</strong>
                        <span style="font-size:11px;color:var(--text-muted);">${BASE_MODULES[rec.station].shortTitle} Ур.${rec.requiredStationLevel}</span>
                      </div>
                      <div style="font-size:11px;color:var(--text-muted);">${def?.description ?? ''}</div>
                      <div style="font-size:11px;">${rec.costRub.toLocaleString('ru-RU')} ₽ · ${formatMaterials(rec.materials)}</div>
                      ${!techOk ? `<div style="font-size:11px;color:var(--accent-red);">Требуется изучение технологии</div>` : ''}
                      <button class="btn btn-sm ${can ? 'btn-primary' : ''}" ${can ? '' : 'disabled'} data-craft="${rec.id}">Скрафтить в схрон</button>
                    </div>
                  `;
                }).join('')}
              </div>
            ` : this.activeTab === 'wardrobe' ? `
              <div class="settings-grid">
                <div class="tech-node-card">
                  <strong>Позывной оперативника и Внешность</strong>
                  <div class="setting-row" style="margin-top:8px;">
                    <span>Позывной</span>
                    <input class="ui-input" id="custom-callsign" value="${profile.callsign}" maxlength="18">
                  </div>
                  <div class="setting-row">
                    <span>Маска / Забрало</span>
                    <select class="ui-select" id="custom-headgear">
                      <option value="default" ${profile.customization.headgearStyle === 'default' ? 'selected' : ''}>Открытое / по шлему</option>
                      <option value="balaclava" ${profile.customization.headgearStyle === 'balaclava' ? 'selected' : ''}>Тактическая балаклава</option>
                      <option value="visor" ${profile.customization.headgearStyle === 'visor' ? 'selected' : ''}>Броневизор</option>
                      <option value="skullmask" ${profile.customization.headgearStyle === 'skullmask' ? 'selected' : ''}>Маска «Череп»</option>
                    </select>
                  </div>
                  <div class="setting-row">
                    <span>Акцент нашивок и экипировки</span>
                    <select class="ui-select" id="custom-accent">
                      <option value="#e58e26" ${profile.customization.outfitAccent === '#e58e26' ? 'selected' : ''}>Янтарный (Тактика)</option>
                      <option value="#5b8c5a" ${profile.customization.outfitAccent === '#5b8c5a' ? 'selected' : ''}>Оливковый (Разведка)</option>
                      <option value="#5e87ad" ${profile.customization.outfitAccent === '#5e87ad' ? 'selected' : ''}>Холодная сталь</option>
                      <option value="#c94040" ${profile.customization.outfitAccent === '#c94040' ? 'selected' : ''}>Алый (Синдикат)</option>
                    </select>
                  </div>
                </div>

                <div class="tech-node-card">
                  <strong>Татуировки и Раскраски оружия (включая Престиж за Вайпы)</strong>
                  <div style="font-size:12px;color:var(--text-muted);margin-bottom:6px;">Татуировки видны на руках 3D-оперативника в бою и меню.</div>
                  ${TATTOO_CATALOG.map((t) => {
                    const unlocked = profile.prestigeRank >= t.requiredPrestige;
                    const active = profile.customization.tattooId === t.id;
                    return `
                      <div class="equip-slot" style="margin-bottom:4px;">
                        <div>
                          <div class="equip-slot-val">${t.name}</div>
                          <div class="equip-slot-label">${t.description}</div>
                        </div>
                        <button class="btn btn-sm ${active ? 'btn-primary' : ''}" ${unlocked ? '' : 'disabled'} data-tat="${t.id}">${active ? 'Выбрано' : unlocked ? 'Нанести' : `Вайп ${t.requiredPrestige}`}</button>
                      </div>
                    `;
                  }).join('')}
                  <div style="font-size:12px;color:var(--text-muted);margin:10px 0 6px;">Скины на оружие:</div>
                  ${WEAPON_SKIN_CATALOG.map((sk) => {
                    const unlocked = profile.prestigeRank >= sk.requiredPrestige;
                    const active = profile.customization.weaponSkinId === sk.id;
                    return `
                      <div class="equip-slot" style="margin-bottom:4px;">
                        <div>
                          <div class="equip-slot-val">${sk.name}</div>
                          <div class="equip-slot-label">${sk.description}</div>
                        </div>
                        <button class="btn btn-sm ${active ? 'btn-primary' : ''}" ${unlocked ? '' : 'disabled'} data-skin="${sk.id}">${active ? 'Активен' : unlocked ? 'Выбрать' : `Вайп ${sk.requiredPrestige}`}</button>
                      </div>
                    `;
                  }).join('')}
                </div>
              </div>
            ` : this.activeTab === 'wipe' ? `
              <div class="tech-node-card" style="max-width:740px;margin:0 auto;padding:20px;gap:12px;">
                <div style="display:flex;align-items:center;gap:10px;font-size:18px;font-weight:800;color:var(--accent-amber);">
                  <span class="icon">${ICONS.prestige}</span> ВАЙП СЕЗОНА: «ФЕДЕРАЛЬНАЯ ЗАЧИСТКА» (Ранг Престижа: ${profile.prestigeRank})
                </div>
                <p style="margin:0;font-size:13px;line-height:1.5;color:var(--text-muted);">
                  Сбрасывает базу до 1-го уровня, обнуляет схрон, рубли и дерево технологий, оставляя лишь стартовое снаряжение.
                  Взамен вы получаете <strong>постоянный +1 Ранг Престижа</strong> (+2% скорости, +5% скорости взлома, +3% к цене сбыта за каждый ранг)
                  и навсегда разблокируете <strong>эксклюзивные Татуировки и Скины оружия</strong>!
                </p>
                <div style="padding:12px;background:#0e1319;border:1px solid var(--border-dim);font-size:13px;">
                  Следующая награда за Вайп #${profile.prestigeRank + 1}:
                  <strong>${TATTOO_CATALOG.find((t) => t.requiredPrestige === profile.prestigeRank + 1)?.name ?? 'Бонус Престижа +1'}</strong>
                  и <strong>${WEAPON_SKIN_CATALOG.find((s) => s.requiredPrestige === profile.prestigeRank + 1)?.name ?? 'Усиление контрактов'}</strong>.
                </div>
                ${wipeCheck.ok
                  ? `<button class="btn btn-danger" data-act="do_wipe">ПОДТВЕРДИТЬ ВАЙП И ПОЛУЧИТЬ ПРЕСТИЖ</button>`
                  : `<div style="color:var(--accent-red);font-size:13px;">${wipeCheck.reason}</div>`}
              </div>
            ` : `
              <div style="margin-bottom:10px;font-size:13px;color:var(--text-muted);">
                Ваш текущий уровень взломщика: <strong style="color:var(--accent-amber);">Ур. ${breachTier}</strong>. Каждый запуск генерирует новую планировку зданий, лут и патрули.
              </div>
              <div class="district-grid">
                ${DISTRICTS.map((d) => `
                  <div class="district-card">
                    <div class="district-art" style="background-image:linear-gradient(180deg, rgba(9,12,16,0.15) 0%, rgba(9,12,16,0.9) 100%), url('${d.artPath}');">
                      <span class="district-badge">${d.code} · ${d.difficultyLabel}</span>
                    </div>
                    <div class="district-body">
                      <strong style="font-size:15px;">${d.name}</strong>
                      <div style="font-size:12px;color:var(--text-muted);flex:1;">${d.description}</div>
                      <div style="font-size:11px;font-family:var(--font-mono);color:var(--accent-steel);">
                        Лут: ×${d.lootMultiplier.toFixed(1)} · Сейфы до Ур.${Math.max(...d.safeTiers)} · Врагов: ${d.enemyCount}${d.hasBoss ? ' + БОСС' : ''}
                      </div>
                      <button class="btn btn-primary btn-sm" data-raid="${d.id}">Выйти на рейд</button>
                    </div>
                  </div>
                `).join('')}
              </div>
            `}
          </div>
        </div>
      `;

      backdrop.querySelectorAll('[data-tab]').forEach((b) =>
        b.addEventListener('click', () => {
          this.onUiClick();
          this.activeTab = b.getAttribute('data-tab') as BaseModalTab;
          this.toast = '';
          render();
        })
      );

      backdrop.querySelectorAll('[data-upgrade]').forEach((b) =>
        b.addEventListener('click', () => {
          this.onUiClick();
          const res = upgradeBaseModule(profile, b.getAttribute('data-upgrade') as BaseModuleId);
          this.toast = res.ok ? 'Модуль базы успешно улучшен!' : res.error ?? 'Ошибка';
          if (res.ok) this.onSaveProfile();
          render();
        })
      );

      backdrop.querySelectorAll('[data-tech]').forEach((b) =>
        b.addEventListener('click', () => {
          this.onUiClick();
          const res = unlockTechNode(profile, b.getAttribute('data-tech')!);
          this.toast = res.ok ? 'Технология изучена!' : res.error ?? 'Ошибка';
          if (res.ok) this.onSaveProfile();
          render();
        })
      );

      backdrop.querySelectorAll('[data-craft]').forEach((b) =>
        b.addEventListener('click', () => {
          this.onUiClick();
          const res = craftItem(profile, b.getAttribute('data-craft')!);
          this.toast = res.ok ? 'Предмет собран и отправлен в схрон!' : res.error ?? 'Ошибка';
          if (res.ok) this.onSaveProfile();
          render();
        })
      );

      backdrop.querySelector('#custom-callsign')?.addEventListener('change', (e) => {
        profile.callsign = (e.target as HTMLInputElement).value.trim() || 'Оперативник';
        this.onSaveProfile();
      });
      backdrop.querySelector('#custom-headgear')?.addEventListener('change', (e) => {
        profile.customization.headgearStyle = (e.target as HTMLSelectElement).value as PlayerProfile['customization']['headgearStyle'];
        this.onSaveProfile();
      });
      backdrop.querySelector('#custom-accent')?.addEventListener('change', (e) => {
        profile.customization.outfitAccent = (e.target as HTMLSelectElement).value;
        this.onSaveProfile();
      });

      backdrop.querySelectorAll('[data-tat]').forEach((b) =>
        b.addEventListener('click', () => {
          this.onUiClick();
          profile.customization.tattooId = b.getAttribute('data-tat')!;
          this.onSaveProfile();
          render();
        })
      );
      backdrop.querySelectorAll('[data-skin]').forEach((b) =>
        b.addEventListener('click', () => {
          this.onUiClick();
          profile.customization.weaponSkinId = b.getAttribute('data-skin')!;
          this.onSaveProfile();
          render();
        })
      );

      backdrop.querySelector('[data-act="do_wipe"]')?.addEventListener('click', () => {
        this.onUiClick();
        const res = executePrestigeWipe(profile);
        this.toast = res.ok
          ? `Вайп выполнен! Новый ранг Престижа: ${res.newPrestige}. Награды: ${res.unlockedRewards.join(', ')}`
          : res.error ?? 'Недоступно';
        if (res.ok) this.onSaveProfile();
        render();
      });

      backdrop.querySelectorAll('[data-raid]').forEach((b) =>
        b.addEventListener('click', () => {
          this.onUiClick();
          const did = b.getAttribute('data-raid')!;
          this.close();
          onClose();
          this.onStartRaid(did);
        })
      );

      backdrop.querySelectorAll('[data-act="close"]').forEach((b) =>
        b.addEventListener('click', () => {
          this.onUiClick();
          this.close();
          onClose();
        })
      );
    };

    render();
    parent.appendChild(backdrop);
  }

  public close(): void {
    if (this.el) {
      this.el.remove();
      this.el = null;
    }
  }
}
