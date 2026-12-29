// Lokal sinov uchun soxta Telegram API: so'rovlarni yozib boradi, hech narsa internetga chiqmaydi.
import { createServer } from 'node:http';

const calls = [];
let messageId = 100;
let botName = 'Eski nom';
let photos = 0;
createServer((req, res) => {
  const chunks = [];
  req.on('data', (c) => chunks.push(c));
  req.on('end', () => {
    res.setHeader('content-type', 'application/json');
    if (req.url === '/calls') return res.end(JSON.stringify(calls));
    const method = req.url.split('/').pop();
    if (req.url.includes(':YAROQSIZ')) return res.end('{"ok":false,"description":"Unauthorized"}');
    const raw = Buffer.concat(chunks).toString('latin1');
    const json = (req.headers['content-type'] ?? '').includes('json');
    const body = json ? JSON.parse(Buffer.concat(chunks).toString('utf8') || '{}') : { multipart: raw.length };
    calls.push({ method, body });
    if (method === 'setMyName') botName = body.name;
    if (method === 'setMyProfilePhoto') photos++;
    const result =
      method === 'getUserProfilePhotos' ? { total_count: photos } : method === 'getMe' ? { id: 100, username: 'local_test_bot' } : method === 'getMyName' ? { name: botName } : method.startsWith('send') ? { message_id: ++messageId } : true;
    res.end(JSON.stringify({ ok: true, result }));
  });
}).listen(Number(process.env.MOCK_PORT ?? 4010));
