// Core PIM naming engine — Airba Fresh 2026 standard

export interface RawSKU {
  barcode?: string
  source_name: string
  brand?: string
  category?: string
  family?: string
  weight?: string
  description?: string
}

export interface ProcessedSKU {
  barcode: string
  source_name: string
  clean_source_name: string
  found_product_name: string
  our_category: string
  brand: string
  entity: string
  characteristic: string
  weight_or_qty: string
  is_weighted: boolean
  new_name: string
  match_source: 'internal_barcode' | 'supplier_spec' | 'official_web' | 'marketplace' | 'unresolved'
  status: 'ok' | 'partial' | 'review' | 'not_found' | 'duplicate'
  review_needed: boolean
  issue_reason: string
  duplicate_flag: boolean
  description: string
  price: string
  confidence: number
}

// Banned marketing words
const BANNED_WORDS = [
  'акция', 'скидка', 'выгодно', 'распродажа', 'хит', 'новинка',
  'лучший выбор', 'вкуснятина', 'в ассортименте', 'litre', 'kilo',
  'sale', 'promo', 'special', 'offer',
]

// Unit normalization map
const UNIT_MAP: Record<string, string> = {
  'gr': 'г', 'g': 'г', 'гр': 'г', 'грамм': 'г', 'gramm': 'г',
  'kg': 'кг', 'кило': 'кг', 'kilogram': 'кг',
  'ml': 'мл', 'мл': 'мл', 'milliliter': 'мл',
  'l': 'л', 'liter': 'л', 'litre': 'л', 'литр': 'л',
  'pcs': 'шт', 'шт': 'шт', 'штук': 'шт', 'pieces': 'шт',
}

// Brand corrections whitelist (common misspellings)
const BRAND_FIXES: Record<string, string> = {
  "lay's": "Lay's", "lays": "Lay's", "layz": "Lay's",
  "maccoffee": "MacCoffee", "mac coffee": "MacCoffee",
  "nestle": "Nestlé", "nestle'": "Nestlé",
  "milka": "Milka", "milca": "Milka",
  "airba fresh": "Airba Fresh", "airba": "Airba Fresh",
  "president": "President", "prezident": "President",
  "bonduelle": "Bonduelle", "bonduell": "Bonduelle",
}

export function normalizeBrand(raw: string): string {
  const lower = raw.toLowerCase().trim()
  return BRAND_FIXES[lower] || raw.trim()
}

export function normalizeWeight(text: string): string {
  // Extract weight patterns like "25,5 gr", "1.5l", "500мл", "20*25,5gr"
  const patterns = [
    /(\d+[,.]?\d*)\s*(кг|kg|г|gr|g|мл|ml|л|l|шт|pcs)/gi,
    /(\d+)\s*[xх×*]\s*(\d+[,.]?\d*)\s*(кг|kg|г|gr|g|мл|ml|л|l)/gi,
  ]

  for (const pattern of patterns) {
    const match = text.match(pattern)
    if (match) {
      let result = match[0]
      // Normalize unit
      for (const [from, to] of Object.entries(UNIT_MAP)) {
        result = result.replace(new RegExp(from, 'gi'), to)
      }
      // Fix decimal separator
      result = result.replace(/\./g, ',')
      return result.trim()
    }
  }
  return ''
}

export function removeBannedWords(text: string): string {
  let result = text
  for (const word of BANNED_WORDS) {
    result = result.replace(new RegExp(word, 'gi'), '')
  }
  return result.replace(/\s+/g, ' ').trim()
}

export function buildNewName(
  entity: string,
  brand: string,
  characteristic: string,
  weightOrQty: string,
  isWeighted: boolean
): string {
  const parts = [entity, brand]
  if (characteristic) parts.push(characteristic)
  if (isWeighted) {
    parts.push('кг')
  } else if (weightOrQty) {
    parts.push(weightOrQty)
  }
  return parts.filter(Boolean).join(' ').trim()
}

export function detectIsWeighted(text: string, family?: string): boolean {
  const weightedFamilies = ['af_meat_and_poultry_family', 'af_fish_family', 'af_cheese_family', 'af_weighted_candies_family']
  if (family && weightedFamilies.includes(family)) return true
  return /весовой|на вес|за кг/i.test(text)
}

export function matchFamily(categories: string[], knowledgeBase: KnowledgeBase): string {
  for (const cat of categories) {
    for (const [family, data] of Object.entries(knowledgeBase.families)) {
      if (data.categories.includes(cat)) return family
    }
  }
  return ''
}

export interface KnowledgeBase {
  families: Record<string, { count: number; sample_names: string[]; categories: string[] }>
  all_categories: string[]
  brands: Record<string, number>
  total_skus: number
}

let _kb: KnowledgeBase | null = null

export async function getKnowledgeBase(): Promise<KnowledgeBase> {
  if (_kb) return _kb
  const res = await fetch('/data/knowledge_base.json')
  _kb = await res.json()
  return _kb!
}
