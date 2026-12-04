# Деплой на сервер (`slopopopiya.fun`)

Репозиторий **публичный**, поэтому никаких паролей, IP-адресов и SSH-ключей в коде нет. Весь автодеплой работает через **GitHub Actions** и хранит доступы в **GitHub Secrets**.

---

## Как устроен продакшен

На VPS крутится:
1. **Один процесс Node.js** (`node server.mjs`) под управлением `systemd` (`los-cerezos-games.service`) на `127.0.0.1:4173`.
2. **Постоянная папка данных** (`DATA_DIR`, например `/var/lib/los-cerezos-games` или существующая папка с `rooms.sqlite` Слопопопии) — лежит **отдельно** от кода репозитория, поэтому обновления никогда не стирают аккаунты, историю партий и активные комнаты.
3. **Caddy** принимает HTTPS-трафик на `slopopopiya.fun` и проксирует его на `127.0.0.1:4173`.

---

## Первичная настройка VPS (делается один раз)

1. Зайдите на VPS по SSH и проверьте, где сейчас лежит база `rooms.sqlite` и какой systemd-сервис запущен для Слопопопии:
   ```bash
   systemctl list-units --type=service | grep -iE 'slop|monop|node|game'
   find / -name "rooms.sqlite" 2>/dev/null
   ```
2. Запустите установочный скрипт (подставьте путь к существующей папке с `rooms.sqlite` в `DATA_DIR`, чтобы не потерять аккаунты и партии!):
   ```bash
   git clone https://github.com/NightlyNaida/los-cerezos-games.git /opt/los-cerezos-games
   cd /opt/los-cerezos-games
   sudo DATA_DIR=/var/lib/slopopopiya bash deploy/setup-vps.sh
   ```
3. Проверьте `/etc/caddy/Caddyfile` — достаточно одного блока (пример в `deploy/Caddyfile.example`):
   ```caddyfile
   slopopopiya.fun {
       reverse_proxy 127.0.0.1:4173
   }
   ```
   И перезагрузите Caddy: `sudo systemctl reload caddy`.

---

## Настройка автодеплоя через GitHub Actions

1. Скопируйте файл `deploy/github-actions-deploy.yml` в `.github/workflows/deploy.yml` (через веб-интерфейс GitHub или локально после `gh auth refresh -s workflow`).
2. В настройках репозитория **Settings → Secrets and variables → Actions → New repository secret** добавьте 4 секрета:

| Секрет | Что указать |
| --- | --- |
| `VPS_HOST` | IP-адрес сервера (например `191.44.51.180`) |
| `VPS_USER` | SSH-пользователь (например `root` или `deploy`) |
| `VPS_SSH_KEY` | Приватный SSH-ключ, чей публичный ключ добавлен в `~/.ssh/authorized_keys` на сервере |
| `VPS_PORT` | Порт SSH (обычно `22`, можно не указывать — по умолчанию `22`) |

### Как работает выкатка после настройки

1. При каждом Pull Request в `main` GitHub Actions автоматически запускает `npm run check` и `npm test`.
2. При пуше или мерже в `main` (или вручную кнопкой **Run workflow** во вкладке Actions):
   - сначала проходят проверки `npm run check` и `npm test`;
   - затем workflow подключается к VPS по SSH, делает `git pull --ff-only origin main` в `/opt/los-cerezos-games`, перезапускает `los-cerezos-games.service` и проверяет `http://127.0.0.1:4173/api/health`.

### Как дать другу право деплоить

Два варианта:
- **Через Pull Request (безопаснее):** друг форкает репо или пушит в ветку, открывает PR -> вы нажимаете Merge -> сайт обновляется сам за ~10 секунд.
- **Прямой доступ:** добавьте GitHub-аккаунт друга в **Settings → Collaborators** -> его пуш в `main` тоже будет деплоиться автоматически, при этом сами SSH-ключи он даже не видит.
