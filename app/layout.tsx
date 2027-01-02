import type { Metadata, Viewport } from 'next'
import './globals.css'
import './workspace.css'
import './refined.css'
import './popups.css'
import {PopupHost} from '@/components/PopupHost'
import { AppErrorBoundary } from '@/components/ErrorBoundary'

const description = 'Private local AI chat with built-in Qwen3.5'

export const metadata: Metadata = {
  title: 'X1 Chat',
  description,
  applicationName: 'X1 Chat',
  manifest: '/manifest.json',
  metadataBase: new URL(process.env.NEXT_PUBLIC_SITE_URL || 'https://x1-chat-0x-mudit.vercel.app'),
  icons: {
    icon: [
      { url: '/icons/icon-192.png', sizes: '192x192', type: 'image/png' },
      { url: '/icons/icon-512.png', sizes: '512x512', type: 'image/png' },
    ],
    shortcut: '/favicon.ico',
    apple: [{ url: '/icons/apple-touch-icon.png', sizes: '180x180', type: 'image/png' }],
  },
  openGraph: {
    title: 'X1 Chat',
    description,
    type: 'website',
    images: [{ url: '/og-image.png', width: 1200, height: 630, alt: 'X1 Chat — Private, local AI chat' }],
  },
  twitter: {
    card: 'summary_large_image',
    title: 'X1 Chat',
    description,
    images: ['/og-image.png'],
  },
}

export const viewport: Viewport = {
  themeColor: [
    { media: '(prefers-color-scheme: dark)', color: '#191817' },
    { media: '(prefers-color-scheme: light)', color: '#fcfaf6' },
  ],
}

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" data-theme="dark" suppressHydrationWarning>
      <head />
      <body>
        <AppErrorBoundary>
          {children}
          <PopupHost/>
        </AppErrorBoundary>
      </body>
    </html>
  )
}
