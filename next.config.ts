import { existsSync } from 'node:fs';
import type { NextConfig } from 'next';

// Bitta dastur, har restoranga o'z libosi: brands/<nom>. Ko'rsatilmasa Moloko Myod yig'iladi.
const brand = process.env.BRAND || 'moloko';
if (!/^[a-z]+$/.test(brand) || !existsSync(`brands/${brand}/brand.ts`)) throw new Error(`Bunday brend yoʻq: ${brand}`);

const part = (file: string) => `./brands/${brand}/${file}`;

export default {
  turbopack: {
    resolveAlias: {
      '@brand/brand': part('brand.ts'),
      '@brand/seed': part('seed.ts'),
      '@brand/Logo': part('Logo.tsx'),
      '@brand/theme.css': part('theme.css'),
    },
  },
  headers: async () => [
    { source: '/samples/:file*', headers: [{ key: 'Cache-Control', value: 'public, max-age=604800' }] },
  ],
} satisfies NextConfig;
