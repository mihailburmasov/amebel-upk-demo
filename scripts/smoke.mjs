import { spawn } from 'node:child_process';
import { mkdtemp, writeFile, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { pathToFileURL } from 'node:url';

const chrome = 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe';
const profile = await mkdtemp(join(tmpdir(), 'amebel-smoke-'));
const child = spawn(chrome, ['--headless=new', '--no-sandbox', '--disable-gpu', '--remote-debugging-port=9228', `--user-data-dir=${profile}`, 'about:blank'], { stdio: 'ignore' });
const wait = (ms) => new Promise((ok) => setTimeout(ok, ms));
let ws;
try {
  let tabs;
  for (let n = 0; n < 60; n++) {
    try { tabs = await (await fetch('http://127.0.0.1:9228/json/list')).json(); break; } catch { await wait(100); }
  }
  if (!tabs?.[0]) throw new Error('Chrome не запустился');
  ws = new WebSocket(tabs[0].webSocketDebuggerUrl);
  await new Promise((ok, fail) => { ws.addEventListener('open', ok, { once: true }); ws.addEventListener('error', fail, { once: true }); });
  let id = 0;
  const pending = new Map();
  ws.addEventListener('message', ({ data }) => {
    const packet = JSON.parse(data);
    if (!packet.id || !pending.has(packet.id)) return;
    const { ok, fail } = pending.get(packet.id);
    pending.delete(packet.id);
    packet.error ? fail(new Error(packet.error.message)) : ok(packet.result);
  });
  const send = (method, params = {}) => new Promise((ok, fail) => {
    const next = ++id;
    pending.set(next, { ok, fail });
    ws.send(JSON.stringify({ id: next, method, params }));
  });
  const evaluate = async (expression) => (await send('Runtime.evaluate', { expression, returnByValue: true })).result.value;
  await send('Page.enable');
  await send('Runtime.enable');
  for (const width of [390, 768, 1100, 1440, 1920]) {
    await send('Emulation.setDeviceMetricsOverride', { width, height: 900, deviceScaleFactor: 1, mobile: width < 900 });
    await send('Page.navigate', { url: pathToFileURL(resolve('index.html')).href });
    await wait(450);
    const result = await evaluate(`({viewport:innerWidth,scrollWidth:document.documentElement.scrollWidth,heroWidth:document.querySelector('.hero__grid').getBoundingClientRect().width,images:[...document.images].filter(x=>x.loading!=='lazy').every(x=>x.complete&&x.naturalWidth>0)})`);
    console.log(JSON.stringify({ width, ...result }));
    if (result.scrollWidth > result.viewport) throw new Error(`Горизонтальный скролл на ${width}px`);
    if (!result.images) throw new Error('Часть изображений не загрузилась');
    if (width > 900) {
      const cards = await evaluate(`[...document.querySelectorAll('.direction-card')].map(card => ({width:Math.round(card.getBoundingClientRect().width),height:Math.round(card.getBoundingClientRect().height),arrowY:Math.round(card.querySelector('.card-link').getBoundingClientRect().bottom)}))`);
      console.log(JSON.stringify({ cards }));
      if (new Set(cards.map(card => card.width)).size !== 1 || new Set(cards.map(card => card.height)).size !== 1 || new Set(cards.map(card => card.arrowY)).size !== 1) throw new Error('Карточки или стрелки не выровнены');
    }
    if (width === 390 || width === 1440) {
      const { data } = await send('Page.captureScreenshot', { format: 'png', captureBeyondViewport: true });
      await writeFile(`check-${width}.png`, Buffer.from(data, 'base64'));
    }
  }
  await send('Runtime.evaluate', { expression: `document.querySelector('[data-open-form]').click()` });
  if (!(await evaluate(`document.querySelector('#lead-dialog').open`))) throw new Error('Форма не открылась');
  await send('Runtime.evaluate', { expression: `document.querySelector('[name=name]').value='Тест'; document.querySelector('[name=phone]').value='+7 999 123-45-67'; document.querySelector('[name=consent]').checked=true; document.querySelector('#lead-form').requestSubmit()` });
  if (!(await evaluate(`!document.querySelector('#form-message').hidden`))) throw new Error('Сообщение о недоступной отправке не показано');
  console.log('Модальное окно и сообщение о недоступной отправке работают');
} finally {
  ws?.close();
  child.kill();
  await wait(250);
  await rm(profile, { recursive: true, force: true, maxRetries: 5, retryDelay: 200 });
}
