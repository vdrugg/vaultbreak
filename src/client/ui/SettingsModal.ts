import type { GraphicsPresetId } from '../../shared/types';
import { getElectronBridge } from '../net/NetClient';
import { SettingsManager } from '../settings/SettingsManager';
import { ICONS } from './SvgIcons';

export class SettingsModal {
  private el: HTMLElement | null = null;
  private activeTab: 'graphics' | 'audio' | 'controls' = 'graphics';

  constructor(private settingsMgr: SettingsManager, private onUiClick: () => void) {}

  public open(parent: HTMLElement, onClose?: () => void): void {
    this.close();
    const backdrop = document.createElement('div');
    backdrop.className = 'modal-backdrop';
    this.el = backdrop;

    const render = () => {
      const s = this.settingsMgr.get();
      const g = s.graphics;
      const a = s.audio;
      const gp = s.gameplay;

      backdrop.innerHTML = `
        <div class="modal-window">
          <div class="modal-header">
            <div class="modal-title"><span class="icon">${ICONS.sliders}</span> Настройки игры</div>
            <button class="btn btn-sm" data-act="close"><span class="icon">${ICONS.close}</span></button>
          </div>
          <div class="modal-tabs">
            <button class="tab-btn ${this.activeTab === 'graphics' ? 'active' : ''}" data-tab="graphics">Графика и Оптимизация</button>
            <button class="tab-btn ${this.activeTab === 'audio' ? 'active' : ''}" data-tab="audio">Звук и Геймплей</button>
            <button class="tab-btn ${this.activeTab === 'controls' ? 'active' : ''}" data-tab="controls">Управление</button>
          </div>
          <div class="modal-body">
            ${this.activeTab === 'graphics' ? `
              <div class="preset-bar">
                ${([
                  ['low', 'Минимальные', 'Для слабых ПК: масштаб 65%, без теней и постобработки'],
                  ['medium', 'Средние', 'Баланс: тени 512px, FXAA, мягкий свет и дождь'],
                  ['high', 'Высокие', 'Чёткий PBR: тени 1024px, отражения, Bloom, 100% масштаб'],
                  ['ultra', 'Ультра', 'Максимум: 115% рендер, тени 2048px, SMAA, все эффекты'],
                ] as Array<[Exclude<GraphicsPresetId, 'custom'>, string, string]>).map(([id, title, desc]) => `
                  <button class="preset-card ${g.preset === id ? 'active' : ''}" data-preset="${id}">
                    <div class="preset-card-title">${title}</div>
                    <div class="preset-card-desc">${desc}</div>
                  </button>
                `).join('')}
              </div>

              <div class="settings-grid">
                <div class="setting-row">
                  <div class="setting-info">
                    <div class="setting-name">Масштаб разрешения рендера</div>
                    <div class="setting-hint">Снижение до 50–75% сильно повышает FPS (${Math.round(g.renderScale * 100)}%)</div>
                  </div>
                  <input type="range" class="ui-range" min="0.5" max="1.25" step="0.05" value="${g.renderScale}" data-g="renderScale">
                </div>

                <div class="setting-row">
                  <div class="setting-info">
                    <div class="setting-name">Качество теней (PCF)</div>
                    <div class="setting-hint">Динамические тени от фонарей и зданий</div>
                  </div>
                  <select class="ui-select" data-g="shadows">
                    <option value="off" ${g.shadows === 'off' ? 'selected' : ''}>Выкл (Макс. FPS)</option>
                    <option value="low" ${g.shadows === 'low' ? 'selected' : ''}>Низкие (512px)</option>
                    <option value="medium" ${g.shadows === 'medium' ? 'selected' : ''}>Средние (1024px)</option>
                    <option value="high" ${g.shadows === 'high' ? 'selected' : ''}>Высокие (2048px)</option>
                  </select>
                </div>

                <div class="setting-row">
                  <div class="setting-info">
                    <div class="setting-name">Сглаживание (Anti-Aliasing)</div>
                    <div class="setting-hint">Убирает лесенки на краях 3D-геометрии</div>
                  </div>
                  <select class="ui-select" data-g="antiAliasing">
                    <option value="off" ${g.antiAliasing === 'off' ? 'selected' : ''}>Выкл</option>
                    <option value="fxaa" ${g.antiAliasing === 'fxaa' ? 'selected' : ''}>FXAA (Быстрое)</option>
                    <option value="smaa" ${g.antiAliasing === 'smaa' ? 'selected' : ''}>SMAA (Чёткое)</option>
                  </select>
                </div>

                <div class="setting-row">
                  <div class="setting-info">
                    <div class="setting-name">Детализация PBR-текстур</div>
                    <div class="setting-hint">Разрешение карт шероховатости и рельефа</div>
                  </div>
                  <select class="ui-select" data-g="textureDetail">
                    <option value="low" ${g.textureDetail === 'low' ? 'selected' : ''}>Низкие (128px)</option>
                    <option value="medium" ${g.textureDetail === 'medium' ? 'selected' : ''}>Средние (256px)</option>
                    <option value="high" ${g.textureDetail === 'high' ? 'selected' : ''}>Высокие (512px)</option>
                  </select>
                </div>

                <div class="setting-row">
                  <div class="setting-info">
                    <div class="setting-name">Свечение фонарей и искр (Bloom)</div>
                    <div class="setting-hint">Реалистичные ореолы прожекторов и вспышек</div>
                  </div>
                  <input type="checkbox" ${g.bloom ? 'checked' : ''} data-gb="bloom">
                </div>

                <div class="setting-row">
                  <div class="setting-info">
                    <div class="setting-name">Мокрые отражения на асфальте и мраморе</div>
                    <div class="setting-hint">Зеркальный отблеск ночного света на лужах</div>
                  </div>
                  <input type="checkbox" ${g.reflections ? 'checked' : ''} data-gb="reflections">
                </div>

                <div class="setting-row">
                  <div class="setting-info">
                    <div class="setting-name">Плотность гильз и частиц</div>
                    <div class="setting-hint">Физические 3D-гильзы и искры</div>
                  </div>
                  <select class="ui-select" data-g="particles">
                    <option value="low" ${g.particles === 'low' ? 'selected' : ''}>Минимум</option>
                    <option value="medium" ${g.particles === 'medium' ? 'selected' : ''}>Средне</option>
                    <option value="high" ${g.particles === 'high' ? 'selected' : ''}>Максимум</option>
                  </select>
                </div>

                <div class="setting-row">
                  <div class="setting-info">
                    <div class="setting-name">Погода (дождь и туман)</div>
                    <div class="setting-hint">Динамические осадки в ночных районах</div>
                  </div>
                  <input type="checkbox" ${g.weatherEffects ? 'checked' : ''} data-gb="weatherEffects">
                </div>

                <div class="setting-row">
                  <div class="setting-info">
                    <div class="setting-name">Лимит кадров (FPS Cap)</div>
                    <div class="setting-hint">Экономия батареи ноутбука или безлимит</div>
                  </div>
                  <select class="ui-select" data-gnum="fpsLimit">
                    <option value="0" ${g.fpsLimit === 0 ? 'selected' : ''}>Без ограничений</option>
                    <option value="30" ${g.fpsLimit === 30 ? 'selected' : ''}>30 FPS</option>
                    <option value="60" ${g.fpsLimit === 60 ? 'selected' : ''}>60 FPS</option>
                    <option value="120" ${g.fpsLimit === 120 ? 'selected' : ''}>120 FPS</option>
                    <option value="144" ${g.fpsLimit === 144 ? 'selected' : ''}>144 FPS</option>
                  </select>
                </div>

                <div class="setting-row">
                  <div class="setting-info">
                    <div class="setting-name">Телеметрия FPS и Полноэкранный режим</div>
                    <div class="setting-hint">Счётчик кадров в углу экрана</div>
                  </div>
                  <div style="display:flex;gap:10px;align-items:center;">
                    <label style="font-size:12px;"><input type="checkbox" ${g.showTelemetry ? 'checked' : ''} data-gb="showTelemetry"> FPS</label>
                    <button class="btn btn-sm" data-act="fullscreen">${g.fullscreen ? 'Оконный' : 'Полный экран'}</button>
                  </div>
                </div>
              </div>
            ` : this.activeTab === 'audio' ? `
              <div class="settings-grid">
                <div class="setting-row">
                  <div class="setting-info"><div class="setting-name">Общая громкость (${Math.round(a.masterVolume * 100)}%)</div></div>
                  <input type="range" class="ui-range" min="0" max="1" step="0.05" value="${a.masterVolume}" data-a="masterVolume">
                </div>
                <div class="setting-row">
                  <div class="setting-info"><div class="setting-name">Выстрелы, шаги и сирена (${Math.round(a.sfxVolume * 100)}%)</div></div>
                  <input type="range" class="ui-range" min="0" max="1" step="0.05" value="${a.sfxVolume}" data-a="sfxVolume">
                </div>
                <div class="setting-row">
                  <div class="setting-info"><div class="setting-name">Фон бункера и дождя (${Math.round(a.ambientVolume * 100)}%)</div></div>
                  <input type="range" class="ui-range" min="0" max="1" step="0.05" value="${a.ambientVolume}" data-a="ambientVolume">
                </div>
                <div class="setting-row">
                  <div class="setting-info"><div class="setting-name">Звуки интерфейса (${Math.round(a.uiVolume * 100)}%)</div></div>
                  <input type="range" class="ui-range" min="0" max="1" step="0.05" value="${a.uiVolume}" data-a="uiVolume">
                </div>
                <div class="setting-row">
                  <div class="setting-info"><div class="setting-name">Тактический лазерный целеуказатель</div><div class="setting-hint">Красный луч от ствола к прицелу</div></div>
                  <input type="checkbox" ${gp.showLaserSight ? 'checked' : ''} data-gpb="showLaserSight">
                </div>
                <div class="setting-row">
                  <div class="setting-info"><div class="setting-name">Тряска камеры от стрельбы (${Math.round(gp.cameraShake * 100)}%)</div></div>
                  <input type="range" class="ui-range" min="0" max="1" step="0.1" value="${gp.cameraShake}" data-gp="cameraShake">
                </div>
              </div>
            ` : `
              <div class="settings-grid">
                ${[
                  ['W A S D', 'Перемещение оперативника по базе и району'],
                  ['Мышь / ЛКМ', 'Прицеливание и огонь'],
                  ['Shift / C', 'Спринт / Тихий шаг (уменьшает радиус обнаружения)'],
                  ['1 / 2', 'Основное оружие / Запасной ствол'],
                  ['R / F', 'Перезарядка / Тактический фонарь'],
                  ['E (Удерживать)', 'Обыск, взлом сейфов, подъём напарника, станции базы'],
                  ['Tab', 'Инвентарь, экипировка, баффы одежды и 3D-превью'],
                  ['4 / 5 / 6', 'Быстрое использование бинта / IFAK / Адреналина'],
                ].map(([k, d]) => `
                  <div class="setting-row">
                    <div class="setting-name">${d}</div>
                    <span style="font-family:var(--font-mono);color:var(--accent-amber);font-weight:700;">${k}</span>
                  </div>
                `).join('')}
              </div>
            `}
          </div>
          <div class="modal-footer">
            <button class="btn btn-sm" data-act="reset">Сбросить по умолчанию</button>
            <button class="btn btn-primary btn-sm" data-act="close">Готово</button>
          </div>
        </div>
      `;

      backdrop.querySelectorAll('[data-tab]').forEach((btn) =>
        btn.addEventListener('click', () => {
          this.onUiClick();
          this.activeTab = btn.getAttribute('data-tab') as typeof this.activeTab;
          render();
        })
      );

      backdrop.querySelectorAll('[data-preset]').forEach((btn) =>
        btn.addEventListener('click', () => {
          this.onUiClick();
          const pid = btn.getAttribute('data-preset') as Exclude<GraphicsPresetId, 'custom'>;
          this.settingsMgr.applyPreset(pid);
          render();
        })
      );

      backdrop.querySelectorAll('[data-g]').forEach((el) =>
        el.addEventListener('change', () => {
          const key = el.getAttribute('data-g')!;
          const val = el instanceof HTMLInputElement ? parseFloat(el.value) : (el as HTMLSelectElement).value;
          this.settingsMgr.updateGraphics({ [key]: val });
          render();
        })
      );

      backdrop.querySelectorAll('[data-gnum]').forEach((el) =>
        el.addEventListener('change', () => {
          const key = el.getAttribute('data-gnum')!;
          const val = parseInt((el as HTMLSelectElement).value, 10);
          this.settingsMgr.updateGraphics({ [key]: val });
          render();
        })
      );

      backdrop.querySelectorAll('[data-gb]').forEach((el) =>
        el.addEventListener('change', () => {
          const key = el.getAttribute('data-gb')!;
          this.settingsMgr.updateGraphics({ [key]: (el as HTMLInputElement).checked });
          render();
        })
      );

      backdrop.querySelectorAll('[data-a]').forEach((el) =>
        el.addEventListener('input', () => {
          const key = el.getAttribute('data-a')!;
          this.settingsMgr.updateAudio({ [key]: parseFloat((el as HTMLInputElement).value) });
        })
      );

      backdrop.querySelectorAll('[data-gp]').forEach((el) =>
        el.addEventListener('input', () => {
          const key = el.getAttribute('data-gp')!;
          this.settingsMgr.updateGameplay({ [key]: parseFloat((el as HTMLInputElement).value) });
        })
      );

      backdrop.querySelectorAll('[data-gpb]').forEach((el) =>
        el.addEventListener('change', () => {
          const key = el.getAttribute('data-gpb')!;
          this.settingsMgr.updateGameplay({ [key]: (el as HTMLInputElement).checked });
        })
      );

      backdrop.querySelectorAll('[data-act="fullscreen"]').forEach((el) =>
        el.addEventListener('click', async () => {
          const next = !this.settingsMgr.get().graphics.fullscreen;
          this.settingsMgr.updateGraphics({ fullscreen: next, preset: this.settingsMgr.get().graphics.preset });
          const bridge = getElectronBridge();
          if (bridge?.toggleFullscreen) {
            await bridge.toggleFullscreen(next);
          } else if (document.fullscreenElement) {
            await document.exitFullscreen();
          } else {
            await document.documentElement.requestFullscreen().catch(() => {});
          }
          render();
        })
      );

      backdrop.querySelector('[data-act="reset"]')?.addEventListener('click', () => {
        this.onUiClick();
        this.settingsMgr.resetAll();
        render();
      });

      backdrop.querySelectorAll('[data-act="close"]').forEach((b) =>
        b.addEventListener('click', () => {
          this.onUiClick();
          this.close();
          onClose?.();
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

  public isOpen(): boolean {
    return this.el !== null;
  }
}
