import { NextRequest, NextResponse } from 'next/server'

export async function POST(req: NextRequest) {
  try {
    const formData = await req.formData()
    const file = formData.get('file') as File

    if (!file) {
      return NextResponse.json({ error: 'No file uploaded' }, { status: 400 })
    }

    const buffer = Buffer.from(await file.arrayBuffer())

    // Dynamic import to avoid SSR issues
    const XLSX = await import('xlsx')
    const wb = XLSX.read(buffer, { type: 'buffer' })
    const sheetName = wb.SheetNames[0]
    const ws = wb.Sheets[sheetName]
    const rows: Record<string, string>[] = XLSX.utils.sheet_to_json(ws, { defval: '' })

    // Map supplier spec columns to our SKU format
    const skus = rows.map((row) => {
      // Try to detect column names flexibly
      const barcode =
        row['Штри-код1 (Основной)'] || row['Штрихкод'] || row['barcode'] || row['EAN'] || ''
      const sourceName =
        row['Наименование товара'] || row['Наименование для ценника'] || row['name'] || ''
      const brand =
        row['Торгова марка / Бренд'] || row['Бренд'] || row['brand'] || ''
      const weight =
        row['Нетто для ед.изм. в килграммах'] || row['Вес нетто'] || row['weight'] || ''
      const qty =
        row['Кол-во штук в упаковке'] || row['Количество'] || ''
      const description =
        row['Описание продукции'] || row['Описание'] || ''
      const composition =
        row['Состав'] || row['СоставТовара'] || ''
      const category =
        row['Наименование Категории WMS'] || row['Категория'] || ''
      const unit =
        row['Ед. измерения'] || ''
      const price =
        row['Цена закупочная'] || ''

      return {
        barcode: String(barcode).trim(),
        source_name: String(sourceName).trim(),
        brand: String(brand).trim(),
        weight_kg: String(weight).trim(),
        qty_per_pack: String(qty).trim(),
        unit: String(unit).trim(),
        description: String(description).trim(),
        composition: String(composition).trim(),
        supplier_category: String(category).trim(),
        price: String(price).trim(),
        _raw_row: row,
      }
    }).filter(s => s.source_name)

    return NextResponse.json({
      skus,
      total: skus.length,
      sheet_name: sheetName,
      columns: Object.keys(rows[0] || {}),
    })
  } catch (err) {
    return NextResponse.json({ error: String(err) }, { status: 500 })
  }
}
