// Independent audit browser verification - PHASE 2 (API stopped)
import puppeteer from 'puppeteer-core';
const CHROME = process.env.AUDIT_CHROME || 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe';
const VITE = process.env.AUDIT_VITE_URL || 'http://localhost:5173';
const RUN = process.env.AUDIT_RUN_DIR;
const out = { phase: 'backend-stopped', runAt: new Date().toISOString(), assertions: [], networkEvents: [], errors: [] }; let failures = 0;
function rec(id, description, detail, passed) { out.assertions.push({ id, description, passed, detail }); if (!passed) failures++; }
async function state(page) { return page.evaluate(() => ({ status: document.querySelector('.status-tag')?.textContent.trim() || null, cards: [...document.querySelectorAll('.metric-card .card-value')].map((e) => e.textContent.trim()), rate: document.querySelector('.rate-number')?.textContent.trim() || null, panel: document.querySelector('.state-panel .panel-title')?.textContent.trim() || null, source: document.querySelector('.source-tag')?.textContent.trim() || null, scrollWidth: document.documentElement.scrollWidth, clientWidth: document.documentElement.clientWidth, scrollHeight: document.documentElement.scrollHeight, clientHeight: document.documentElement.clientHeight })); }
const browser = await puppeteer.launch({ executablePath: CHROME, headless: true, args: ['--no-sandbox','--disable-dev-shm-usage'], defaultViewport: null });
try { const page = await browser.newPage(); page.on('response', (res) => { if (res.url().includes('/api/dash/hall-overview')) out.networkEvents.push({method:res.request().method(),url:res.url(),status:res.status()}); });
  for (const vp of [{w:1920,h:1080},{w:1280,h:720}]) { await page.setViewport({width:vp.w,height:vp.h}); await page.goto(VITE, {waitUntil:'networkidle0',timeout:30000}); await page.waitForFunction(() => document.querySelector('.status-tag')?.textContent.includes('请求异常'), {timeout:15000}); const s=await state(page); rec(`BROWSER-${vp.w}-BACKEND-STOPPED-ERROR`, `${vp.w}x${vp.h} stopped API: error + cleared numbers`, s, s.status==='请求异常' && s.cards.length===0 && s.rate===null && s.panel?.includes('error') && s.scrollWidth===s.clientWidth && s.scrollHeight<=s.clientHeight); await page.screenshot({path:`${RUN}/raw/screenshot-${vp.w}-backend-stopped-error.png`,fullPage:false}); }
} finally { await browser.close(); }
console.log(JSON.stringify({...out,total:out.assertions.length,failures},null,2)); process.exitCode=failures?1:0;
