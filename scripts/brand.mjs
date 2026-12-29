// Tanlangan restoranning rasm va belgilarini public/ ga ko'chiradi (public/ gitga tushmaydi).
import { cpSync, rmSync } from 'node:fs';

const brand = process.env.BRAND || 'moloko';
rmSync('public', { recursive: true, force: true });
cpSync(`brands/${brand}/public`, 'public', { recursive: true });
console.log(`brend: ${brand}`);
