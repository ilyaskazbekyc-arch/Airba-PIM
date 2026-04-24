import { create } from 'zustand'
import { persist } from 'zustand/middleware'

export interface ProcessedSKU {
  barcode: string
  source_name: string
  clean_source_name?: string
  found_product_name?: string
  our_category: string
  our_family?: string
  brand: string
  entity: string
  characteristic: string
  weight_or_qty: string
  is_weighted: boolean
  new_name: string
  match_source: string
  status: 'ok' | 'partial' | 'review' | 'not_found' | 'duplicate'
  review_needed: boolean
  issue_reason: string
  duplicate_flag: boolean
  description: string
  price: string
  confidence?: number
  _processed_at?: string
  _manually_edited?: boolean
}

export interface RawSKU {
  barcode?: string
  source_name: string
  brand?: string
  weight_kg?: string
  qty_per_pack?: string
  unit?: string
  description?: string
  composition?: string
  supplier_category?: string
  price?: string
}

interface PIMStore {
  // Data
  processedSkus: ProcessedSKU[]
  queue: RawSKU[]
  isProcessing: boolean
  processingProgress: number

  // Stats
  stats: {
    total: number
    ok: number
    review: number
    error: number
  }

  // Learning memory — corrections history
  corrections: Array<{
    source_name: string
    original_new_name: string
    corrected_new_name: string
    corrected_at: string
    brand?: string
    entity?: string
  }>

  // Actions
  addToQueue: (skus: RawSKU[]) => void
  clearQueue: () => void
  setProcessing: (v: boolean) => void
  setProgress: (v: number) => void
  addResults: (results: ProcessedSKU[]) => void
  updateSku: (barcode: string, sourceName: string, updates: Partial<ProcessedSKU>) => void
  deleteSku: (barcode: string, sourceName: string) => void
  saveCorrection: (correction: PIMStore['corrections'][0]) => void
  clearResults: () => void
  recalcStats: () => void
}

export const usePIMStore = create<PIMStore>()(
  persist(
    (set, get) => ({
      processedSkus: [],
      queue: [],
      isProcessing: false,
      processingProgress: 0,
      stats: { total: 0, ok: 0, review: 0, error: 0 },
      corrections: [],

      addToQueue: (skus) => set(s => ({ queue: [...s.queue, ...skus] })),
      clearQueue: () => set({ queue: [] }),
      setProcessing: (v) => set({ isProcessing: v }),
      setProgress: (v) => set({ processingProgress: v }),

      addResults: (results) => {
        set(s => {
          const existing = new Map(s.processedSkus.map(x => [x.barcode + x.source_name, x]))
          for (const r of results) {
            const key = r.barcode + r.source_name
            existing.set(key, { ...r, _processed_at: new Date().toISOString() })
          }
          const all = Array.from(existing.values())
          return { processedSkus: all }
        })
        get().recalcStats()
      },

      updateSku: (barcode, sourceName, updates) => {
        set(s => ({
          processedSkus: s.processedSkus.map(x =>
            x.barcode === barcode && x.source_name === sourceName
              ? { ...x, ...updates, _manually_edited: true }
              : x
          ),
        }))
        get().recalcStats()
      },

      deleteSku: (barcode, sourceName) => {
        set(s => ({
          processedSkus: s.processedSkus.filter(
            x => !(x.barcode === barcode && x.source_name === sourceName)
          ),
        }))
        get().recalcStats()
      },

      saveCorrection: (correction) => {
        set(s => ({ corrections: [correction, ...s.corrections].slice(0, 500) }))
      },

      clearResults: () => set({ processedSkus: [], stats: { total: 0, ok: 0, review: 0, error: 0 } }),

      recalcStats: () => {
        const skus = get().processedSkus
        set({
          stats: {
            total: skus.length,
            ok: skus.filter(x => x.status === 'ok').length,
            review: skus.filter(x => x.review_needed).length,
            error: skus.filter(x => x.status === 'not_found').length,
          },
        })
      },
    }),
    {
      name: 'airba-pim-store',
      partialize: (s) => ({
        processedSkus: s.processedSkus,
        corrections: s.corrections,
        stats: s.stats,
      }),
    }
  )
)
