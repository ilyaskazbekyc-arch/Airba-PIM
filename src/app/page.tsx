'use client'
import Header from '@/components/Header'
import UploadPanel from '@/components/UploadPanel'
import ResultsTable from '@/components/ResultsTable'
import StatsDashboard from '@/components/StatsDashboard'
import { usePIMStore } from '@/lib/store'

export default function Home() {
  const { clearResults } = usePIMStore()

  return (
    <div className="min-h-screen bg-gray-50">
      <Header />
      <main className="max-w-screen-xl mx-auto px-4 py-6">
        <div className="flex gap-6">
          {/* Left sidebar */}
          <div className="w-72 shrink-0 space-y-4">
            <UploadPanel />
            <StatsDashboard />
            <div className="card">
              <div className="text-xs font-semibold text-gray-700 mb-2">Формула нейминга 2026</div>
              <div className="font-mono text-xs bg-gray-50 rounded-lg p-3 text-gray-600 border border-gray-100">
                [Сущность] [Бренд]<br />
                [Характеристика]<br />
                [Вес/Объём]
              </div>
              <div className="mt-3 text-xs text-gray-400 space-y-1">
                <div>• Только г, кг, мл, л, шт</div>
                <div>• Запрещено: Акция, Скидка, Litre</div>
                <div>• Весовой: без цифры, только кг</div>
              </div>
            </div>
            <button
              onClick={clearResults}
              className="btn-secondary text-xs w-full"
            >
              Очистить результаты
            </button>
          </div>

          {/* Main content */}
          <div className="flex-1 min-w-0">
            <ResultsTable />
          </div>
        </div>
      </main>
    </div>
  )
}
