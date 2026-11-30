# ЛР7 Отчёт о выполнении

Обязательная часть реализована в `C:\Projects\electric-vehicle-winter-range-frontend`. Ветка проверена чтением HEAD: `electric-car-loads-responsive-pwa-deployment`. Git-команды, переключение веток, commit/push/deploy агент не выполнял. Дополнительные задания не добавлены. РПЗ не редактировался.

## Что сделано

- Разделены локальная API-сборка `dist` и Pages/mock-сборка `dist-pages`; base для Pages `/electric-vehicle-winter-range-frontend/`, HashRouter и относительные публичные ресурсы. Pages не выполняет запросы к backend, авторизация/запись в этом режиме недоступны.
- Добавлены manifest, 192/512 PNG-иконки, maskable и Apple touch icon, подсказка установки на iOS и Service Worker с версиями кеша. В bundle включены default.jpg и совместимое видео. Кешируются только статические файлы; API/JWT/MinIO остаются network-only. Реализованы offline fallback и Range для кешированного видео.
- Добавлена страница «Подробнее», возврат к плитке. Фильтры хранятся в Redux и localStorage, сохраняются после возврата и обновления; выход очищает фильтры. Поведение авторизации ЛР6 после F5 сохранено.
- Плитка расширяется до 1120px, сетка auto-fit с минимумом 300px и gap 20px; максимум три колонки. На узких экранах формы, лента и navbar адаптивны. Лента/Добавление/Вход остаются с max-width 460px. TikTok-видео сохранено.
- Node.js HTTPS-прокси на 3443 раздаёт production dist и проксирует API в [::1]:8080, MinIO в 127.0.0.1:9000, API-static в /static. Передаёт JSON, multipart, Authorization, query и методы. Для недоступного upstream возвращает 503.
- Отдельный локальный CA и сертификат сервера с SAN IP 192.168.0.114 / 127.0.0.1 / localhost / DESKTOP-2KAS4I9. Ключи исключены из Git и bundle. Установка доверия не автоматизирована. Временный сервер 8082 выдаёт только публичный CA.
- Подготовлены gh-pages deploy/predeploy, deployment-диаграмма SVG/PlantUML и пошаговый показ на iPhone 14 Pro, IP 192.168.0.117.

## Проверки

| Проверка | Результат |
|---|---|
| npm run lint | Успешно, exit 0 |
| npm run build | TypeScript + Vite + PWA успешно, dist |
| npm run build:pages | TypeScript + Vite + PWA успешно, dist-pages |
| npm run check:lab7 | 8 тестов, 8 passed, 0 failed |
| PWA в настоящем браузере | SW готов; остановлен сервер preview, выполнены reload, навигация, Подробнее и reload подробностей; интерфейс и видео работают из кеша |
| Фильтры mock | Отопление / 150 Вт → 2 карточки; сохранены после Подробнее → Назад и после reload |
| Настоящий API в UI | Вход существующим аккаунтом успешен; 9 реальных опубликованных карточек, draft, видео ленты из MinIO воспроизводится |
| HTTPS по IP с проверкой CA | TLSv1.3, /tile, manifest, sw, список и feed: 200 |
| MinIO через HTTPS | Range 0–99 → 206, Content-Range bytes 0-99/599577 |
| JWT и фильтры через HTTPS | Вход 200, GET draft с Bearer 200; фильтры категории/мощности 200, 3 соответствующие реальные записи |
| Прокси, интеграционный тест | Настоящий TLS handshake с CA, SPA/404, Range206/416, JSON PUT, multipart POST, JWT и query переданы, падение upstream →503 |
| Bundles | По 15 кешируемых файлов; private .key/.pem/.crt/.pfx/.p12 отсутствуют |
| Защита исходников | SHA-256 всех 33 backend-файлов совпал; РПЗ совпал; AddPage.tsx совпал с резервной копией |

Проверка адаптивности в браузере (CSS viewport):

| Ширина | Колонок | Ширина карточки, примерно |
|---|---|---|
| 340px | 1 | 301px |
| 590px | 1 | 551px |
| 800px | 2 | 362.5px |
| 1100px | 3 | 335px |

Небольшие различия размеров между браузерами зависят от полосы прокрутки. Горизонтального переполнения в проверенных размерах нет. При совсем узкой доступной ширине min(100%,300px) позволяет карточке сжаться без горизонтальной прокрутки.

## Что требуется выполнить пользователю для показа

Pages подготовлена, но ещё не опубликована агентом: публикация вызывает Git и по просьбе пользователя оставлена ему. Выполнить `npm run deploy` и включить gh-pages/root в Settings → Pages. Затем выполнить реальные снимки на iPhone по `docs/IPHONE-DEMO.md`.

Снимки компьютера сохранены в `C:\Projects\RIP-Lab7-Screenshots`: адаптивность 07, сертификат 13a/13b, код в VS Code 15–17. Снимки 1–6, 8–12 и 14 пользователь выполняет на настоящем iPhone. Локальные снимки в development-checks не подменяют Pages и установленную iOS PWA. Живая панель Responsive для пункта 7 описана отдельно в инструкции.

У существующего draft «Обогрев люка» видео отдаётся HTTP206 (43428 bytes), но в браузере не воспроизвелось. Файл был загружен до ЛР7; draft и его медиа не заменялись. Новое встроенное default.mp4 и видео опубликованной первой карточки воспроизводятся. Полный цикл новой записи POST/PUT/DELETE поверх реальной БД заново не выполнялся: AddPage и существующие private thunk сохранены; передача методов/тел проверена на тестовом upstream без изменения пользовательских записей.

Программы: дополнительных desktop-приложений не требуется. Используются установленные Node.js/npm, Go, Docker Desktop и Safari iPhone. Из npm добавлены gh-pages и node-forge. npm install сообщил о 9 moderate advisories; автоматическое обновление зависимостей/fix не запускалось.

## Резервная копия

До изменений сохранены и проверены SHA-256 40 исходных frontend-файлов. Копия: `D:\Users\kosar\Documents\ChatGPT\РИП\_work\lr7-2026-11-30\backup-before-lr7-2026-11-30_22-35-48`. Node_modules, build, ключи и .git в копию не включены. Отдельно зафиксированы SHA-256 backend и РПЗ.

## Изменённые и новые файлы

Всего 40 файлов; список включает package-lock после установки зависимостей и этот отчёт. Сгенерированные dist/dist-pages, node_modules и локальные сертификаты перечислены отдельно от исходников.

- `.gitignore`
- `docs/IPHONE-DEMO.md`
- `docs/LAB7-REPORT.md`
- `docs/LAB7.md`
- `docs/deployment-lr7.puml`
- `docs/deployment-lr7.svg`
- `eslint.config.js`
- `index.html`
- `package-lock.json`
- `package.json`
- `public/default.mp4`
- `public/icons/app-icon.svg`
- `public/icons/apple-touch-icon.png`
- `public/icons/icon-192.png`
- `public/icons/icon-512.png`
- `public/icons/maskable-512.png`
- `public/manifest.webmanifest`
- `scripts/build-pwa.mjs`
- `scripts/https-proxy.mjs`
- `scripts/network.mjs`
- `scripts/setup-lan-https.mjs`
- `scripts/share-certificate.mjs`
- `scripts/sw-template.js`
- `scripts/tests/lab7.test.mjs`
- `src/App.tsx`
- `src/app/store.ts`
- `src/entities/electric-car-load/model/state.ts`
- `src/index.css`
- `src/main.tsx`
- `src/pages/auth/AuthPage.tsx`
- `src/pages/details/LoadDetailsPage.tsx`
- `src/pages/tile/TilePage.tsx`
- `src/shared/api/client.ts`
- `src/shared/config/registerPwa.ts`
- `src/shared/config/runtime.ts`
- `src/widgets/feed-video-card/FeedVideoCard.tsx`
- `src/widgets/load-card/LoadCard.tsx`
- `src/widgets/load-card/LoadStatus.tsx`
- `src/widgets/pwa-install/PwaInstall.tsx`
- `vite.config.ts`

## Сформированные локальные результаты

- dist/ — production с реальным API.
- dist-pages/ — production mock для Pages.
- .local/https-lr7/ — CA, сертификат сервера, приватные ключи, публичные параметры сети (не для Git).
- C:\Projects\RIP-Lab7-Screenshots — снимки, deployment PNG и пояснения к показу.

Основная инструкция: docs/LAB7.md. Телефон и номера снимков: docs/IPHONE-DEMO.md. Диаграмма: docs/deployment-lr7.svg и .puml. Методические указания использованы как требования ЛР7; заметки об асинхронном сервисе и Tauri отнесены к другим/дополнительным заданиям и не реализовывались.
