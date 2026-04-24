import { NextRequest, NextResponse } from 'next/server'

export async function POST(req: NextRequest) {
  try {
    const { results } = await req.json()

    if (!results || !Array.isArray(results)) {
      return NextResponse.json({ error: 'No results provided' }, { status: 400 })
    }

    const XLSX = await import('xlsx')

    const rows = results.map((r: Record<string, unknown>) => ({
      'Штрихкод': r.barcode || '',
      'Исходное наименование': r.source_name || '',
      'Новое наименование (ценник/приложение)': r.new_name || '',
      'Бренд': r.brand || '',
      'Сущность': r.entity || '',
      'Характеристика': r.characteristic || '',
      'Вес/Кол-во': r.weight_or_qty || '',
      'Family': r.our_family || '',
      'Категории': r.our_category || '',
      'Весовой': r.is_weighted ? 'Да' : 'Нет',
      'Статус': r.status || '',
      'Требует проверки': r.review_needed ? 'Да' : 'Нет',
      'Причина проверки': r.issue_reason || '',
      'Уверенность AI': r.confidence ? `${Math.round((r.confidence as number) * 100)}%` : '',
      'Источник данных': r.match_source || '',
    }))

    const wb = XLSX.utils.book_new()
    const ws = XLSX.utils.json_to_sheet(rows)

    // Column widths
    ws['!cols'] = [
      { wch: 18 }, { wch: 50 }, { wch: 60 }, { wch: 20 },
      { wch: 20 }, { wch: 30 }, { wch: 15 }, { wch: 30 },
      { wch: 40 }, { wch: 10 }, { wch: 12 }, { wch: 15 },
      { wch: 30 }, { wch: 15 }, { wch: 18 },
    ]

    XLSX.utils.book_append_sheet(wb, ws, 'Processed SKUs')

    // Review sheet
    const reviewRows = results.filter((r: Record<string, unknown>) => r.review_needed)
    if (reviewRows.length > 0) {
      const reviewWs = XLSX.utils.json_to_sheet(reviewRows.map((r: Record<string, unknown>) => ({
        'Штрихкод': r.barcode || '',
        'Исходное': r.source_name || '',
        'Предложенное': r.new_name || '',
        'Причина проверки': r.issue_reason || '',
        'Статус': r.status || '',
      })))
      XLSX.utils.book_append_sheet(wb, reviewWs, 'REVIEW_REQUIRED')
    }

    const buf = XLSX.write(wb, { type: 'buffer', bookType: 'xlsx' })

    return new NextResponse(buf, {
      headers: {
        'Content-Type': 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
        'Content-Disposition': `attachment; filename="airba_pim_processed_${Date.now()}.xlsx"`,
      },
    })
  } catch (err) {
    return NextResponse.json({ error: String(err) }, { status: 500 })
  }
}
