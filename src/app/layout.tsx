import type { Metadata } from 'next'
import { Geist, Geist_Mono } from 'next/font/google'
import { AppHeader } from '@/components/app-header'
import { DialRoot } from 'dialkit'
import { InterfaceKit } from 'interface-kit/react'
import { Agentation } from 'agentation'
import './globals.css'
import 'dialkit/styles.css'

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
      <body className="min-h-full flex flex-col">
        <AppHeader />
        <main className="flex-1">{children}</main>
        {process.env.NODE_ENV === 'development' && (
          <DialRoot position="top-right" theme="dark" />
        )}
        {process.env.NODE_ENV === 'development' && <InterfaceKit />}
        {process.env.NODE_ENV === 'development' && <Agentation />}
      </body>
    </html>
  )
}
