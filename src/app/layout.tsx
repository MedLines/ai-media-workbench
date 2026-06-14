import type { Metadata } from 'next'
import { Geist, Geist_Mono } from 'next/font/google'
import { AppHeader } from '@/components/app-header'
import { InterfaceKit } from 'interface-kit/react'
import { Agentation } from 'agentation'
import './globals.css'

const geistSans = Geist({
  variable: '--font-geist-sans',
  subsets: ['latin'],
})

const geistMono = Geist_Mono({
  variable: '--font-geist-mono',
  subsets: ['latin'],
})

export const metadata: Metadata = {
  title: 'AI-Media Workbench',
  description: 'Local-first audio/video to searchable transcripts',
  icons: {
    apple: '/logo.webp',
  },
}

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode
}>) {
  return (
    <html
      lang="en"
      className={`${geistSans.variable} ${geistMono.variable} h-full antialiased`}
    >
      <body className="flex h-dvh flex-col bg-app-bg text-text-primary">
        <AppHeader />
        <main className="scrollbar-page flex min-h-0 flex-1 flex-col overflow-y-auto">{children}</main>
        {process.env.NODE_ENV === 'development' && <InterfaceKit />}
        {process.env.NODE_ENV === 'development' && <Agentation />}
      </body>
    </html>
  )
}
