'use client'
import { useState, useMemo } from 'react'
import { usePIMStore, ProcessedSKU } from '@/lib/store'
import clsx from 'clsx'

const STATUS_COLORS = {
  ok: 'badge-ok',
  partial: 'badge-review',
  review: 'badge-review',
  not_found: 'badge-error',
  duplicate: 'badge-error',
}

function EditRow({ sku, onSave, onCancel }: {
  sku: ProcessedSKU
  onSave: (updates: Partial<ProcessedSKU>) => void
  onCancel: () => void
}) {
  const [newName, setNewName] = useState(sku.new_name)
  const [brand, setBrand] = useState(sku.brand)
  const [entity, setEntity] = useState(sku.entity)
  const [characteristic, setCharacteristic] = useState(sku.characteristic)
  const [weightOrQty, setWeightOrQty] = useState(sku.weight_or_qty)
  const [ourCategory, setOurCategory] = useState(sku.our_category)
  const [status, setStatus] = useState(sku.status)

  return (
    <tr className="bg-blue-50">
      <td className="px-4 py-3 text-xs mono text-gray-500">{sku.barcode || '—'}</td>
      <td className="px-4 py-3 text-xs text-gray-500 max-w-xs">{sku.source_name}</td>
      <td className="px-4 py-3" colSpan={4}>
        <div className="grid grid-cols-2 gap-2">
          <div>
            <label className="label">Новое наименование</label>
            <input value={newName} onChange={e => setNewName(e.target.value)} className="input-field text-xs" />
          </div>
          <div>
            <label className="label">Бренд</label>
            <input value={brand} onChange={e => setBrand(e.target.value)} className="input-field text-xs" />
          </div>
          <div>
            <label className="label">Сущность</label>
            <input value={entity} onChange={e => setEntity(e.target.value)} className="input-field text-xs" />
          </div>
          <div>
            <label className="label">Характеристика</label>
            <input value={characteristic} onChange={e => setCharacteristic(e.target.value)} className="input-field text-xs" />
          </div>
          <div>
            <label className="label">Вес/Кол-во</label>
            <input value={weightOrQty} onChange={e => setWeightOrQty(e.target.value)} className="input-field text-xs" />
          </div>
          <div>
            <label className="label">Категория</label>
            <input value={ourCategory} onChange={e => setOurCategory(e.target.value)} className="input-field text-xs" />
          </div>
        </div>
        <div className="flex gap-2 mt-3">
          <button
            onClick={() => onSave({ new_name: newName, brand, entity, characteristic, weight_or_qty: weightOrQty, our_category: ourCategory, status })}
            className="btn-primary text-xs"
          >
            Сохранить
          </button>
          <button onClick={onCancel} className="btn-secondary text-xs">Отмена</button>
        </div>
      </td>
      <td />
    </tr>
  )
}

export default function ResultsTable() {
  const { processedSkus, updateSku, deleteSku, saveCorrection } = usePIMStore()
  const [editingKey, setEditingKey] = useState<string | null>(null)
  const [filter, setFilter] = useState<'all' | 'review' | 'ok' | 'error'>('all')
  const [search, setSearch] = useState('')
  const [sortField, setSortField] = useState<'status' | 'brand' | 'confidence'>('status')

  const filtered = useMemo(() => {
    let result = [...processedSkus]

    if (filter === 'review') result = result.filter(x => x.review_needed)
    else if (filter === 'ok') result = result.filter(x => x.status === 'ok')
    else if (filter === 'error') result = result.filter(x => x.status === 'not_found')

    if (search) {
      const q = search.toLowerCase()
      result = result.filter(x =>
        x.source_name?.toLowerCase().includes(q) ||
        x.new_name?.toLowerCase().includes(q) ||
        x.brand?.toLowerCase().includes(q) ||
        x.barcode?.includes(q)
      )
    }

    result.sort((a, b) => {
      if (sortField === 'status') {
        const order = { review: 0, not_found: 1, partial: 2, ok: 3, duplicate: 4 }
        return (order[a.status] ?? 5) - (order[b.status] ?? 5)
      }
      if (sortField === 'confidence') return (b.confidence || 0) - (a.confidence || 0)
      return (a.brand || '').localeCompare(b.brand || '')
    })

    return result
  }, [processedSkus, filter, search, sortField])

  const handleSave = (sku: ProcessedSKU, updates: Partial<ProcessedSKU>) => {
    if (updates.new_name && updates.new_name !== sku.new_name) {
      saveCorrection({
        source_name: sku.source_name,
        original_new_name: sku.new_name,
        corrected_new_name: updates.new_name,
        corrected_at: new Date().toISOString(),
        brand: updates.brand || sku.brand,
        entity: updates.entity || sku.entity,
      })
    }
    updateSku(sku.barcode, sku.source_name, { ...updates, status: 'ok', review_needed: false, issue_reason: '' })
    setEditingKey(null)
  }

  const exportXlsx = async () => {
    const res = await fetch('/api/export-xlsx', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ results: processedSkus }),
    })
    const blob = await res.blob()
    const url = URL.createObjectURL(blob)
    const a = document.createElement('a')
    a.href = url
    a.download = `airba_pim_${Date.now()}.xlsx`
    a.click()
  }

  if (processedSkus.length === 0) {
    return (
      <div className="card text-center py-16">
        <div className="text-4xl mb-3">📋</div>
        <div className="text-sm font-medium text-gray-600">Нет обработанных SKU</div>
        <div className="text-xs text-gray-400 mt-1">Загрузите файл или введите наименования вручную</div>
      </div>
    )
  }

  return (
    <div className="card">
      <div className="flex items-center gap-3 mb-4 flex-wrap">
        <h2 className="text-sm font-semibold text-gray-900">
          Результаты <span className="text-gray-400 font-normal">({filtered.length} из {processedSkus.length})</span>
        </h2>

        <div className="flex gap-1 ml-2">
          {(['all', 'ok', 'review', 'error'] as const).map(f => (
            <button
              key={f}
              onClick={() => setFilter(f)}
              className={clsx(
                'text-xs px-2.5 py-1 rounded-md transition-colors',
                filter === f ? 'bg-gray-900 text-white' : 'bg-gray-100 text-gray-600 hover:bg-gray-200'
              )}
            >
              {f === 'all' ? 'Все' : f === 'review' ? 'Review' : f === 'ok' ? 'OK' : 'Ошибки'}
            </button>
          ))}
        </div>

        <input
          type="text"
          placeholder="Поиск по названию, бренду, ШК..."
          value={search}
          onChange={e => setSearch(e.target.value)}
          className="input-field text-xs ml-auto"
          style={{ maxWidth: 240 }}
        />

        <select
          value={sortField}
          onChange={e => setSortField(e.target.value as typeof sortField)}
          className="input-field text-xs"
          style={{ maxWidth: 130 }}
        >
          <option value="status">Сорт: статус</option>
          <option value="brand">Сорт: бренд</option>
          <option value="confidence">Сорт: уверенность</option>
        </select>

        <button onClick={exportXlsx} className="btn-secondary text-xs">
          ↓ Экспорт XLSX
        </button>
      </div>

      <div className="overflow-x-auto">
        <table className="w-full text-xs">
          <thead>
            <tr className="border-b border-gray-100">
              <th className="text-left px-4 py-2 text-gray-400 font-medium w-36">Штрихкод</th>
              <th className="text-left px-4 py-2 text-gray-400 font-medium">Исходное</th>
              <th className="text-left px-4 py-2 text-gray-400 font-medium">Новое наименование</th>
              <th className="text-left px-4 py-2 text-gray-400 font-medium w-24">Бренд</th>
              <th className="text-left px-4 py-2 text-gray-400 font-medium w-20">Статус</th>
              <th className="text-left px-4 py-2 text-gray-400 font-medium w-24">Family</th>
              <th className="px-4 py-2 w-20" />
            </tr>
          </thead>
          <tbody>
            {filtered.map((sku) => {
              const key = sku.barcode + sku.source_name
              if (editingKey === key) {
                return (
                  <EditRow
                    key={key}
                    sku={sku}
                    onSave={(updates) => handleSave(sku, updates)}
                    onCancel={() => setEditingKey(null)}
                  />
                )
              }
              return (
                <tr key={key} className="border-b border-gray-50 hover:bg-gray-50 group">
                  <td className="px-4 py-3 mono text-gray-400">{sku.barcode || '—'}</td>
                  <td className="px-4 py-3 text-gray-400 max-w-xs">
                    <span className="line-clamp-2">{sku.source_name}</span>
                  </td>
                  <td className="px-4 py-3 font-medium text-gray-900">
                    <div>{sku.new_name}</div>
                    {sku.review_needed && sku.issue_reason && (
                      <div className="text-amber-600 text-xs mt-0.5">⚠ {sku.issue_reason}</div>
                    )}
                    {sku._manually_edited && (
                      <div className="text-blue-500 text-xs mt-0.5">✎ отредактировано</div>
                    )}
                  </td>
                  <td className="px-4 py-3 text-gray-700">{sku.brand}</td>
                  <td className="px-4 py-3">
                    <span className={STATUS_COLORS[sku.status] || 'badge-review'}>
                      {sku.status}
                    </span>
                    {sku.confidence !== undefined && (
                      <div className="text-gray-300 text-xs mt-1">{Math.round(sku.confidence * 100)}%</div>
                    )}
                  </td>
                  <td className="px-4 py-3 mono text-gray-400 text-xs">
                    {(sku.our_family || sku.our_category || '').split(',')[0].trim()}
                  </td>
                  <td className="px-4 py-3">
                    <div className="flex gap-2 opacity-0 group-hover:opacity-100 transition-opacity">
                      <button
                        onClick={() => setEditingKey(key)}
                        className="text-gray-400 hover:text-gray-700 text-xs"
                        title="Редактировать"
                      >✎</button>
                      <button
                        onClick={() => deleteSku(sku.barcode, sku.source_name)}
                        className="text-gray-300 hover:text-red-500 text-xs"
                        title="Удалить"
                      >✕</button>
                    </div>
                  </td>
                </tr>
              )
            })}
          </tbody>
        </table>
      </div>
    </div>
  )
}
