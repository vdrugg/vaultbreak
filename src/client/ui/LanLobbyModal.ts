import type { LanServerAdvert } from '../../shared/types';
import { getElectronBridge } from '../net/NetClient';
import { ICONS } from './SvgIcons';

export class LanLobbyModal {
  private el: HTMLElement | null = null;
  private foundServers: LanServerAdvert[] = [];
  private statusMsg = '';

  constructor(
    private onHostStarted: (wsUrl: string, ips: string[], port: number) => void,
    private onJoinUrl: (wsUrl: string) => void,
    private onUiClick: () => void
  ) {}

  public isOpen(): boolean {
    return this.el !== null;
  }

  public open(parent: HTMLElement, playerName: string, onClose?: () => void): void {
    this.close();
    const backdrop = document.createElement('div');
    backdrop.className = 'modal-backdrop';
    this.el = backdrop;
    const bridge = getElectronBridge();

    const scan = async () => {
      if (bridge?.scanLanServers) {
        this.statusMsg = 'Поиск комнат в локальной сети (Wi-Fi / Хотспот)...';
        render();
        this.foundServers = await bridge.scanLanServers();
        this.statusMsg = this.foundServers.length
          ? `Найдено комнат: ${this.foundServers.length}`
          : 'Активных LAN-комнат не найдено. Если вы играете через раздачу с телефона — введите IP хоста вручную ниже.';
        render();
      } else {
        this.statusMsg = 'В браузерной версии используйте прямое подключение ws://IP:7777 к хосту.';
        render();
      }
    };

    const render = () => {
      backdrop.innerHTML = `
        <div class="modal-window" style="width:min(760px,95vw);">
          <div class="modal-header">
            <div class="modal-title"><span class="icon">${ICONS.wifi}</span> Кооператив по одной сети (Wi-Fi / Точка доступа)</div>
            <button class="btn btn-sm" data-act="close"><span class="icon">${ICONS.close}</span></button>
          </div>
          <div class="modal-body" style="display:flex;flex-direction:column;gap:16px;">
            <div class="tech-node-card">
              <strong>Создать комнату (Вы — Хост для 2–4 друзей)</strong>
              <div style="font-size:12px;color:var(--text-muted);">
                Хост поднимает встроенный сервер прямо у себя на ПК без интернета и сторонних программ. Друзья на том же Wi-Fi или хотспоте подключаются в один клик.
              </div>
              <div style="display:flex;gap:10px;margin-top:8px;">
                <input class="ui-input" id="lan-room-name" value="Отряд ${playerName}" style="flex:1;" placeholder="Название комнаты">
                <button class="btn btn-primary" data-act="host">Создать LAN-сервер</button>
              </div>
            </div>

            <div class="tech-node-card">
              <div style="display:flex;justify-content:space-between;align-items:center;">
                <strong>Поиск игр в сети (UDP-маяк :7778)</strong>
                <button class="btn btn-sm" data-act="scan">Обновить список</button>
              </div>
              ${this.statusMsg ? `<div style="font-size:12px;color:var(--accent-amber);">${this.statusMsg}</div>` : ''}
              <div style="display:flex;flex-direction:column;gap:8px;margin-top:6px;">
                ${this.foundServers.map((srv) => `
                  <div class="equip-slot">
                    <div>
                      <div class="equip-slot-val">${srv.roomTitle} (Хост: ${srv.hostName})</div>
                      <div class="equip-slot-label">${srv.ip}:${srv.port} · Игроков: ${srv.players}/${srv.maxPlayers} · ${srv.mode === 'base' ? 'На базе' : 'В рейде'}</div>
                    </div>
                    <button class="btn btn-primary btn-sm" data-join="ws://${srv.ip}:${srv.port}">Подключиться</button>
                  </div>
                `).join('')}
              </div>
            </div>

            <div class="tech-node-card">
              <strong>Прямое подключение по IP-адресу (для мобильного хотспота)</strong>
              <div style="display:flex;gap:10px;margin-top:6px;">
                <input class="ui-input" id="lan-manual-ip" value="192.168.43.1:7777" style="flex:1;" placeholder="Например 192.168.1.45:7777">
                <button class="btn btn-primary" data-act="join_manual">Войти по IP</button>
              </div>
            </div>
          </div>
        </div>
      `;

      backdrop.querySelector('[data-act="host"]')?.addEventListener('click', async () => {
        this.onUiClick();
        const title = (backdrop.querySelector('#lan-room-name') as HTMLInputElement)?.value.trim() || `Отряд ${playerName}`;
        if (!bridge?.hostLanServer) {
          this.statusMsg = 'Хостинг встроенного LAN-сервера доступен в десктопной версии VAULTBREAK (.exe).';
          render();
          return;
        }
        const res = await bridge.hostLanServer(playerName, title);
        if (!res.ok) {
          this.statusMsg = res.error ?? 'Не удалось запустить сервер.';
          render();
          return;
        }
        this.close();
        this.onHostStarted(`ws://127.0.0.1:${res.port}`, res.ips, res.port);
      });

      backdrop.querySelector('[data-act="scan"]')?.addEventListener('click', () => {
        this.onUiClick();
        void scan();
      });

      backdrop.querySelectorAll('[data-join]').forEach((b) =>
        b.addEventListener('click', () => {
          this.onUiClick();
          const url = b.getAttribute('data-join')!;
          this.close();
          this.onJoinUrl(url);
        })
      );

      backdrop.querySelector('[data-act="join_manual"]')?.addEventListener('click', () => {
        this.onUiClick();
        let raw = (backdrop.querySelector('#lan-manual-ip') as HTMLInputElement)?.value.trim() || '';
        if (!raw) return;
        if (!raw.startsWith('ws://')) raw = `ws://${raw}`;
        if (!/:\d+$/.test(raw)) raw = `${raw}:7777`;
        this.close();
        this.onJoinUrl(raw);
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
    void scan();
  }

  public close(): void {
    if (this.el) {
      this.el.remove();
      this.el = null;
    }
  }
}
