import type { Metadata } from 'next'
import './globals.css'

export const metadata: Metadata = {
  title: 'Airba Fresh PIM — система нейминга',
  description: 'Автоматическая обработка и нейминг SKU для Airba Fresh',
}

export default function RootLayout({
  children,
}: {
  children: React.ReactNode
}) {
  return (
    <html lang="ru">
      <body className="min-h-screen bg-gray-50">{children}</body>
    </html>
  )
}
