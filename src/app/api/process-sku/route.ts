import { NextRequest, NextResponse } from 'next/server'
import fs from 'fs'
import path from 'path'

const SYSTEM_PROMPT = `Ты — Senior PIM Architect для Airba Fresh. Твоя задача: принять сырой SKU и вернуть структурированный JSON для загрузки в Akeneo.

ФОРМУЛА НЕЙМИНГА 2026: [Сущность] [Бренд] [Характеристика] [Вес/Объём]

ПРАВИЛА:
- Сущность: именительный падеж, единственное число
- Бренд: эталонное написание из справочника
- Запрещено: "Акция", "Скидка", "Выгодно", "Litre", "Kilo", "В ассортименте"
- Единицы: только г, кг, мл, л, шт
- Весовой товар (is_weighted: true): [Сущность] [Бренд] кг — без цифры

СТАТУСЫ:
- ok: полная уверенность, всё найдено
- partial: нейминг готов, но category или family неточные
- review: есть сомнения — используй review_needed: true и опиши issue_reason
- not_found: невозможно обработать

Верни ТОЛЬКО JSON-объект без пояснений. Структура:`

const RESPONSE_SCHEMA = `{
  "barcode": "string",
  "source_name": "string",
  "clean_source_name": "string",
  "found_product_name": "string",
  "our_category": "string",
  "brand": "string",
  "entity": "string",
  "characteristic": "string",
  "weight_or_qty": "string",
  "is_weighted": false,
  "new_name": "string",
  "match_source": "supplier_spec",
  "status": "ok",
  "review_needed": false,
  "issue_reason": "",
  "duplicate_flag": false,
  "description": "",
  "price": "",
  "confidence": 0.95
}`

function loadKnowledgeBase() {
  try {
    const kbPath = path.join(process.cwd(), 'public/data/knowledge_base.json')
    const raw = fs.readFileSync(kbPath, 'utf-8')
    return JSON.parse(raw)
  } catch {
    return null
  }
}

export async function POST(req: NextRequest) {
  const apiKey = process.env.ANTHROPIC_API_KEY
  if (!apiKey) {
    return NextResponse.json({ error: 'ANTHROPIC_API_KEY not configured' }, { status: 500 })
  }

  const body = await req.json()
  const { skus, mode = 'single' } = body

  if (!skus || !Array.isArray(skus) || skus.length === 0) {
    return NextResponse.json({ error: 'No SKUs provided' }, { status: 400 })
  }

  const kb = loadKnowledgeBase()
  const familiesList = kb ? Object.keys(kb.families).slice(0, 50).join(', ') : ''
  const categoriesList = kb ? kb.all_categories.slice(0, 80).join(', ') : ''
  const brandsList = kb ? Object.keys(kb.brands).slice(0, 40).join(', ') : ''

  const contextBlock = kb ? `
ВАЙТЛИСТ FAMILIES (используй только из этого списка):
${familiesList}

ВАЙТЛИСТ CATEGORIES (примеры):
${categoriesList}

ЭТАЛОННЫЕ БРЕНДЫ:
${brandsList}
` : ''

  const results = []

  for (const sku of skus) {
    const userMessage = `${contextBlock}

Обработай SKU:
${JSON.stringify(sku, null, 2)}

Верни JSON в формате:
${RESPONSE_SCHEMA}`

    try {
      const response = await fetch('https://api.anthropic.com/v1/messages', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'x-api-key': apiKey,
          'anthropic-version': '2023-06-01',
        },
        body: JSON.stringify({
          model: 'claude-sonnet-4-20250514',
          max_tokens: 1000,
          system: SYSTEM_PROMPT,
          messages: [{ role: 'user', content: userMessage }],
        }),
      })

      const data = await response.json()
      const text = data.content?.[0]?.text || ''

      // Parse JSON from response
      const jsonMatch = text.match(/\{[\s\S]*\}/)
      if (jsonMatch) {
        const parsed = JSON.parse(jsonMatch[0])
        results.push({ ...parsed, _raw_input: sku })
      } else {
        results.push({
          source_name: sku.source_name || '',
          status: 'not_found',
          review_needed: true,
          issue_reason: 'ai_parse_failed',
          new_name: '',
          _raw_input: sku,
        })
      }
    } catch (err) {
      results.push({
        source_name: sku.source_name || '',
        status: 'not_found',
        review_needed: true,
        issue_reason: 'api_error',
        new_name: '',
        error: String(err),
      })
    }
  }

  return NextResponse.json({ results, processed: results.length })
}
