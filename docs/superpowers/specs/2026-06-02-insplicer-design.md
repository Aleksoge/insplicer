# Insplicer — дизайн-спецификация

**Дата:** 2026-06-02
**Статус:** утверждено направление, спека для реализации
**Автор:** команда / тимлид

Лёгкий open-source видеоредактор на Electron. Принцип: *добавил клипы → разложил на двух дорожках → обрезал / нарезал → склеил в один MP4*. Интерфейс — только русский. Вдохновлён LosslessCut (тот же фундамент — Electron + ffmpeg), но переосмыслен: без сегментной модели, с современной дизайн-системой и упрощённым, «прощающим» монтажом.

---

## 1. Цели и не-цели

**Цели (v1):**
- Импорт видео drag-n-drop и по клику (медиатека слева).
- Предпросмотр будущего ролика 16:9, окно ресайзится.
- Две видеодорожки снизу: раскладка, перестановка, перенос клипов между дорожками, своп дорожек.
- Обрезка клипа с обоих краёв; разрез по плейхеду (Ctrl+K + кнопка); удаление.
- Undo/redo.
- Экспорт в один MP4 (перекодирование), выбор пути сохранения, прогресс + отмена.
- Тёмная и светлая темы (старт — тёмная), доступность, аккуратные пустые состояния.
- Портфолио-уровень кода и UI.

**Не-цели (задел на будущее, в v1 НЕ делаем):**
экспорт в Google Drive · осциллограммы (waveform) · переходы · титры/текст · отдельная музыкальная дорожка и микс · изменение скорости · фильтры/коррекция · сохранение/загрузка проекта на диск (стор уже сериализуем — добавится дёшево) · lossless-«умный» экспорт без перекодирования.

---

## 2. Стек и обоснование

| Слой | Выбор | Почему |
|---|---|---|
| Платформа | **Electron** + electron-vite | Требование; быстрый HMR, готовая изоляция main/preload/renderer. |
| Язык | **TypeScript** (strict) | Надёжность, самодокументируемость. |
| UI | **React 18** | Зрелость, переиспользуем уроки примера. |
| Состояние | **Zustand + immer + zundo** | Крошечный стор вне компонентов (тестируемый), иммутабельные апдейты, undo/redo «из коробки». Лечит болезнь примера (god-компонент `App.tsx` на 2800 строк). |
| Примитивы UI | **Radix UI** (по частям: Dialog, DropdownMenu, Slider, Switch, Tooltip) | Доступность (фокус, ARIA, клавиатура) без тяжёлого фреймворка. |
| Стили | **CSS Modules + дизайн-токены** (CSS custom properties) | Лёгкие, скоупленные, темизация сменой `data-theme`. |
| DnD внутри | **@dnd-kit** (core/sortable/modifiers) | Headless, доступная клавиатурная DnD; ровно как в примере, но только там, где надо. |
| DnD из ОС | нативные `drop` + `webUtils.getPathForFile` | Реальные пути файлов под `contextIsolation`. |
| Иконки | **lucide-react** | Современные тонкие иконки (у примера устаревшие `Fa*`). |
| Шрифт | **Inter** (variable, self-hosted `@fontsource-variable/inter`) | Оффлайн, чёткая иерархия. |
| Видео-движок | **ffmpeg/ffprobe** через `ffmpeg-static` + `ffprobe-static` | Кроссплатформенно, ставится npm-ом (без ручных wget/7z примера). |
| Конфиг | **electron-store** | Окно, тема, последняя папка экспорта. |
| Тесты | **Vitest** (домен + main-утилиты), **Playwright** (smoke E2E Electron) | Быстрая обратная связь; домен покрыт полностью. |

**Пакетный менеджер:** npm (yarn/pnpm в среде нет).

---

## 3. Архитектура процессов и безопасность

Три процесса Electron. Жёсткая граница, никакого легаси примера (`@electron/remote`, `nodeIntegration:true`):

- **main** — Node-привилегии: спавн ffmpeg/ffprobe (только здесь), диалоги, файловая система, `electron-store`, регистрация протокола `clip://`.
- **preload** — единственный мост. `contextBridge.exposeInMainWorld('api', …)`. **`contextIsolation: true`, `nodeIntegration: false`, `sandbox: false`** (ESM-preload в electron-vite собирается как `index.mjs` и требует sandbox off; ключевая защита — `contextIsolation`).
- **renderer** — чистый UI, нет доступа к Node; общается только через типизированный `window.api`.

**Воспроизведение локальных файлов:** регистрируем привилегированный протокол `clip://` (`protocol.handle`), который стримит локальный файл по его пути с поддержкой HTTP Range (для перемотки). `<video src="clip://<encoded-path>">`. Это безопасная замена `file://` при включённой изоляции и не требует http-сервера примера.

---

## 4. Структура проекта

```
insplicer/
├─ electron.vite.config.ts
├─ package.json  tsconfig*.json  .eslintrc  .gitignore
├─ docs/superpowers/{specs,plans}/…
├─ resources/                     # иконки приложения
└─ src/
   ├─ main/
   │  ├─ index.ts                 # окно, жизненный цикл, меню
   │  ├─ ipc.ts                   # регистрация handle/on, типобезопасно
   │  ├─ dialogs.ts               # openFiles / saveFile
   │  ├─ store.ts                 # electron-store (окно, тема, paths)
   │  ├─ protocol.ts              # clip:// + Range
   │  └─ ffmpeg/
   │     ├─ locate.ts             # env → ffmpeg-static → PATH
   │     ├─ run.ts                # spawn + AbortController + парсинг прогресса
   │     ├─ probe.ts              # ffprobe → MediaMeta
   │     ├─ thumbnail.ts          # кадр-постер → data URL / temp
   │     └─ export.ts             # сборка filter_complex + запуск
   ├─ preload/
   │  └─ index.ts                 # window.api (мост)
   ├─ shared/
   │  └─ types.ts                 # общие типы main↔renderer (IPC-контракт)
   └─ renderer/
      ├─ index.html  main.tsx  App.tsx
      ├─ domain/                  # ЧИСТЫЕ функции, без React
      │  ├─ timeline.ts           # порядок воспроизведения, длительности
      │  ├─ trim.ts  split.ts  ripple.ts
      │  ├─ time.ts               # формат 0:03 / 00:03.50
      │  └─ id.ts
      ├─ store/
      │  ├─ useStore.ts           # zustand + immer + zundo
      │  └─ selectors.ts
      ├─ hooks/
      │  ├─ usePlayer.ts          # двойной <video>, глобальное время
      │  ├─ useDropFiles.ts  useShortcuts.ts  useResizable.ts
      ├─ components/
      │  ├─ library/MediaLibrary.tsx  MediaCard.tsx
      │  ├─ preview/Preview.tsx  Transport.tsx
      │  ├─ timeline/Timeline.tsx  Ruler.tsx  Track.tsx  Clip.tsx  Playhead.tsx  Toolbar.tsx
      │  ├─ export/ExportDialog.tsx
      │  └─ ui/  Button IconButton Slider Dialog Tooltip EmptyState ProgressBar ThemeToggle
      └─ design/  tokens.css  global.css
```

`example/` (LosslessCut) — **только референс**, исключён из репозитория (`.gitignore`), его GPL-код **не копируется** (см. §17).

---

## 5. Модель данных

```ts
// shared/types.ts
interface MediaMeta {
  durationSec: number; width: number; height: number;
  fps: number; hasAudio: boolean; codec: string;
}
interface MediaItem extends MediaMeta {
  id: string; filePath: string; name: string; thumbUrl: string | null;
}

// renderer/store
interface Clip {
  id: string; mediaId: string;
  inSec: number; outSec: number;   // обрезка внутри исходника; len = outSec - inSec
  startSec: number;                // позиция на общей линейке (для порядка/раскладки)
  trackId: string;
}
interface Track { id: string; name: string; }
interface ProjectState {
  canvas: { width: number; height: number; fps: number };  // по умолч. из 1-го клипа, дефолт 1920×1080@30
  tracks: [Track, Track];
  mediaById: Record<string, MediaItem>;
  clipsById: Record<string, Clip>;
}
```

---

## 6. Доменная логика (чистая, юнит-тестируемая)

**Порядок воспроизведения / склейки** (`timeline.ts`) — единственное «правило истины»:
> Берём все клипы, сортируем по `(startSec, trackIndex)` (при равной позиции верхняя дорожка раньше). Результат — линейная последовательность; итоговый ролик — встык-склейка в этом порядке. Горизонталь задаёт **порядок**, а не абсолютное время: дыры не дают чёрного кадра, пересечения не дают наложения (композитинга нет — продуктовое решение).

Чтобы правило было прозрачным для пользователя, **на каждом клипе показываем номер-бейдж его позиции в этой последовательности** (1, 2, 3…), пересчитываемый вживую. Раскладка магнитная: при добавлении/перетаскивании клипы примагничиваются встык и к плейхеду (снапинг), поэтому типичный случай «всё на одной дорожке» совпадает с наивным «слева направо».

- `flattenOrder(state): Clip[]` — отсортированная последовательность.
- `totalDuration(state): number` — сумма `len` всех клипов.
- `globalToLocal(order, t): { clip, localSec }` и `localToGlobal(...)` — для плеера/плейхеда.

**Обрезка** (`trim.ts`): `trimLeft/right(clip, deltaSec)` меняет `inSec/outSec` в границах `[0, media.durationSec]`, не короче `MIN_CLIP = 0.1s`. Ripple-режим поджимает соседей.

**Разрез** (`split.ts`): `splitAt(clip, localSec)` → два клипа, делят `[in,out]` по точке; id новый у второго; `startSec` сохраняет порядок.

**Ripple** (`ripple.ts`): после удаления/обрезки пересчитать `startSec`, чтобы дорожка осталась магнитной без дыр.

Все функции — без побочных эффектов; стор лишь применяет их результат.

---

## 7. Таймлайн — взаимодействия

- **Импорт из ОС:** нативный `drop` на медиатеку **или** прямо на дорожку. Несколько файлов добавляются «по очереди» в порядке выбора; при дропе на дорожку сразу становятся клипами встык. В любом случае исходники появляются в медиатеке.
- **Из медиатеки на дорожку:** @dnd-kit drag; точка вставки подсвечивается.
- **Перестановка / перенос между дорожками:** @dnd-kit sortable (мышь + клавиатура), `DragOverlay`-клон, снапинг.
- **Своп дорожек:** кнопка ⇄ меняет содержимое T1↔T2.
- **Обрезка краёв:** хваталки на левом/правом крае клипа; live-превью кадра; ripple соседей.
- **Разрез:** позиционируем плейхед → **Ctrl+K** или кнопка «Разрезать» делит выбранный клип.
- **Удаление:** Del / кнопка; ripple-схлопывание.
- **Выделение:** клик; рамка-кольцо + цвет (не только цвет — a11y). Множественное — задел.
- **Зум:** слайдер/колесо+Ctrl; «вписать всё» по кнопке. **Снапинг:** к краям клипов, к плейхеду, к 0.
- **Undo/redo:** zundo, история над `project` (Ctrl+Z / Ctrl+Shift+Z).

---

## 8. Предпросмотр

Виртуальный плеер проигрывает `flattenOrder` как единую ленту:
- Глобальное время → `globalToLocal` → активный `<video>` играет `[inSec, outSec]` нужного клипа.
- **Двойная буферизация:** два наложенных `<video>`; пока играет текущий, второй предзагружает следующий клип → переключение без чёрного шва. Fallback — один `<video>` с коротким кросс-фейдом.
- Источник: `clip://` (Range-перемотка).
- **Транспорт:** ⏮/⏯/⏭, скраб по всей ленте, `0:03 / 0:48`, шаг по кадрам (←/→ = ±1 кадр от `canvas.fps`), громкость/мьют, кнопка «во весь экран области».
- Плейхед в таймлайне и позиция в плеере — один источник (`player` slice), двусторонняя синхронизация.

---

## 9. IPC-контракт (`window.api`)

Типизирован в `shared/types.ts`; preload пробрасывает строго это:

```ts
interface Api {
  openFiles(): Promise<string[]>;                       // диалог, вернёт пути
  probe(filePath: string): Promise<MediaMeta>;
  getThumbnail(filePath: string, atSec: number): Promise<string>;  // data URL
  pathForFile(file: File): string;                      // webUtils, синхронно в renderer
  saveDialog(defaultName: string): Promise<string | null>;
  exportVideo(req: ExportRequest): Promise<{ ok: true } | { ok: false; error: string }>;
  onExportProgress(cb: (p: { ratio: number; etaSec?: number }) => void): () => void;
  cancelExport(): void;
  store: { get<T>(k: string): Promise<T>; set(k: string, v: unknown): Promise<void> };
  onMenu(cb: (action: string) => void): () => void;     // пункты меню → действия
}
interface ExportRequest {
  outPath: string;
  canvas: { width: number; height: number; fps: number };
  segments: Array<{ filePath: string; inSec: number; outSec: number; hasAudio: boolean }>; // уже в порядке
  quality: { crf: number; preset: string };
}
```

---

## 10. ffmpeg

**Резолв пути** (`locate.ts`): `INSPLICER_FFMPEG_PATH` (env) → `ffmpeg-static`/`ffprobe-static` → системный PATH. В упаковке — `unpackaged` из asar (`process.resourcesPath`).

**probe** (`probe.ts`): `ffprobe -v quiet -print_format json -show_streams -show_format` → парсим в `MediaMeta` (длительность, w/h, `avg_frame_rate`→fps, наличие audio-стрима, codec).

**thumbnail** (`thumbnail.ts`): `ffmpeg -ss <atSec> -i <f> -frames:v 1 -vf scale=320:-1 -f image2pipe -vcodec mjpeg pipe:1` → base64 data URL.

**export** (`export.ts`) — один проход, нормализация к холсту + concat:
```
ffmpeg -hide_banner -y
  ( -ss <in_i> -to <out_i> -i <file_i> ) × N
  -filter_complex "
    [0:v]scale=W:H:force_original_aspect_ratio=decrease,pad=W:H:(W-iw)/2:(H-ih)/2,setsar=1,fps=FPS,format=yuv420p[v0];
    [0:a]aresample=async=1:first_pts=0,aformat=sample_rates=48000:channel_layouts=stereo[a0];
    …(на каждый вход; у клипов без звука вместо [i:a] — anullsrc=r=48000:cl=stereo, обрезанный по длине)…
    [v0][a0][v1][a1]…concat=n=N:v=1:a=1[v][a]"
  -map "[v]" -map "[a]"
  -c:v libx264 -crf <crf> -preset <preset> -pix_fmt yuv420p
  -c:a aac -b:a 192k -movflags +faststart <outPath>
```
- Холст по умолчанию — из первого клипа (но не больше 1920×1080), fps = `canvas.fps` (дефолт 30).
- Клипы без аудио получают тихую дорожку (`anullsrc`) — иначе `concat` с `a=1` падает.
- **Прогресс:** `-progress pipe:` ИЛИ парсинг `time=` из stderr против `totalDuration` → `ratio` (0..1) + грубая ETA.
- **Отмена:** `AbortController`, kill процесса; чистим temp.
- Качество по умолчанию: `crf 20`, `preset medium` (правится в диалоге экспорта: «Быстро/Баланс/Качество»).

---

## 11. Дизайн-система

**Токены** (`tokens.css`, `:root[data-theme="dark|light"]`):
- Цвет (тёмная): `--bg #0E0F12`, `--surface #16181D`, `--surface-2 #1E2128`, `--border #2A2E37`, `--text #E7E9EE`, `--text-muted #9AA1AD`, `--accent #6E8BFF`, `--accent-strong #5A78F0`, `--success #3DD68C`, `--warn #F5B445`, `--danger #FF6B6B`. Светлая — зеркальная палитра (`--bg #FAFAFB`, `--surface #FFFFFF`, `--accent #4F46E5`, текст `#1A1C20`).
- Спейсинг (4-pt): `--s1 4 … --s2 8 --s3 12 --s4 16 --s5 24 --s6 32 --s8 48`.
- Радиусы: `--r-sm 8 --r-md 12 --r-lg 16 --r-full 999`.
- Тени (слои): `--shadow-1`, `--shadow-2`, `--shadow-pop` (для поповеров/диалогов).
- Типографика: Inter var; шкала `--fz-xs 12 / sm 13 / md 14 / lg 16 / xl 20 / 2xl 24`; вес контролов 500, заголовков 600.
- Движение: `--dur 160ms`, `--ease cubic-bezier(.2,.8,.2,1)`; пружины для DnD; всё под `@media (prefers-reduced-motion: reduce)` отключается.

**Принципы (senior):** одна акцентная семья + семантические цвета; видимая иерархия за счёт размера/веса/контраста, а не рамок; воздух (4-pt ритм) против «тесноты» примера; видео — самый яркий элемент сцены; консистентные компоненты `ui/*` (один Button с вариантами primary/secondary/ghost/danger, один IconButton с tooltip).

---

## 12. Доступность (WCAG 2.2, чеклист)

- Контраст: текст ≥ 4.5:1, крупный/иконки/границы контролов ≥ 3:1 (палитры подобраны под это).
- Клавиатура: всё достижимо; @dnd-kit keyboard sensor для перестановки; логичный таб-порядок; `:focus-visible` кольцо везде.
- Цель нажатия ≥ 24×24px (хваталки обрезки — увеличенная невидимая зона).
- Не только цвет: выделение = кольцо + цвет; статусы экспорта = иконка + текст.
- ARIA: таймлайн — `role="region"` с `aria-label`; клип — `button` с `aria-label="<имя>, <длительность>, позиция <n>"`; прогресс экспорта — `aria-live="polite"`.
- `prefers-reduced-motion` уважается. Диалоги Radix — фокус-трап, `Esc`, возврат фокуса.

---

## 13. Горячие клавиши

| Клавиша | Действие |
|---|---|
| Space | play / pause |
| ← / → | −/+ 1 кадр |
| Shift+← / → | −/+ 1 сек |
| Ctrl+K | разрезать выбранный клип по плейхеду |
| Delete / Backspace | удалить выбранный клип |
| Ctrl+Z / Ctrl+Shift+Z | undo / redo |
| Ctrl+E | экспорт |
| + / − | зум таймлайна |
| Home / End | в начало / конец ленты |

Все — через `useShortcuts` (не срабатывают в полях ввода).

---

## 14. Состояния, ошибки, пустые экраны

- **Пусто:** дружелюбный экран медиатеки/таймлайна «Перетащите видео сюда или нажмите +».
- **Импорт:** скелетоны карточек, пока идёт probe/thumbnail; битый/неподдерживаемый файл — тост с понятной причиной, не роняем приложение.
- **Экспорт:** диалог с прогрессом, ETA, «Отмена»; успех → «Готово, показать в папке»; ошибка → текст ffmpeg в свёрнутом блоке + «Повторить».
- Глобальный ErrorBoundary в renderer; `electron-unhandled`-подобная обработка в main (лог + диалог).

---

## 15. Тестирование

- **Домен (Vitest):** `timeline/trim/split/ripple/time` — таблично, ключевые инварианты (порядок, длительности, границы обрезки, разрез на краях, ripple без дыр).
- **Main-утилиты (Vitest):** `locate` (цепочка резолва), сборка аргументов `export` (snapshot командной строки), парсер прогресса/ffprobe.
- **E2E smoke (Playwright + Electron):** старт приложения, пустой экран, добавление тест-клипа (маленький сгенерированный ffmpeg-ом mp4), разрез, экспорт во временный файл, проверка что файл создан и валиден (ffprobe).
- `npm run check` = `tsc && eslint && vitest run && build`.

---

## 16. Сборка, запуск, упаковка

- `npm run dev` — electron-vite dev (HMR).
- `npm run build` — сборка main/preload/renderer.
- `npm run check` — tsc + lint + тесты + build.
- `npm run dist` — electron-builder (Windows NSIS + portable в первую очередь; mac/linux таргеты подготовлены).
- **ffmpeg в упаковке:** `ffmpeg-static`/`ffprobe-static` распаковываются из asar (`asarUnpack`), путь резолвится через `process.resourcesPath`. Бинарь ffmpeg (GPL) кладётся как отдельный исполняемый файл — приложение вызывает его как подпроцесс (см. §17).

---

## 17. Лицензирование (важно для open-source/портфолио)

- Код Insplicer — **MIT** (или Apache-2.0), чистая реализация. **Код LosslessCut (`example/`, GPL-2.0) не копируется**; используются только идеи/паттерны. `example/` — в `.gitignore`, в публикуемый репозиторий не входит.
- **ffmpeg** распространяется как **отдельный исполняемый файл**, вызывается через CLI-подпроцесс (не линкуется в наш код) — это не навязывает GPL нашему исходнику. В README указываем лицензию ffmpeg и используемую сборку; благодарность LosslessCut за вдохновение.

---

## 18. Объём v1 (DoD)

Готово = приложение собирается и запускается без ошибок, и пользователь может: добавить несколько видео (drag-n-drop и кнопкой) → увидеть их в медиатеке и на двух дорожках → переставить/перенести/свопнуть → обрезать края → разрезать по Ctrl+K → удалить → отменить/повторить → проиграть единый предпросмотр → экспортировать в один MP4 с прогрессом и получить корректный файл. Обе темы работают. Домен покрыт тестами, E2E-smoke зелёный.

---

## 19. Риски и снижение

| Риск | Снижение |
|---|---|
| Шов между клипами в превью | двойная буферизация `<video>`; fallback — кросс-фейд |
| Несовместимые исходники (кодек/fps/размер) | нормализация в `filter_complex` по построению; `anullsrc` для немых клипов |
| Долгий экспорт | пресеты crf/preset, честный прогресс + ETA + отмена, `+faststart` |
| Недоступность ffmpeg-бинаря | цепочка резолва (env→static→PATH), внятная ошибка с инструкцией |
| Возврат к «god-компоненту» | чистый `domain/`, стор вне UI, мелкие компоненты, lint-границы |
| Скачивание `ffmpeg-static` при install падает в офлайне | задокументировать env-override и системный ffmpeg как запасной путь |
```
