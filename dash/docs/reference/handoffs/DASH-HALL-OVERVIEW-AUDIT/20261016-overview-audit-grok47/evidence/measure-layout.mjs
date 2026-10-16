import puppeteer from 'puppeteer-core';

const chromePath = 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe';
const baseUrl = process.env.AUDIT_PAGE_URL ?? 'http://127.0.0.1:5199/';

function clickByText(page, selector, needle) {
  return page.evaluate(
    (sel, text) => {
      const hit = Array.from(document.querySelectorAll(sel)).find((node) =>
        (node.textContent ?? '').includes(text)
      );
      if (!hit) return false;
      hit.click();
      return true;
    },
    selector,
    needle
  );
}

async function measure(page, label) {
  const facts = await page.evaluate(() => {
    const stage = document.querySelector('.hall-stage');
    const stageRect = stage?.getBoundingClientRect();
    const nodes = Array.from(document.querySelectorAll('.caption, .panel-title, .kicker-zh, .kpi-value, .alert-text'));
    const clipped = [];
    for (const el of nodes) {
      const r = el.getBoundingClientRect();
      if (r.width === 0 || r.height === 0) continue;
      const text = (el.textContent ?? '').replace(/\s+/g, ' ').trim().slice(0, 80);
      const parent = el.parentElement?.getBoundingClientRect();
      const overflowX = el.scrollWidth - el.clientWidth;
      const overflowY = el.scrollHeight - el.clientHeight;
      const outsideStage =
        stageRect &&
        (r.right > stageRect.right + 1 ||
          r.bottom > stageRect.bottom + 1 ||
          r.left < stageRect.left - 1 ||
          r.top < stageRect.top - 1);
      if (overflowX > 2 || overflowY > 2 || outsideStage) {
        clipped.push({
          text,
          overflowX,
          overflowY,
          outsideStage: Boolean(outsideStage),
          top: Math.round(r.top),
          bottom: Math.round(r.bottom),
          parentBottom: parent ? Math.round(parent.bottom) : null,
        });
      }
    }
    const care = document.querySelector('.care-card')?.getBoundingClientRect();
    const composition = document.querySelector('.composition-card')?.getBoundingClientRect();
    const overlap =
      care && composition
        ? !(
            care.right <= composition.left ||
            care.left >= composition.right ||
            care.bottom <= composition.top ||
            care.top >= composition.bottom
          )
        : false;
    const overlapArea =
      care && composition && overlap
        ? Math.max(0, Math.min(care.right, composition.right) - Math.max(care.left, composition.left)) *
          Math.max(0, Math.min(care.bottom, composition.bottom) - Math.max(care.top, composition.top))
        : 0;
    const footer = document.querySelector('.stage-footer')?.getBoundingClientRect();
    const nav = document.querySelector('.hall-cruise, [class*=cruise]')?.getBoundingClientRect() ?? null;
    return {
      stage: stageRect
        ? {
            w: Math.round(stageRect.width),
            h: Math.round(stageRect.height),
            top: Math.round(stageRect.top),
            left: Math.round(stageRect.left),
          }
        : null,
      clipped,
      overlap,
      overlapArea: Math.round(overlapArea),
      compositionBottom: composition ? Math.round(composition.bottom) : null,
      careTop: care ? Math.round(care.top) : null,
      footerTop: footer ? Math.round(footer.top) : null,
      viewport: { w: window.innerWidth, h: window.innerHeight },
      scroll: { w: document.documentElement.scrollWidth, h: document.documentElement.scrollHeight },
    };
  });
  console.log(JSON.stringify({ label, facts }));
}

async function main() {
  const browser = await puppeteer.launch({
    executablePath: chromePath,
    headless: true,
    args: ['--no-sandbox', '--disable-setuid-sandbox'],
  });
  const page = await browser.newPage();
  for (const size of [
    { w: 1920, h: 1080, name: '1920-demo' },
    { w: 1280, h: 720, name: '1280-demo' },
  ]) {
    await page.setViewport({ width: size.w, height: size.h, deviceScaleFactor: 1 });
    await page.goto(baseUrl, { waitUntil: 'networkidle0' });
    await new Promise((r) => setTimeout(r, 500));
    await measure(page, size.name);
    if (size.w === 1920) {
      await clickByText(page, '.test-btn', '零床位空态');
      await new Promise((r) => setTimeout(r, 500));
      await measure(page, '1920-empty');
    }
  }
  await browser.close();
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
