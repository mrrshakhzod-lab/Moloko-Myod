// Tanlangan restoranning rasm va belgilarini public/ ga ko'chiradi (public/ gitga tushmaydi),
// katta rasmlarning ro'yxatlar uchun kichik nusxasini tayyorlaydi (lib/client/photo.ts).
import { cpSync, mkdirSync, readdirSync, rmSync } from 'node:fs';
import sharp from 'sharp';

const brand = process.env.BRAND || 'moloko';
rmSync('public', { recursive: true, force: true });
cpSync(`brands/${brand}/public`, 'public', { recursive: true });
mkdirSync('public/samples/kichik');
const photos = readdirSync('public/samples').filter((f) => f.endsWith('.webp'));
await Promise.all(photos.map((f) => sharp(`public/samples/${f}`).resize(560).webp({ quality: 80 }).toFile(`public/samples/kichik/${f}`)));
console.log(`brend: ${brand}, ${photos.length} ta rasm kichraytirildi`);
