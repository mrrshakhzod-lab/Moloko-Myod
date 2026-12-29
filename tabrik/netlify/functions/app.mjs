import { handle } from '../../src/app.mjs';
import { blobStore } from '../../src/store.mjs';
import { startTalk } from '../talk.mjs';

let html;
async function load(url) {
  const r = await fetch(url);
  if (!r.ok) throw new Error(`karta.html: ${r.status}`);
  return r.text();
}

export default async (req, context) => {
  const page = async () => (html ??= await load(new URL('/karta.html', req.url)));
  return handle(req, { store: blobStore(), page, ip: context.ip ?? '', talk: () => startTalk(new URL(req.url).origin) });
};

export const config = { path: ['/api/*', '/t/*'] };
