import { NextRequest, NextResponse } from 'next/server'
import fs from 'fs'
import path from 'path'

const SYSTEM_PROMPT = `Ты — Senior PIM Architect для Airba Fresh. Твоя задача: принять сырой SKU и вернуть структурированный JSON для загрузки в Akeneo.

ФОРМУЛА НЕЙМИНГА 2026: [Сущность] [Бренд] [Характеристика] [Вес/Объём]

ПРАВИЛА:
- Сущность: именительный падеж, единственное число на русском языке
- Бренд: эталонное написание из справочника
- Запрещено: "Акция", "Скидка", "Выгодно", "Litre", "Kilo", "В ассортименте"
- Единицы: только г, кг, мл, л, шт
- Весовой товар (is_weighted: true): [Сущность] [Бренд] кг — без цифры
- Характеристику пиши на русском (Salted Caramel → соленая карамель)

СТАТУСЫ:
- ok: полная уверенность, всё найдено
- partial: нейминг готов, но category или family неточные
- review: есть сомнения — используй review_needed: true и опиши issue_reason
- not_found: невозможно обработать

ВАЖНО: Верни ТОЛЬКО валидный JSON-объект. Без markdown, без \`\`\`json, без пояснений. Начинай сразу с {`

const RESPONSE_SCHEMA = `{
  "barcode": "string",
  "source_name": "string",
  "clean_source_name": "string",
  "found_product_name": "string",
  "our_category": "string",
  "our_family": "string",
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
  "confidence": 0.90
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
  const apiKey = process.env.GEMINI_API_KEY
  if (!apiKey) {
    return NextResponse.json({
      error: 'GEMINI_API_KEY not configured. Add it in Vercel → Settings → Environment Variables.'
    }, { status: 500 })
  }

  const body = await req.json()
  const { skus } = body

  if (!skus || !Array.isArray(skus) || skus.length === 0) {
    return NextResponse.json({ error: 'No SKUs provided' }, { status: 400 })
  }

  const kb = loadKnowledgeBase()
  const familiesList = kb ? Object.keys(kb.families).slice(0, 60).join(', ') : ''
  const categoriesList = kb ? kb.all_categories.slice(0, 80).join(', ') : ''
  const brandsList = kb ? Object.keys(kb.brands).slice(0, 50).join(', ') : ''

  const contextBlock = kb ? `
ВАЙТЛИСТ FAMILIES (используй ТОЛЬКО из этого списка для поля our_family):
${familiesList}

ВАЙТЛИСТ CATEGORIES (используй из этого списка для поля our_category):
${categoriesList}

ЭТАЛОННЫЕ БРЕНДЫ (используй точное написание):
${brandsList}
` : ''

  const results = []

  for (const sku of skus) {
    const prompt = `${SYSTEM_PROMPT}

${contextBlock}

Обработай SKU:
${JSON.stringify(sku, null, 2)}

Верни JSON строго в этом формате (только объект, без markdown):
${RESPONSE_SCHEMA}`

    try {
      const response = await fetch(
        `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent?key=${apiKey}`,
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            contents: [{ parts: [{ text: prompt }] }],
            generationConfig: {
              temperature: 0.1,
              maxOutputTokens: 1000,
              responseMimeType: 'application/json',
            },
          }),
        }
      )

      const data = await response.json()

      if (!response.ok) {
        throw new Error(data.error?.message || 'Gemini API error')
      }

      const text = data.candidates?.[0]?.content?.parts?.[0]?.text || ''

    let parsed
      try {
        // Strip markdown code blocks if present
        const clean = text
          .replace(/^```json\s*/i, '')
          .replace(/^```\s*/i, '')
          .replace(/```\s*$/i, '')
          .trim()
        parsed = JSON.parse(clean)
      } catch {
        const jsonMatch = text.match(/\{[\s\S]*\}/)
        if (jsonMatch) {
          try {
            parsed = JSON.parse(jsonMatch[0])
          } catch {
            throw new Error('JSON parse failed')
          }
        } else {
          throw new Error('JSON parse failed')
        }
      }

      results.push({
        ...parsed,
        barcode: parsed.barcode || sku.barcode || '',
        source_name: parsed.source_name || sku.source_name || '',
        _raw_input: sku,
        _processed_at: new Date().toISOString(),
      })

    } catch (err) {
      results.push({
        barcode: sku.barcode || '',
        source_name: sku.source_name || '',
        new_name: '',
        brand: sku.brand || '',
        entity: '',
        characteristic: '',
        weight_or_qty: '',
        is_weighted: false,
        our_category: '',
        our_family: '',
        status: 'not_found',
        review_needed: true,
        issue_reason: `api_error: ${String(err)}`,
        duplicate_flag: false,
        match_source: 'unresolved',
        description: '',
        price: '',
        confidence: 0,
        _raw_input: sku,
      })
    }
  }

  return NextResponse.json({ results, processed: results.length })
}
