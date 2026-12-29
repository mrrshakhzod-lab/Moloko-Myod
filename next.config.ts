import { createHash } from 'node:crypto';
import { existsSync, readFileSync, readdirSync } from 'node:fs';
import type { NextConfig } from 'next';

// Bitta dastur, har restoranga o'z libosi: brands/<nom>. Ko'rsatilmasa Moloko Myod yig'iladi.
const brand = process.env.BRAND || 'moloko';
if (!/^[a-z]+$/.test(brand) || !existsSync(`brands/${brand}/brand.ts`)) throw new Error(`Bunday brend yoʻq: ${brand}`);

const part = (file: string) => `./brands/${brand}/${file}`;

// Rasmlar o'zgarsa manzili ham o'zgaradi (lib/client/photo.ts), shuning uchun telefonda uzoq saqlansa bo'ladi.
const samples = createHash('sha256');
for (const file of readdirSync(part('public/samples')).sort()) samples.update(file).update(readFileSync(part(`public/samples/${file}`)));

export default {
  env: { SAMPLES_VERSION: samples.digest('hex').slice(0, 8) },
  turbopack: {
    resolveAlias: {
      '@brand/brand': part('brand.ts'),
      '@brand/seed': part('seed.ts'),
      '@brand/Logo': part('Logo.tsx'),
      '@brand/theme.css': part('theme.css'),
    },
  },
  headers: async () => [
    { source: '/samples/:file*', headers: [{ key: 'Cache-Control', value: 'public, max-age=31536000, immutable' }] },
  ],
} satisfies NextConfig;
