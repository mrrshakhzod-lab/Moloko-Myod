// Havola ostida chiqadigan rasmlar (1200×630). Bezak o'zgarsa qayta yasang: node scripts/og.mjs
import { createRequire } from 'node:module';
import { start } from './local.mjs';
import { THEMES } from '../public/catalog.js';

const { chromium } = createRequire(import.meta.url)('playwright');
const S = await start(3192);
const b = await chromium.launch();
const shot = async (name, theme, title, sub) => {
  const p = await b.newPage({ viewport: { width: 1200, height: 630 } });
  await p.goto(`${S.base}/icon.svg`);
  await p.goto(`${S.base}/api/narxlar`);
  await p.setContent(`<base href="${S.base}"><link rel="stylesheet" href="/fonts.css"><style>
    body { margin: 0; width: 1200px; height: 630px; overflow: hidden; background: #dbe7ef; position: relative; }
    canvas { position: absolute; inset: 0; }
    .win { position: absolute; right: 90px; top: 34px; width: 372px; height: 596px; padding: 17px 17px 0; box-sizing: border-box; background: linear-gradient(90deg, #6f4526, #a26c40 12%, #8a5a34 88%, #5f3a1e); clip-path: url(#r); }
    .win div { height: 100%; clip-path: url(#r); } .win svg { width: 100%; height: 100%; display: block; }
    main { position: absolute; left: 80px; top: 0; width: 620px; height: 630px; display: grid; align-content: center; gap: 26px; color: #17304d; }
    h1 { margin: 0; font: 400 84px/1.04 Yeseva; } p { margin: 0; font: 600 34px/1.3 Onest; }
  </style><svg width="0" height="0"><clipPath id="r" clipPathUnits="objectBoundingBox"><path d="M0 1V.3C0 .13 .3 .12 .5 0C.7 .12 1 .13 1 .3V1z"/></clipPath></svg><canvas width="1200" height="630"></canvas><div class="win"><div></div></div><main><h1>${title}</h1><p>${sub}</p></main>`);
  await p.evaluate(async (theme) => {
    const { drawFrost, scene } = await import('/art.js');
    drawFrost(document.querySelector('canvas').getContext('2d'), 1200, 630, theme);
    document.querySelector('.win div').innerHTML = scene(theme);
    await document.fonts.ready;
  }, theme);
  await p.waitForTimeout(400);
  await p.screenshot({ path: new URL(`../public/og/${name}.jpg`, import.meta.url).pathname, type: 'jpeg', quality: 80 });
  await p.close();
};
await Promise.all([
  ...THEMES.map((t) => shot(t.id, t.id, 'Sizga tabrik bor', 'Derazani cherting, qirovni arting')),
  shot('sayt', 'tun', 'Derazani chertsa, tilagingiz chiqadi', 'Havola qilib yuboriladigan tabrik'),
]);
const p = await b.newPage({ viewport: { width: 640, height: 640 } });
await p.goto(`${S.base}/api/narxlar`);
await p.setContent(`<base href="${S.base}"><style>body { margin: 0; background: #a9c3dd; } canvas { position: absolute; inset: 0; } img { position: absolute; left: 130px; top: 116px; width: 380px; }</style><canvas width="640" height="640"></canvas><img src="/icon.svg">`);
await p.evaluate(async () => (await import('/art.js')).drawFrost(document.querySelector('canvas').getContext('2d'), 640, 640, 'tun'));
await p.waitForTimeout(300);
await p.screenshot({ path: new URL('../public/og/bot.jpg', import.meta.url).pathname, type: 'jpeg', quality: 90 });
await b.close();
S.stop();
process.exit();
