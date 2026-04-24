'use client'
import { useState, useCallback } from 'react'
import { usePIMStore } from '@/lib/store'
import clsx from 'clsx'

export default function UploadPanel() {
  const { queue, addToQueue, clearQueue, addResults, setProcessing, setProgress, isProcessing, processingProgress } = usePIMStore()
  const [dragOver, setDragOver] = useState(false)
  const [manualInput, setManualInput] = useState('')
  const [tab, setTab] = useState<'file' | 'manual'>('file')
  const [parseError, setParseError] = useState('')

  const handleFile = useCallback(async (file: File) => {
    setParseError('')
    const ext = file.name.split('.').pop()?.toLowerCase()

    if (ext === 'xlsx' || ext === 'xls') {
      const fd = new FormData()
      fd.append('file', file)
      const res = await fetch('/api/parse-xlsx', { method: 'POST', body: fd })
      const data = await res.json()
      if (data.error) { setParseError(data.error); return }
      addToQueue(data.skus)
    } else if (ext === 'json') {
      const text = await file.text()
      try {
        const arr = JSON.parse(text)
        addToQueue(Array.isArray(arr) ? arr : [arr])
      } catch {
        setParseError('Невалидный JSON')
      }
    } else {
      setParseError('Поддерживаются файлы: .xlsx, .xls, .json')
    }
  }, [addToQueue])

  const handleDrop = useCallback((e: React.DragEvent) => {
    e.preventDefault()
    setDragOver(false)
    const file = e.dataTransfer.files[0]
    if (file) handleFile(file)
  }, [handleFile])

  const handleManualAdd = () => {
    const lines = manualInput.split('\n').map(l => l.trim()).filter(Boolean)
    const skus = lines.map(line => {
      const parts = line.split('\t')
      if (parts.length >= 2) {
        return { barcode: parts[0], source_name: parts[1], brand: parts[2] || '' }
      }
      // Check if it looks like a barcode
      if (/^\d{8,14}$/.test(line)) {
        return { barcode: line, source_name: '' }
      }
      return { source_name: line }
    })
    addToQueue(skus.filter(s => s.source_name || s.barcode))
    setManualInput('')
  }

  const processQueue = async () => {
    if (queue.length === 0) return
    setProcessing(true)
    setProgress(0)

    const BATCH_SIZE = 3
    const results = []
    const total = queue.length

    for (let i = 0; i < total; i += BATCH_SIZE) {
      const batch = queue.slice(i, i + BATCH_SIZE)
      const res = await fetch('/api/process-sku', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ skus: batch }),
      })
      const data = await res.json()
      if (data.results) results.push(...data.results)
      setProgress(Math.round(((i + batch.length) / total) * 100))
    }

    addResults(results)
    clearQueue()
    setProcessing(false)
    setProgress(0)
  }

  return (
    <div className="card space-y-4">
      <div className="flex items-center justify-between">
        <h2 className="text-sm font-semibold text-gray-900">Загрузка SKU</h2>
        <div className="flex gap-1 bg-gray-100 p-0.5 rounded-lg">
          {(['file', 'manual'] as const).map(t => (
            <button
              key={t}
              onClick={() => setTab(t)}
              className={clsx(
                'text-xs px-3 py-1 rounded-md transition-colors',
                tab === t ? 'bg-white text-gray-900 shadow-sm' : 'text-gray-500 hover:text-gray-700'
              )}
            >
              {t === 'file' ? 'Файл' : 'Вручную'}
            </button>
          ))}
        </div>
      </div>

      {tab === 'file' && (
        <div
          onDragOver={e => { e.preventDefault(); setDragOver(true) }}
          onDragLeave={() => setDragOver(false)}
          onDrop={handleDrop}
          className={clsx(
            'border-2 border-dashed rounded-xl p-8 text-center cursor-pointer transition-colors',
            dragOver ? 'border-emerald-400 bg-emerald-50' : 'border-gray-200 hover:border-gray-300'
          )}
          onClick={() => document.getElementById('file-input')?.click()}
        >
          <input
            id="file-input"
            type="file"
            accept=".xlsx,.xls,.json"
            className="hidden"
            onChange={e => e.target.files?.[0] && handleFile(e.target.files[0])}
          />
          <div className="text-2xl mb-2">📂</div>
          <div className="text-sm font-medium text-gray-700">Перетащите файл сюда</div>
          <div className="text-xs text-gray-400 mt-1">Поддерживаются: .xlsx (спецификации поставщиков), .json</div>
        </div>
      )}

      {tab === 'manual' && (
        <div className="space-y-2">
          <label className="label">Наименования (по одному на строку, или штрихкод TAB наименование)</label>
          <textarea
            value={manualInput}
            onChange={e => setManualInput(e.target.value)}
            className="input-field h-24 font-mono text-xs"
            placeholder={"Lays Сметана и Лук 150 г\n4606272060195\t Чипсы Lay's сметана лук 150г\nMacCoffee Di Torino 25.5 gr"}
          />
          <button onClick={handleManualAdd} className="btn-secondary text-xs" disabled={!manualInput.trim()}>
            Добавить в очередь
          </button>
        </div>
      )}

      {parseError && (
        <div className="text-xs text-red-600 bg-red-50 rounded-lg px-3 py-2">{parseError}</div>
      )}

      {queue.length > 0 && (
        <div className="flex items-center justify-between bg-amber-50 border border-amber-100 rounded-lg px-4 py-3">
          <div>
            <div className="text-sm font-medium text-amber-800">{queue.length} SKU в очереди</div>
            <div className="text-xs text-amber-600">Готово к обработке через Claude AI</div>
          </div>
          <div className="flex gap-2">
            <button onClick={clearQueue} className="text-xs text-amber-600 hover:text-amber-800 underline">
              Очистить
            </button>
            <button onClick={processQueue} disabled={isProcessing} className="btn-primary text-xs">
              {isProcessing ? `Обработка... ${processingProgress}%` : `Обработать`}
            </button>
          </div>
        </div>
      )}

      {isProcessing && (
        <div className="w-full bg-gray-100 rounded-full h-1.5">
          <div
            className="bg-emerald-500 h-1.5 rounded-full transition-all duration-300"
            style={{ width: `${processingProgress}%` }}
          />
        </div>
      )}
    </div>
  )
}
