# Airba Fresh PIM — система нейминга и категоризации

Веб-приложение для автоматической обработки SKU: исправление наименований по стандарту Airba Fresh 2026, присвоение family и категорий, экспорт в XLSX для Akeneo.

## Стек

- **Next.js 14** (App Router)
- **TypeScript**
- **Tailwind CSS**
- **Zustand** — state management с персистентностью в localStorage
- **Claude AI (claude-sonnet-4-20250514)** — ядро нейминга, сейчас поменял на gemini 2.5 flash API
- **SheetJS (xlsx)** — парсинг и экспорт Excel

## Архитектура

```
src/
├── app/
│   ├── api/
│   │   ├── process-sku/route.ts   ← POST: SKU → Claude → JSON
│   │   ├── parse-xlsx/route.ts    ← POST: файл поставщика → SKU[]
│   │   └── export-xlsx/route.ts   ← POST: результаты → XLSX для Akeneo
│   ├── layout.tsx
│   └── page.tsx
├── components/
│   ├── Header.tsx          ← статистика в шапке
│   ├── UploadPanel.tsx     ← загрузка файлов / ручной ввод
│   ├── ResultsTable.tsx    ← таблица с inline-редактированием
│   └── StatsDashboard.tsx  ← аналитика + история правок AI
└── lib/
    ├── pim-engine.ts       ← ядро нейминга (чистые функции)
    └── store.ts            ← Zustand store + история обучения
public/
└── data/
    ├── knowledge_base.json   ← families, categories, brands (173 families, 363 cat)
    └── catalog_sample.json   ← 200 SKU из каталога для демо
```

## Быстрый старт (локально)

```bash
# 1. Клонировать репозиторий
git clone https://github.com/YOUR_ORG/airba-pim.git
cd airba-pim

# 2. Установить зависимости
npm install

# 3. Настроить переменные окружения
cp .env.example .env.local
# Отредактируй .env.local — вставь свой ANTHROPIC_API_KEY

# 4. Запустить в режиме разработки
npm run dev
# Открой http://localhost:3000
```

## Деплой на Vercel

### Через Vercel CLI
```bash
npm i -g vercel
vercel
# Следуй инструкциям в терминале
```

### Через GitHub интеграцию
1. Запушь код в GitHub репозиторий
2. Открой [vercel.com](https://vercel.com) → New Project
3. Импортируй репозиторий
4. В разделе **Environment Variables** добавь:
   - `ANTHROPIC_API_KEY` = `sk-ant-xxxxxxxx`
5. Нажми **Deploy**

### Environment Variables (обязательно)

| Переменная | Описание |
|---|---|
| `ANTHROPIC_API_KEY` | Ключ от [console.anthropic.com](https://console.anthropic.com) |

## Как использовать

### 1. Загрузка спецификаций поставщиков
- Перетащи `.xlsx` файл от поставщика в зону загрузки
- Система автоматически распознаёт колонки: наименование, штрихкод, бренд, вес
- Файл парсится → SKU попадают в очередь

### 2. Обработка через Claude AI
- Нажми **«Обработать»** — Claude применяет формулу нейминга к каждому SKU
- Для каждого SKU возвращается: новое наименование, family, категории, статус
- Батчами по 3 SKU с прогресс-баром

### 3. Инлайн-редактирование и обучение
- Наведи на строку → появляются кнопки редактирования
- Исправь наименование → правка сохраняется в **историю обучения**
- История правок видна в панели «Обучение AI» — это данные для fine-tuning

### 4. Экспорт в XLSX
- Кнопка **«↓ Экспорт XLSX»** → скачивает файл с двумя листами:
  - `Processed SKUs` — все обработанные товары
  - `REVIEW_REQUIRED` — только товары с флагом review

## Формула нейминга Airba Fresh 2026

```
[Сущность] [Бренд] [Характеристика] [Вес/Объём]
```

**Правила:**
- Сущность: именительный падеж, единственное число
- Бренд: только эталонное написание из справочника
- Единицы: г, кг, мл, л, шт (не gr, не ml, не литр)
- Запрещено: Акция, Скидка, В ассортименте, Litre, Kilo
- Весовой товар: `[Сущность] [Бренд] кг` — без цифры

**Примеры:**
| Исходное | Исправленное |
|---|---|
| `MacCoffee Di Torino Salted Caramel 20*20*25,5 gr` | `Напиток кофейный MacCoffee Di Torino соленая карамель 3-в-1 25,5 г` |
| `Layz Creme 150gr PROMO` | `Чипсы Lay's сметана лук 150 г` |
| `Cheese PREMIUM 100g` | `Сыр [Бренд] 100 г` |

## Обновление knowledge base

При получении новых файлов families/атрибутов из Akeneo:

```bash
# Положи новый файл в public/data/
# Запусти скрипт обновления:
node scripts/update-kb.js путь/к/новому/файлу.xlsx
```

## Roadmap

- [ ] Поддержка multisheet XLSX (несколько поставщиков)
- [ ] Автоматический lookup штрихкода через Open Food Facts API
- [ ] Batch обработка через Claude Files API (1000+ SKU)
- [ ] Fine-tuning на накопленных правках
- [ ] Интеграция с Akeneo REST API (прямой push)
- [ ] История версий наименований (audit log)
