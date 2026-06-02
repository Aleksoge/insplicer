# CLAUDE.md — Insplicer

Лёгкий open-source видеоредактор на Electron. Импорт клипов → раскладка на двух дорожках → обрезка/нарезка → экспорт в один MP4. UI только русский.

Спека: `docs/superpowers/specs/2026-06-02-insplicer-design.md` · План: `docs/superpowers/plans/2026-06-02-insplicer.md`

## Команды

```bash
npm run dev        # разработка (electron-vite, HMR)
npm run check      # tsc --noEmit + vitest run + electron-vite build  ← основной гейт
npm run test:run   # юнит-тесты (Vitest): домен + main-утилиты
npm run test:e2e   # Playwright + Electron (e2e/*.spec.ts)
npm run dist       # установщик (electron-builder)
```

**Гейт качества — `npm run check`** (tsc strict + тесты + сборка). ESLint-конфиг в репозитории **намеренно не заведён**: в этом окружении hook config-protection блокирует создание `eslint.config.js` / `.eslintrc.*`. Чтобы добавить линт — создайте flat-config (`typescript-eslint` + `eslint-plugin-react-hooks` + `jsx-a11y`) и верните `lint` в `check`.

## Архитектура

Три процесса Electron, жёсткая граница: `contextIsolation: true`, `nodeIntegration: false`, `sandbox: false`.

```
src/
  shared/types.ts        IPC-контракт (Api, MediaMeta, ExportRequest, …) + clipUrl.ts
  main/
    index.ts             окно (+ восстановление bounds), регистрация протокола/IPC
    ipc.ts               ipcMain.handle для всего Api; прогресс экспорта → webContents.send
    protocol.ts          clip:// — стрим локального файла с Range (для <video>)
    dialogs.ts store.ts  диалоги файлов; electron-store (тема, bounds)
    ffmpeg/
      locate.ts          путь к ffmpeg/ffprobe: env → *-static → PATH
      run.ts             spawn + парсинг -progress; parseProgress()
      probe.ts           ffprobe JSON → MediaMeta; parseProbeJson()/parseFps()
      thumbnail.ts       один кадр → JPEG data URL
      export.ts          buildExportArgs() (filter_complex: scale+pad+fps+concat) + runExport()
    gdrive/              экспорт в Google Drive: oauth (loopback+PKCE), drive (REST upload/share),
                         secure (safeStorage), index (вход/папка «Majestic RP»/публичная ссылка)
  preload/index.ts       contextBridge → window.api (invoke + webUtils.getPathForFile)
  renderer/
    domain/              ЧИСТЫЕ функции (без React), покрыты тестами:
                         timeline.ts (порядок/склейка), trim.ts, split.ts, ripple.ts, time.ts, id.ts
    store/useStore.ts    Zustand + zundo (undo/redo). Вся правка состояния — здесь.
    store/selectors.ts   useOrderedClips / useTotalDuration / useSelectedClip / useUndoRedo
    hooks/               usePlayer (движок <video>), useDropFiles, useShortcuts, useExport
    components/          layout · library · preview · timeline · export · support · ui (примитивы)
                         support/SupportDialog — модалка «Поддержать» (донаты + крипта с копированием + контакты автора), вход — иконка-сердце в Header
    design/              tokens.css (обе темы) · global.css
```

## Ключевые решения (и отклонения от спека)

- **Модель таймлайна — одна глобальная магнитная лента, нарисованная в двух строках.** Все клипы тайлятся встык по глобальному времени (без перекрытий); `trackId` — лишь визуальная строка. Порядок воспроизведения/склейки = сортировка по `(startSec, индекс дорожки)`, показывается номером-бейджем на клипе. Плейхед = одна координата X = выходное время → предпросмотр совпадает с экспортом. Правило живёт в `domain/timeline.ts` (`flattenOrder`).
- **Экспорт — перекодирование** (`libx264` + `aac`) одним проходом `ffmpeg filter_complex`: каждый клип обрезается `-ss/-t`, нормализуется `scale+pad+setsar+fps+format`, склеивается `concat=n`. Немые клипы получают `anullsrc`. Работает с любыми исходниками.
- **DnD — нативный** (HTML5 + `webUtils.getPathForFile` для файлов ОС, `dataTransfer` для перетаскивания из медиатеки), перемещение/обрезка клипов — на pointer-событиях. `@dnd-kit` **не используется** (список-сортировка плохо ложится на ось времени переменной ширины).
- **Стор без immer** — простые иммутабельные апдейты (immer + zundo конфликтуют по типам). Миниатюры — в `mediaThumbs` вне `project`, чтобы не попадать в историю undo.
- **Плеер — один `<video>`** с переключением `src` на границах клипов (а не двойная буферизация из спека). На стыке возможен короткий чёрный кадр — приемлемо для v1; апгрейд до двойного буфера — задел.
- **electron-vite + `"type":"module"`**: preload собирается как `index.mjs` (ESM) → нужен `sandbox:false` и ссылка на `../preload/index.mjs` в main.
- Вместо execa/ручных download-скриптов — `ffmpeg-static`/`ffprobe-static` + встроенный `child_process`.
- **Google Drive** — свой OAuth-клиент пользователя (Client ID/Secret вводятся в приложении), loopback + PKCE, scope `drive.file` (least-privilege). Папку «Majestic RP» создаёт само приложение; файл → доступ `anyone:reader` → `webViewLink`. Ключи и refresh-токен шифруются `safeStorage`. Реальная загрузка проверяется только с настоящими ключами; в тестах покрыты чистые части (URL авторизации, разбор id_token).

## Сделано (v1, DoD выполнен)

Импорт (drag-n-drop / кнопка) → медиатека с миниатюрами → две дорожки с перестановкой/переносом/свопом → обрезка краёв → разрез (Ctrl+K) → удаление → undo/redo → зум/вписать → предпросмотр единой ленты с транспортом → экспорт в один MP4 (разрешение/качество, прогресс, отмена, «показать в папке») или в Google Drive (папка «Majestic RP», публичная ссылка для раздачи). Обе темы, пустые состояния, тосты ошибок, ErrorBoundary, сохранение размеров окна, модалка «Поддержать» (донат-площадки, криптоадреса с копированием, контакты автора). Покрытие: домен + main-утилиты (Vitest), реальный прогон ffmpeg (probe/export) и плеера (clip://) через Playwright+Electron.

## НЕ сделано (задел)

Осциллограммы · переходы · титры/текст · отдельная муз. дорожка и микс · скорость · фильтры · сохранение/загрузка проекта (стор сериализуем) · lossless-«умный» экспорт · двойная буферизация плеера · ESLint-конфиг (см. выше).

## Ловушки окружения

- **`ELECTRON_RUN_AS_NODE=1`** задана на этой машине → Electron стартует как Node без окна; `electron --version` печатает версию Node (v20.x для Electron 31). Для GUI (`dev`, Playwright) переменную нужно снять. См. память `electron-run-as-node-gotcha`.
- Бинарь Electron однажды распаковался частично (только `dist/locales`) — лечится повторной распаковкой кэш-зипа из `%LOCALAPPDATA%\electron\Cache` через `tar -xf` + запись `path.txt` = `electron.exe`.
- `example/` — это LosslessCut (GPL), только референс; в `.gitignore`, в репозиторий не входит, код не копируется.
- **`npm run dist`** на этой машине падает на распаковке `winCodeSign` (electron-builder не может создать симлинки без режима разработчика Windows / прав админа). Конфиг (`package.json` → `build`, `asarUnpack` для ffmpeg) корректен; для установщика включите Windows Developer Mode либо запустите с правами на симлинки. Само приложение собирается (`npm run build`) и запускается без этого.

## Конвенции

- Тексты UI — русские; идентификаторы/типы — английские.
- Вся бизнес-логика правок — через действия стора, которые делегируют в чистый `domain/`. Компоненты не мутируют состояние напрямую.
- Стили — CSS Modules на дизайн-токенах (`var(--...)`), 4-pt ритм, обе темы через `:root[data-theme]`.
- Доступность: видимый `:focus-visible`, `aria-label` на иконочных кнопках/клипах, `prefers-reduced-motion`.
