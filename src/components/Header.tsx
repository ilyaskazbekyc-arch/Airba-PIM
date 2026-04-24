'use client'
import { usePIMStore } from '@/lib/store'

export default function Header() {
  const { stats } = usePIMStore()

  return (
    <header className="bg-white border-b border-gray-200 px-6 py-3 flex items-center gap-4">
      <div className="flex items-center gap-3">
        <div className="w-8 h-8 rounded-lg bg-emerald-600 flex items-center justify-center text-white text-xs font-semibold">
          AF
        </div>
        <div>
          <div className="text-sm font-semibold text-gray-900">Airba Fresh PIM</div>
          <div className="text-xs text-gray-400">система нейминга и категоризации</div>
        </div>
      </div>

      <div className="ml-auto flex items-center gap-6 text-xs text-gray-500">
        <span>
          <span className="font-medium text-gray-900">{stats.total}</span> SKU обработано
        </span>
        <span className="text-emerald-600">
          <span className="font-medium">{stats.ok}</span> ok
        </span>
        <span className="text-amber-600">
          <span className="font-medium">{stats.review}</span> review
        </span>
        <span className="text-red-500">
          <span className="font-medium">{stats.error}</span> ошибок
        </span>

        <div className="flex items-center gap-1.5">
          <div className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse" />
          <span className="text-emerald-600 font-medium">Claude AI</span>
        </div>
      </div>
    </header>
  )
}
