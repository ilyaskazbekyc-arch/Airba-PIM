'use client'
import { usePIMStore } from '@/lib/store'

export default function StatsDashboard() {
  const { stats, processedSkus, corrections } = usePIMStore()

  const byFamily = processedSkus.reduce<Record<string, number>>((acc, s) => {
    const f = s.our_family || 'unknown'
    acc[f] = (acc[f] || 0) + 1
    return acc
  }, {})

  const topFamilies = Object.entries(byFamily)
    .sort(([, a], [, b]) => b - a)
    .slice(0, 5)

  const avgConfidence = processedSkus.length
    ? Math.round(processedSkus.reduce((s, x) => s + (x.confidence || 0), 0) / processedSkus.length * 100)
    : 0

  return (
    <div className="space-y-4">
      <div className="grid grid-cols-2 gap-3">
        <div className="card">
          <div className="text-xs text-gray-400 mb-1">Обработано</div>
          <div className="text-2xl font-semibold text-gray-900">{stats.total}</div>
          <div className="text-xs text-gray-400">SKU</div>
        </div>
        <div className="card">
          <div className="text-xs text-gray-400 mb-1">Уверенность AI</div>
          <div className="text-2xl font-semibold text-emerald-600">{avgConfidence}%</div>
          <div className="text-xs text-gray-400">среднее</div>
        </div>
        <div className="card">
          <div className="text-xs text-gray-400 mb-1">OK</div>
          <div className="text-2xl font-semibold text-emerald-600">{stats.ok}</div>
          <div className="w-full bg-gray-100 rounded-full h-1 mt-2">
            <div
              className="bg-emerald-500 h-1 rounded-full"
              style={{ width: `${stats.total ? (stats.ok / stats.total) * 100 : 0}%` }}
            />
          </div>
        </div>
        <div className="card">
          <div className="text-xs text-gray-400 mb-1">Review</div>
          <div className="text-2xl font-semibold text-amber-500">{stats.review}</div>
          <div className="w-full bg-gray-100 rounded-full h-1 mt-2">
            <div
              className="bg-amber-400 h-1 rounded-full"
              style={{ width: `${stats.total ? (stats.review / stats.total) * 100 : 0}%` }}
            />
          </div>
        </div>
      </div>

      {topFamilies.length > 0 && (
        <div className="card">
          <div className="text-xs font-semibold text-gray-700 mb-3">Топ families</div>
          <div className="space-y-2">
            {topFamilies.map(([family, count]) => (
              <div key={family}>
                <div className="flex justify-between text-xs mb-0.5">
                  <span className="text-gray-600 mono truncate">{family.replace('af_', '').replace('_family', '')}</span>
                  <span className="text-gray-400">{count}</span>
                </div>
                <div className="w-full bg-gray-100 rounded-full h-1">
                  <div
                    className="bg-emerald-400 h-1 rounded-full"
                    style={{ width: `${(count / stats.total) * 100}%` }}
                  />
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      <div className="card">
        <div className="text-xs font-semibold text-gray-700 mb-3">
          Обучение AI <span className="font-normal text-gray-400">({corrections.length} правок)</span>
        </div>
        {corrections.length === 0 ? (
          <div className="text-xs text-gray-400">Правок пока нет. Редактируй наименования — AI будет учиться на правках.</div>
        ) : (
          <div className="space-y-2 max-h-40 overflow-y-auto">
            {corrections.slice(0, 10).map((c, i) => (
              <div key={i} className="text-xs border-l-2 border-emerald-200 pl-2">
                <div className="text-gray-400 line-through truncate">{c.original_new_name}</div>
                <div className="text-gray-800 truncate">{c.corrected_new_name}</div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  )
}
