import '@fontsource-variable/onest/wght.css';
import 'leaflet/dist/leaflet.css';
import { brand } from '@brand/brand';
import type { Metadata, Viewport } from 'next';
import Script from 'next/script';
import { cafeName } from '@/lib/shared/format';
import { DEFAULT_SETTINGS } from '@/lib/server/seed';
import './globals.css';
import '@brand/theme.css';

export const metadata: Metadata = {
  title: cafeName(DEFAULT_SETTINGS),
  description: `${DEFAULT_SETTINGS.about}: buyurtma va yetkazib berish`,
  icons: { icon: '/icon.svg' },
  // Ilova faqat Telegram ichida ochiladi, qidiruvda chiqmasin.
  robots: { index: false, follow: false },
};

export const viewport: Viewport = {
  width: 'device-width',
  initialScale: 1,
  viewportFit: 'cover',
  themeColor: [
    { media: '(prefers-color-scheme: light)', color: brand.themeColor.light },
    { media: '(prefers-color-scheme: dark)', color: brand.themeColor.dark },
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
