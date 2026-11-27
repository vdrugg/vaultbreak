import type { PlayerProfile } from '../../shared/types';
import { ICONS } from './SvgIcons';

export interface MainMenuCallbacks {
  onPlaySolo: () => void;
  onOpenLan: () => void;
  onOpenWardrobe: () => void;
  onOpenSettings: () => void;
  onQuit: () => void;
}

export class MainMenu {
  private el: HTMLElement | null = null;

  constructor(private parent: HTMLElement, private cb: MainMenuCallbacks) {}

  public show(profile: PlayerProfile): void {
    this.hide();
    const root = document.createElement('div');
    root.className = 'main-menu';
    this.el = root;

    root.innerHTML = `
      <div class="menu-rail">
        <div class="brand-header">
          <div class="brand-tag">ТАКТИЧЕСКИЙ ЭКСТРАКШЕН · 3D КООП</div>
          <h1 class="brand-title">VAULTBREAK</h1>
          <p class="brand-sub">Укрепляй базу-бункер, изучай дешифраторы и выноси сейфы с напарником по локальной сети.</p>
        </div>

        <div class="menu-nav">
          <button class="btn btn-primary" data-m="solo"><span class="icon">${ICONS.crosshair}</span> Войти на базу (Соло)</button>
          <button class="btn" data-m="lan"><span class="icon">${ICONS.wifi}</span> Мультиплеер по одной сети (LAN)</button>
          <button class="btn" data-m="wardrobe"><span class="icon">${ICONS.prestige}</span> Внешность, Тату и Скины</button>
          <button class="btn" data-m="settings"><span class="icon">${ICONS.sliders}</span> Настройки графики и звука</button>
          <button class="btn" data-m="quit"><span class="icon">${ICONS.exit}</span> Выход</button>
        </div>

        <div class="menu-profile-card">
          <div class="stat-cell">
            <span class="stat-label">Позывной</span>
            <span class="stat-val" style="font-size:14px;">${profile.callsign}</span>
          </div>
          <div class="stat-cell">
            <span class="stat-label">Бюджет</span>
            <span class="stat-val" style="color:var(--accent-amber);">${profile.rubles.toLocaleString('ru-RU')} ₽</span>
          </div>
          <div class="stat-cell">
            <span class="stat-label">Престиж / Рейды</span>
            <span class="stat-val">${profile.prestigeRank} / ${profile.successfulExtractions}</span>
          </div>
        </div>
      </div>

      <div class="menu-right-corner">
        <div class="art-preview-chip">
          <strong style="color:var(--text-main);display:block;margin-bottom:4px;">Сборка v1.0.0 · 3D PBR</strong>
          Процедурные районы, 4 уровня взлома хранилищ, одежда со статами и кооператив без интернета по Wi-Fi или точке доступа.
        </div>
      </div>
    `;

    root.querySelector('[data-m="solo"]')?.addEventListener('click', () => this.cb.onPlaySolo());
    root.querySelector('[data-m="lan"]')?.addEventListener('click', () => this.cb.onOpenLan());
    root.querySelector('[data-m="wardrobe"]')?.addEventListener('click', () => this.cb.onOpenWardrobe());
    root.querySelector('[data-m="settings"]')?.addEventListener('click', () => this.cb.onOpenSettings());
    root.querySelector('[data-m="quit"]')?.addEventListener('click', () => this.cb.onQuit());

    this.parent.appendChild(root);
  }

  public hide(): void {
    if (this.el) {
      this.el.remove();
      this.el = null;
    }
  }
}
