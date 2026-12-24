import '@fontsource/lobster/latin-400.css';
import '@fontsource-variable/onest/wght.css';
import 'leaflet/dist/leaflet.css';
import type { Metadata, Viewport } from 'next';
import Script from 'next/script';
import { cafeName } from '@/lib/shared/format';
import { DEFAULT_SETTINGS } from '@/lib/server/seed';
import './globals.css';

export const metadata: Metadata = {
  title: cafeName(DEFAULT_SETTINGS),
  description: 'Premium shirinliklar: buyurtma va yetkazib berish',
};

export const viewport: Viewport = {
  width: 'device-width',
  initialScale: 1,
  viewportFit: 'cover',
  themeColor: [
    { media: '(prefers-color-scheme: light)', color: '#EEF0F9' },
    { media: '(prefers-color-scheme: dark)', color: '#0E161F' },
  ],
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="uz" suppressHydrationWarning>
      <body>
        <Script src="https://telegram.org/js/telegram-web-app.js" strategy="beforeInteractive" />
        {children}
      </body>
    </html>
  );
}
