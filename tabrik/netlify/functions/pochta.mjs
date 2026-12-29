// Har daqiqada Telegramdagi yangi xabarlarni olib keladi.
import { pull } from '../../src/pochta.mjs';
import { blobStore } from '../../src/store.mjs';
import { startTalk } from '../talk.mjs';

export default async (_req, context) => {
  const origin = context.site.url;
  const r = await pull(blobStore(), origin);
  if (r?.owner) await startTalk(origin);
};

export const config = { schedule: '* * * * *' };
