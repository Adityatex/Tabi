// npm run store:shots: the Chrome Web Store screenshots (1280×800) and promo
// tiles (440×280, 1400×560), saved in store/images/.
//
// Everything in a screenshot is the real extension (the store build when given
// --extension, e.g. the unzipped store zip) working on the test pages in
// eval/fixtures, with the scripted model from eval/mock.mts: no API key, no
// real site, no one's data. The test pages are plain HTML, so a small
// stylesheet dresses them while they're captured. Chrome won't let a script
// open its real side panel, so the panel page is shot in a window of its own
// (as in every e2e check) and set beside the page.
//
//   npm run store:shots [-- --extension <unpacked build>] [-- --headed]

import { chromium, type BrowserContext, type CDPSession, type Page, type Route } from 'playwright';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { startFixtureServer } from '../eval/server.mts';
import { openPanel, runState, sendTask } from '../eval/panel.mts';
import { chatCompletion, mockPlanner, textOf } from '../eval/mock.mts';
import { TASKS, type MockStep } from '../eval/tasks.mts';

declare const chrome: any;

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const arg = process.argv.indexOf('--extension');
const EXTENSION_DIR = arg > 0 ? path.resolve(process.argv[arg + 1]) : path.join(ROOT, '.output', 'chrome-mv3');
const OUT = path.join(ROOT, 'store', 'images');
const headed = process.argv.includes('--headed');

const W = 1280;
const H = 800;
const PANEL_W = 400;
const PAGE_W = W - PANEL_W;

const FONT = `data:font/woff2;base64,${fs.readFileSync(path.join(ROOT, 'node_modules/@fontsource-variable/geist/files/geist-latin-wght-normal.woff2')).toString('base64')}`;

/** Dresses the plain test pages like a simple shop. */
const PAGE_CSS = `
@font-face { font-family: Geist; src: url(${FONT}) format('woff2'); font-weight: 100 900; }
html { background: #f6f6f4; }
body { font: 15px/1.55 Geist, system-ui, sans-serif; color: #1b1b19; max-width: 620px; margin: 0 auto; padding: 72px 40px 40px; position: relative; }
body::before { content: var(--site); position: fixed; inset: 0 0 auto 0; height: 52px; display: flex; align-items: center; padding: 0 40px; background: #fff; border-bottom: 1px solid #e4e4e0; font-weight: 650; letter-spacing: -.01em; }
h1 { font-size: 26px; letter-spacing: -.02em; margin: 8px 0 6px; }
h2 { font-size: 17px; margin: 24px 0 8px; }
p { color: #44443f; }
a { color: #2b45d8; text-decoration: none; font-weight: 550; }
ul { list-style: none; padding: 0; display: grid; gap: 8px; }
li { background: #fff; border: 1px solid #e4e4e0; border-radius: 10px; padding: 12px 16px; }
table { border-collapse: collapse; background: #fff; border: 1px solid #e4e4e0; border-radius: 10px; }
td, th { padding: 8px 14px; border-bottom: 1px solid #eee; text-align: left; }
label { display: block; margin: 12px 0 4px; font-weight: 550; font-size: 13.5px; }
input:not([type=radio]):not([type=checkbox]), select, textarea { font: inherit; width: 100%; box-sizing: border-box; padding: 8px 10px; border: 1px solid #d6d6d0; border-radius: 8px; background: #fff; }
input[type=radio], input[type=checkbox] { accent-color: #2b45d8; }
button, input[type=submit] { font: inherit; font-weight: 600; margin-top: 14px; padding: 9px 18px; border: 0; border-radius: 999px; background: #1b1b19; color: #fff; }
form { background: #fff; border: 1px solid #e4e4e0; border-radius: 12px; padding: 4px 20px 20px; }
fieldset { border: 0; padding: 0; margin: 16px 0 0; }
legend { font-weight: 550; font-size: 13.5px; padding: 0; }
fieldset label { display: flex; gap: 8px; align-items: center; font-weight: 400; margin: 6px 0; }
`;

/** The name in each test site's header bar, and what of the page to leave out of the picture. */
function siteCss(url: string): string {
  const { pathname } = new URL(url);
  if (pathname.startsWith('/shop/')) return ':root { --site: "Stride Shoes" }';
  // The article's comment box holds the selection test's misspelt text and a password field
  if (pathname === '/article.html') return ':root { --site: "Leaf & Root" } h2, h2 ~ * { display: none !important }';
  return ':root { --site: "Byte Store" }';
}

/** What the scripted model says when asked to explain the selected word. */
const EXPLANATION = '**Photosynthesis** is how plants make their own food. In their chloroplasts, they use the energy in sunlight to turn water and carbon dioxide into **glucose**, a sugar, and give off **oxygen**.';

function streamed(text: string) {
  const parts = text.match(/.{1,40}/gs) ?? [text];
  return { status: 200, contentType: 'text/event-stream', body: `${parts.map((p) => `data: ${JSON.stringify({ choices: [{ delta: { content: p } }] })}\n\n`).join('')}data: [DONE]\n\n` };
}

/** Wait until `test` passes, up to `ms`. */
async function until(page: Page, test: () => Promise<boolean>, ms: number, what: string): Promise<void> {
  for (let waited = 0; waited < ms; waited += 200) {
    if (await test().catch(() => false)) return;
    await page.waitForTimeout(200);
  }
  throw new Error(`Timed out waiting for ${what}`);
}

/** Lay images side by side, or show one, at exactly W×H. */
async function compose(context: BrowserContext, file: string, html: string, size = { width: W, height: H }): Promise<void> {
  const page = await context.newPage();
  await page.setViewportSize(size);
  await page.setContent(`<!doctype html><html><head><style>
    @font-face { font-family: Geist; src: url(${FONT}) format('woff2'); font-weight: 100 900; }
    html, body { margin: 0; width: ${size.width}px; height: ${size.height}px; overflow: hidden; }
    body { font-family: Geist, system-ui, sans-serif; }
  </style></head><body>${html}</body></html>`);
  await page.evaluate(() => document.fonts.ready);
  await page.screenshot({ path: path.join(OUT, file) });
  await page.close();
  console.log(`saved store/images/${file}`);
}

const png = async (shoot: Promise<Buffer>) => `data:image/png;base64,${(await shoot).toString('base64')}`;

/** A page and its side panel, side by side. */
async function pageWithPanel(context: BrowserContext, file: string, page: Page, panel: Page): Promise<void> {
  const left = await png(page.screenshot());
  const right = await png(panel.screenshot());
  await compose(context, file, `<div style="display:flex;height:${H}px">
    <img src="${left}" style="width:${PAGE_W}px;height:${H}px;display:block">
    <img src="${right}" style="width:${PANEL_W}px;height:${H}px;display:block;border-left:1px solid #d9d9d4">
  </div>`);
}

interface DomNode { nodeId: number; nodeName: string; attributes?: string[]; children?: DomNode[]; shadowRoots?: DomNode[] }

/** Click a button of the selection toolbar (in a closed shadow root), as a user would. */
async function clickToolbar(page: Page, cdp: CDPSession, action: string): Promise<void> {
  const { root } = await cdp.send('DOM.getDocument', { depth: -1, pierce: true }) as { root: DomNode };
  const find = (node: DomNode): number | null => {
    const a = node.attributes ?? [];
    for (let i = 0; i < a.length; i += 2) if (node.nodeName === 'BUTTON' && a[i] === 'data-action' && a[i + 1] === action) return node.nodeId;
    for (const child of [...(node.shadowRoots ?? []), ...(node.children ?? [])]) { const f = find(child); if (f) return f; }
    return null;
  };
  const id = find(root);
  if (!id) throw new Error(`No ${action} button in the selection toolbar`);
  const { model } = await cdp.send('DOM.getBoxModel', { nodeId: id }) as { model: { content: number[] } };
  await page.mouse.click((model.content[0] + model.content[4]) / 2, (model.content[1] + model.content[5]) / 2);
}

async function main(): Promise<void> {
  if (!fs.existsSync(path.join(EXTENSION_DIR, 'manifest.json'))) throw new Error(`No extension at ${EXTENSION_DIR}: npm run build first`);
  fs.mkdirSync(OUT, { recursive: true });
  const fixtures = await startFixtureServer();
  const userDataDir = fs.mkdtempSync(path.join(os.tmpdir(), 'tabi-shots-'));
  const context = await chromium.launchPersistentContext(userDataDir, {
    channel: 'chromium',
    headless: !headed,
    viewport: { width: PAGE_W, height: H },
    args: [`--disable-extensions-except=${EXTENSION_DIR}`, `--load-extension=${EXTENSION_DIR}`],
  });
  try {
    const worker = context.serviceWorkers()[0] ?? await context.waitForEvent('serviceworker', { timeout: 15_000 });
    // A made-up key: every request to the provider is answered by the scripted model below
    await worker.evaluate(() => chrome.storage.local.set({
      tabi_llm: { provider: 'groq', models: { groq: 'llama-3.3-70b-versatile' }, keys: { groq: 'gsk_screenshots_only_0000' } },
    }));

    let planner: ReturnType<typeof mockPlanner> = mockPlanner([]);
    await context.route('https://api.groq.com/**', async (route: Route) => {
      const body = route.request().postDataJSON() ?? {};
      if (!body.messages) return route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ data: [{ id: 'llama-3.3-70b-versatile', object: 'model' }] }) });
      const system = textOf(body.messages[0]?.content);
      if (system.startsWith('You are the safety check')) return route.fulfill(chatCompletion('{"ok": true}'));
      if (system.includes('Explain what the selected text means')) return route.fulfill(streamed(EXPLANATION));
      return route.fulfill(chatCompletion(planner(textOf(body.messages.at(-1).content), system), Array.isArray(body.tools)));
    });
    context.on('page', (p) => p.on('domcontentloaded', () => {
      if (p.url().startsWith(fixtures.baseUrl)) p.addStyleTag({ content: PAGE_CSS + siteCss(p.url()) }).catch(() => {});
    }));

    /** Run a task to where it stops, and shoot the page beside the panel. */
    const shootTask = async (file: string, start: string, goal: string, plan: (MockStep | MockStep[])[], ready: (view: any) => boolean) => {
      planner = mockPlanner(plan);
      const page = await context.newPage();
      await page.goto(`${fixtures.baseUrl}${start}`);
      const panel = await openPanel(context, worker, page);
      await panel.setViewportSize({ width: PANEL_W, height: H });
      await sendTask(panel, goal);
      await until(panel, async () => ready(await runState(panel)), 60_000, `${file}: the task to get there`);
      await page.bringToFront();
      await page.waitForTimeout(1200); // the panel's last step settles, the page repaints
      await pageWithPanel(context, file, page, panel);
      return { page, panel };
    };

    // 1. A task done: reading every laptop's page, then buying the right one
    const compare = TASKS.find((t) => t.id === 'compare-and-buy')!;
    const first = await shootTask('1-task-done.png', compare.start, compare.goal, [
      ...compare.mockPlan,
      { action: 'done', summary: 'Added the **Kite 14** to your cart. At **$1,049** it’s the cheapest laptop with at least 16 GB of RAM:\n\n| Laptop | Price | RAM |\n|---|---|---|\n| Pico 12 | $749 | 8 GB |\n| Aero 13 | $899 | 8 GB |\n| **Kite 14** | **$1,049** | **16 GB** |\n| Nimbus 14 | $1,099 | 16 GB |\n| Vertex 15 | $1,249 | 32 GB |' },
    ], (view) => /^\W*Task Complete/.test(view?.message ?? ''));
    await first.panel.close();
    await first.page.close();

    // 2. It asks before anything that can't be undone: placing an order
    const checkout = TASKS.find((t) => t.id === 'checkout-flow')!;
    const second = await shootTask('2-asks-first.png', checkout.start, checkout.goal, [
      ...checkout.mockPlan,
      { action: 'done', summary: 'Placed the order: two pairs of **Trail Runner** in US 10, express shipping (1–2 days), to Ada Lovelace, 12 Analytical Street, London.' },
    ], (view) => !!view?.asking);
    // Let it place the order, so History has this run too
    await second.panel.getByRole('button', { name: /^(Allow|Yes|Place order|Continue)/ }).first().click().catch(() => {});
    await second.panel.waitForTimeout(2500);
    await second.panel.close();

    // 3. The toolbar on selected text: Explain
    const article = await context.newPage();
    await article.setViewportSize({ width: W, height: H });
    await article.goto(`${fixtures.baseUrl}/article.html`);
    // The test article is two paragraphs; two more make it look like one
    await article.evaluate(() => document.querySelector('h2')!.insertAdjacentHTML('beforebegin',
      '<p>Most of it happens in the leaves. Tiny pores called stomata let carbon dioxide in and oxygen out, while the roots bring up water through the stem.</p>'
      + '<p>The green colour comes from chlorophyll, the pigment that absorbs red and blue light and reflects green. Without it, a plant can’t capture the energy it needs.</p>'));
    await article.waitForTimeout(500);
    const cdp = await context.newCDPSession(article);
    await article.dblclick('#term');
    const state = () => article.evaluate(() => document.querySelector('tabi-selection')?.getAttribute('data-state') ?? '');
    await until(article, async () => await state() === 'bar', 5000, 'the selection toolbar');
    await clickToolbar(article, cdp, 'explain');
    await until(article, async () => await state() === 'answer', 10_000, 'the explanation');
    await article.waitForTimeout(800);
    await compose(context, '3-explain-selection.png', `<img src="${await png(article.screenshot())}" style="display:block">`);

    // 4. History: every run, step by step
    const id = new URL(worker.url()).host;
    const history = await context.newPage();
    await history.setViewportSize({ width: W, height: H });
    await history.goto(`chrome-extension://${id}/runs.html`);
    await history.waitForTimeout(1500);
    await compose(context, '4-history.png', `<img src="${await png(history.screenshot())}" style="display:block">`);

    // 5. Settings: your own provider and key, or your ChatGPT plan
    const settings = await context.newPage();
    await settings.setViewportSize({ width: W, height: H });
    await settings.goto(`chrome-extension://${id}/options.html#models`);
    await settings.waitForTimeout(1500);
    await compose(context, '5-providers.png', `<img src="${await png(settings.screenshot())}" style="display:block">`);

    // Promo tiles: the app icon, the name and what it does. The icon is drawn
    // from the mark's own shapes (components/TabiMark.tsx: a toe and a sole,
    // tilted 15°), white on the accent square, so it's sharp at any size.
    const appIcon = (s: number) => {
      const m = s * 0.56;
      const capsule = ([l, t, w, h]: number[]) => `<div style="position:absolute;left:${l * m}px;top:${t * m}px;width:${w * m}px;height:${h * m}px;border-radius:${(w * m) / 2}px;background:#fff"></div>`;
      return `<div style="flex:none;position:relative;width:${s}px;height:${s}px;border-radius:${s * 0.22}px;background:#2b45d8">
        <div style="position:absolute;left:${(s - m) / 2}px;top:${(s - m) / 2}px;width:${m}px;height:${m}px;transform:rotate(15deg)">
          ${capsule([0.11, 0.24, 0.27, 0.34])}${capsule([0.44, 0.08, 0.43, 0.84])}
        </div>
      </div>`;
    };
    const tile = (size: { width: number; height: number }, icon: number, name: number, line: number, gap: number) => `
      <div style="width:${size.width}px;height:${size.height}px;background:#f4f4f1;color:#141413;display:flex;align-items:center;justify-content:center;gap:${gap}px">
        ${appIcon(icon)}
        <div>
          <div style="font-size:${name}px;font-weight:700;letter-spacing:-.03em;line-height:1">Tabi</div>
          <div style="font-size:${line}px;font-weight:450;opacity:.88;margin-top:${line * 0.6}px;max-width:${size.width * 0.52}px;line-height:1.3">Tell it what to do. It works in your tabs, with your own AI key or ChatGPT plan.</div>
        </div>
      </div>`;
    await compose(context, 'promo-small-440x280.png', tile({ width: 440, height: 280 }, 76, 46, 15, 22), { width: 440, height: 280 });
    await compose(context, 'promo-marquee-1400x560.png', tile({ width: 1400, height: 560 }, 168, 120, 34, 56), { width: 1400, height: 560 });
  } finally {
    await context.close().catch(() => {});
    await fixtures.close();
    fs.rmSync(userDataDir, { recursive: true, force: true, maxRetries: 10, retryDelay: 200 });
  }
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
