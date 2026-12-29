// Lokal sinov: sayt + xotiradagi ombor + soxta Telegram. Hech narsa internetga chiqmaydi.
import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import { extname, join, normalize } from 'node:path';
import { handle } from '../src/app.mjs';
import { pull } from '../src/pochta.mjs';
import { memoryStore } from '../src/store.mjs';

const PUBLIC = new URL('../public/', import.meta.url).pathname;
const TYPES = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.css': 'text/css', '.svg': 'image/svg+xml', '.woff2': 'font/woff2', '.jpg': 'image/jpeg', '.png': 'image/png' };
const toml = await readFile(new URL('../netlify.toml', import.meta.url), 'utf8');
const CSP = /Content-Security-Policy = "(.*)"/.exec(toml)[1];
const read = async (req) => {
  const chunks = [];
  for await (const c of req) chunks.push(c);
  return Buffer.concat(chunks);
};

export async function start(port = 3100) {
  const calls = [], asked = [];
  let inbox = [], updateId = 100;
  const mock = createServer(async (req, res) => {
    const body = await read(req);
    const method = req.url.split('/').pop();
    const type = req.headers['content-type'] ?? '';
    const data = type.includes('json') ? JSON.parse(body.toString() || '{}') : Object.fromEntries([...(await new Response(body, { headers: { 'content-type': type } }).formData())].map(([k, v]) => [k, typeof v === 'string' ? v : { size: v.size }]));
    res.setHeader('content-type', 'application/json');
    if (req.url.includes('YAROQSIZ')) return res.end('{"ok":false,"description":"Unauthorized"}');
    if (method === 'getUpdates') {
      asked.push(data);
      inbox = inbox.filter((u) => u.update_id >= (data.offset ?? 0));
      return res.end(JSON.stringify({ ok: true, result: inbox }));
    }
    calls.push({ method, body: data });
    res.end(JSON.stringify({ ok: true, result: method === 'getMe' ? { id: 123456, username: 'sinov_bot', can_connect_to_business: mock.business ?? false } : method === 'getBusinessConnection' ? { id: data.business_connection_id, user: { id: 1 }, is_enabled: true } : method === 'getUserProfilePhotos' ? { total_count: 0 } : method === 'getWebhookInfo' ? { url: '', pending_update_count: inbox.length } : { message_id: calls.length } }));
  });
  await new Promise((r) => mock.listen(0, '127.0.0.1', r));
  process.env.TELEGRAM_API = `http://127.0.0.1:${mock.address().port}`;
  process.env.SETUP_SECRET ??= 'local-secret';
  const store = memoryStore();
  const page = () => readFile(join(PUBLIC, 'karta.html'), 'utf8');
  const server = createServer(async (req, res) => {
    const url = new URL(req.url, `http://localhost:${port}`);
    if (/^\/(api|t)\//.test(url.pathname)) {
      const body = req.method === 'GET' ? undefined : await read(req);
      const r = await handle(new Request(url, { method: req.method, headers: req.headers, body: body?.length ? body : undefined }), { store, page, ip: req.headers['x-ip'] ?? 'local' });
      res.writeHead(r.status, { ...Object.fromEntries(r.headers), 'content-security-policy': CSP });
      return res.end(Buffer.from(await r.arrayBuffer()));
    }
    const file = normalize(url.pathname === '/' ? '/index.html' : url.pathname);
    const data = await readFile(join(PUBLIC, file)).catch(() => null);
    res.writeHead(data ? 200 : 404, { 'content-type': TYPES[extname(file)] ?? 'text/plain', 'content-security-policy': CSP });
    res.end(data ?? 'Topilmadi');
  });
  await new Promise((r) => server.listen(port, r));
  const base = `http://localhost:${port}`;
  /** Telegramga xabar keldi. `send` uni darrov olib ham keladi. */
  const drop = (...u) => inbox.push(...u.map((x) => ({ update_id: ++updateId, ...x })));
  const send = async (...u) => (drop(...u), pull(store, base));
  return { store, calls, asked, drop, send, business: (on) => (mock.business = on), base, stop: () => (server.close(), mock.close(), server.closeAllConnections()) };
}

if (process.argv[1] === new URL(import.meta.url).pathname) console.log('Ochildi:', (await start()).base);
