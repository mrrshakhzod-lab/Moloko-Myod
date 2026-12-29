// Egasi bot bilan yozishayotganda ishlab turadi (nomidagi «-background» tufayli 15 daqiqagacha).
import { talk } from '../../src/pochta.mjs';
import { blobStore } from '../../src/store.mjs';
import { safeEqual } from '../../src/telegram.mjs';
import { talkKey } from '../talk.mjs';

export default async (req, context) => {
  if (!safeEqual(req.headers.get('x-kalit') ?? '', talkKey())) return;
  await talk(blobStore(), context.site.url);
};
