import puppeteer from 'puppeteer-core';
import { spawn, execFileSync } from 'node:child_process';
import { writeFileSync } from 'node:fs';
import { resolve, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = dirname(fileURLToPath(import.meta.url));
const rootDir = process.cwd();
const outputDir = __dirname;

const chromePath = 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe';
const apiUrl = 'http://127.0.0.1:3100';
const viteUrl = 'http://localhost:5173';

function sleep(ms) {
  return new Promise((r) => setTimeout(r, ms));
}

function startNpmScript(commandArgs, label) {
  const stdoutChunks = [];
  const stderrChunks = [];
  let exitCode = null;
  let exitSignal = null;

  const child = spawn('cmd.exe', ['/d', '/s', '/c', `npm ${commandArgs.join(' ')}`], {
    cwd: rootDir,
    stdio: ['ignore', 'pipe', 'pipe'],
    env: { ...process.env },
  });

  child.stdout.on('data', (chunk) => {
    stdoutChunks.push(String(chunk));
  });
  child.stderr.on('data', (chunk) => {
    stderrChunks.push(String(chunk));
  });

  const exitPromise = new Promise((res) => {
    child.on('close', (code, signal) => {
      exitCode = code;
      exitSignal = signal;
      res({ code, signal });
    });
  });

  async function stopProcess() {
    if (exitCode !== null) {
      return {
        label,
        pid: child.pid,
        command: `npm ${commandArgs.join(' ')}`,
        exitCode,
        exitSignal,
        stdout: stdoutChunks.join(''),
        stderr: stderrChunks.join(''),
      };
    }
    try {
      execFileSync('taskkill', ['/PID', String(child.pid), '/T', '/F'], {
        stdio: 'ignore',
      });
    } catch {
      // process may have already exited
    }
    await exitPromise;
    return {
      label,
      pid: child.pid,
      command: `npm ${commandArgs.join(' ')}`,
      exitCode,
      exitSignal,
      stdout: stdoutChunks.join(''),
      stderr: stderrChunks.join(''),
    };
  }

  return {
    child,
    getStdout: () => stdoutChunks.join(''),
    getStderr: () => stderrChunks.join(''),
    stopProcess,
  };
}

async function waitForHttpReady(url, timeoutMs = 15000) {
  const start = Date.now();
  while (Date.now() - start < timeoutMs) {
    try {
      const res = await fetch(url);
      if (res.status > 0) return true;
    } catch {
      // not ready yet
    }
    await sleep(150);
  }
  throw new Error(`Timed out waiting for ${url}`);
}

async function waitForPortClosed(url, timeoutMs = 10000) {
  const start = Date.now();
  while (Date.now() - start < timeoutMs) {
    try {
      await fetch(url);
    } catch {
      return true;
    }
    await sleep(150);
  }
  throw new Error(`Timed out waiting for ${url} to close`);
}

async function captureHttpCall(url, method = 'GET') {
  const res = await fetch(url, { method, cache: 'no-store' });
  const text = await res.text();
  let json = null;
  try {
    json = JSON.parse(text);
  } catch {
    json = null;
  }
  return {
    url,
    method,
    status: res.status,
    headers: {
      contentType: res.headers.get('content-type'),
      cacheControl: res.headers.get('cache-control'),
      allow: res.headers.get('allow'),
    },
    body: json ?? text,
  };
}

async function inspectPageDom(page) {
  return page.evaluate(() => {
    const title = document.querySelector('.main-title')?.textContent?.trim() ?? null;
    const institution = document.querySelector('.institution-tag')?.textContent?.trim() ?? null;
    const sourceBadge = document.querySelector('.source-tag')?.textContent?.trim() ?? null;
    const statusBadge = document.querySelector('.status-tag')?.textContent?.trim() ?? null;
    const cardValues = Array.from(document.querySelectorAll('.metric-card .card-value')).map((el) =>
      el.textContent?.trim()
    );
    const occupancyRate = document.querySelector('.rate-number')?.textContent?.trim() ?? null;
    const panelTitle = document.querySelector('.state-panel .panel-title')?.textContent?.trim() ?? null;
    const expiredBanner = document.querySelector('.alert-expired')?.textContent?.trim() ?? null;
    const emptyBanner = document.querySelector('.alert-info')?.textContent?.trim() ?? null;
    const firstCardEl = document.querySelector('.metric-card .card-value');
    const cardFontSizePx = firstCardEl ? parseFloat(window.getComputedStyle(firstCardEl).fontSize) : null;

    return {
      title,
      institution,
      sourceBadge,
      statusBadge,
      cardValues,
      occupancyRate,
      panelTitle,
      expiredBanner,
      emptyBanner,
      cardFontSizePx,
      viewport: {
        innerWidth: window.innerWidth,
        innerHeight: window.innerHeight,
        clientWidth: document.documentElement.clientWidth,
        clientHeight: document.documentElement.clientHeight,
        scrollWidth: document.documentElement.scrollWidth,
        scrollHeight: document.documentElement.scrollHeight,
        noOverflow:
          document.documentElement.scrollWidth <= document.documentElement.clientWidth &&
          document.documentElement.scrollHeight <= document.documentElement.clientHeight,
      },
    };
  });
}

function assertCondition(assertions, id, description, condition, details) {
  assertions.push({
    id,
    description,
    passed: Boolean(condition),
    details,
  });
  if (!condition) {
    throw new Error(`Assertion failed [${id}]: ${description} -> ${JSON.stringify(details)}`);
  }
}

async function main() {
  const assertions = [];
  const httpEvidence = [];
  const browserNetworkEvents = [];
  const processLogs = {};

  console.log('1. Starting npm run dev:api (normal mode) and npm run dev...');
  const apiNormalProc = startNpmScript(['run', 'dev:api'], 'dev:api (normal)');
  const viteDevProc = startNpmScript(
    ['run', 'dev', '--', '--port', '5173', '--strictPort'],
    'dev (vite)'
  );

  let apiScenarioProc = null;
  let browser = null;

  try {
    await waitForHttpReady(`${apiUrl}/api/dash/hall-overview?space=demo`);
    await waitForHttpReady(viteUrl);

    console.log('2. Running independent HTTP checks against 127.0.0.1:3100 and Vite proxy...');
    const directDemo = await captureHttpCall(`${apiUrl}/api/dash/hall-overview?space=demo`);
    const proxyDemo = await captureHttpCall(`${viteUrl}/api/dash/hall-overview?space=demo`);
    const directReal = await captureHttpCall(`${apiUrl}/api/dash/hall-overview?space=real`);
    const proxyReal = await captureHttpCall(`${viteUrl}/api/dash/hall-overview?space=real`);
    const missingSpace = await captureHttpCall(`${apiUrl}/api/dash/hall-overview`);
    const invalidSpace = await captureHttpCall(`${apiUrl}/api/dash/hall-overview?space=prod`);
    const dupSpace = await captureHttpCall(`${apiUrl}/api/dash/hall-overview?space=demo&space=real`);
    const unknownTenant = await captureHttpCall(
      `${apiUrl}/api/dash/hall-overview?space=demo&tenantId=t1`
    );
    const scenarioDisabled = await captureHttpCall(
      `${apiUrl}/api/dash/hall-overview?space=demo&scenario=empty`
    );
    const methodPost = await captureHttpCall(`${apiUrl}/api/dash/hall-overview?space=demo`, 'POST');
    const unknownPath = await captureHttpCall(`${apiUrl}/api/dash/unknown`);

    httpEvidence.push(
      directDemo,
      proxyDemo,
      directReal,
      proxyReal,
      missingSpace,
      invalidSpace,
      dupSpace,
      unknownTenant,
      scenarioDisabled,
      methodPost,
      unknownPath
    );

    assertCondition(
      assertions,
      'HTTP-DEMO-200',
      'Direct and proxied GET ?space=demo return 200 with 40/24/12/4 snapshot',
      directDemo.status === 200 &&
        proxyDemo.status === 200 &&
        directDemo.body?.kind === 'snapshot' &&
        directDemo.body?.snapshot?.beds?.totalBeds === 40 &&
        directDemo.body?.snapshot?.beds?.occupied === 24 &&
        directDemo.body?.snapshot?.beds?.vacant === 12 &&
        directDemo.body?.snapshot?.beds?.reserved === 4,
      { directDemo, proxyDemo }
    );

    assertCondition(
      assertions,
      'HTTP-REAL-503',
      'Direct and proxied GET ?space=real return 503 REAL_SOURCE_NOT_CONNECTED without snapshot',
      directReal.status === 503 &&
        proxyReal.status === 503 &&
        directReal.body?.kind === 'not-connected' &&
        directReal.body?.code === 'REAL_SOURCE_NOT_CONNECTED' &&
        !('snapshot' in directReal.body),
      { directReal, proxyReal }
    );

    assertCondition(
      assertions,
      'HTTP-REJECTIONS',
      'Invalid/missing/duplicate space, unknown tenantId, disabled scenario, POST 405, unknown path 404 are rejected',
      missingSpace.status === 400 &&
        invalidSpace.status === 400 &&
        dupSpace.status === 400 &&
        unknownTenant.status === 400 &&
        scenarioDisabled.status === 400 &&
        methodPost.status === 405 &&
        methodPost.headers.allow === 'GET' &&
        unknownPath.status === 404,
      {
        missingSpace,
        invalidSpace,
        dupSpace,
        unknownTenant,
        scenarioDisabled,
        methodPost,
        unknownPath,
      }
    );

    console.log('3. Launching headless Chrome for browser & network verification...');
    browser = await puppeteer.launch({
      executablePath: chromePath,
      headless: true,
      args: ['--no-sandbox', '--disable-setuid-sandbox'],
    });

    const page = await browser.newPage();
    page.on('response', async (response) => {
      const rUrl = response.url();
      if (rUrl.includes('/api/dash/')) {
        let bodyText = '';
        try {
          bodyText = await response.text();
        } catch {
          bodyText = '';
        }
        browserNetworkEvents.push({
          url: rUrl,
          method: response.request().method(),
          status: response.status(),
          headers: response.headers(),
          body: bodyText,
        });
      }
    });

    // Phase A.1: 1920x1080 Demo
    await page.setViewport({ width: 1920, height: 1080, deviceScaleFactor: 1 });
    await page.goto(viteUrl, { waitUntil: 'networkidle0' });
    await sleep(300);
    const dom1920Demo = await inspectPageDom(page);
    await page.screenshot({ path: resolve(outputDir, 'hall-feed-1920x1080-demo.png') });

    assertCondition(
      assertions,
      'BROWSER-1920-DEMO',
      '1920x1080 displays 40/24/12/4 and 60.0% from HTTP feed with no overflow',
      dom1920Demo.title === '机构运营概览' &&
        dom1920Demo.institution?.includes('示例养老机构') &&
        dom1920Demo.statusBadge === '正常供数' &&
        dom1920Demo.cardValues.join(',') === '40,24,12,4' &&
        dom1920Demo.occupancyRate === '60.0%' &&
        dom1920Demo.viewport.noOverflow &&
        dom1920Demo.cardFontSizePx >= 32,
      dom1920Demo
    );

    // Phase A.2: 1920x1080 Switch to Real
    await page.evaluate(() => {
      const btn = Array.from(document.querySelectorAll('.toggle-btn')).find((b) =>
        b.textContent?.includes('真实数据')
      );
      if (btn) btn.click();
    });
    await sleep(350);
    const dom1920Real = await inspectPageDom(page);
    await page.screenshot({
      path: resolve(outputDir, 'hall-feed-1920x1080-real-not-connected.png'),
    });

    assertCondition(
      assertions,
      'BROWSER-1920-REAL',
      '1920x1080 switching to real clears demo numbers and displays not-connected',
      dom1920Real.statusBadge === '未接入' &&
        dom1920Real.panelTitle === '真实数据未接入' &&
        dom1920Real.cardValues.length === 0 &&
        dom1920Real.viewport.noOverflow,
      dom1920Real
    );

    // Phase A.3: 1280x720 Demo & Real
    await page.setViewport({ width: 1280, height: 720, deviceScaleFactor: 1 });
    await page.evaluate(() => {
      const btn = Array.from(document.querySelectorAll('.toggle-btn')).find((b) =>
        b.textContent?.includes('演示数据')
      );
      if (btn) btn.click();
    });
    await sleep(350);
    const dom1280Demo = await inspectPageDom(page);
    await page.screenshot({ path: resolve(outputDir, 'hall-feed-1280x720-demo.png') });

    assertCondition(
      assertions,
      'BROWSER-1280-DEMO',
      '1280x720 displays 40/24/12/4 and 60.0% from HTTP feed with no overflow',
      dom1280Demo.statusBadge === '正常供数' &&
        dom1280Demo.cardValues.join(',') === '40,24,12,4' &&
        dom1280Demo.occupancyRate === '60.0%' &&
        dom1280Demo.viewport.noOverflow &&
        dom1280Demo.cardFontSizePx >= 32,
      dom1280Demo
    );

    await page.evaluate(() => {
      const btn = Array.from(document.querySelectorAll('.toggle-btn')).find((b) =>
        b.textContent?.includes('真实数据')
      );
      if (btn) btn.click();
    });
    await sleep(350);
    const dom1280Real = await inspectPageDom(page);
    await page.screenshot({
      path: resolve(outputDir, 'hall-feed-1280x720-real-not-connected.png'),
    });

    assertCondition(
      assertions,
      'BROWSER-1280-REAL',
      '1280x720 switching to real clears demo numbers and displays not-connected',
      dom1280Real.statusBadge === '未接入' &&
        dom1280Real.panelTitle === '真实数据未接入' &&
        dom1280Real.cardValues.length === 0 &&
        dom1280Real.viewport.noOverflow,
      dom1280Real
    );

    // Phase B: Restart dev:api with --demo-scenarios to verify scenarios via HTTP
    console.log('4. Stopping normal dev:api and starting npm run dev:api -- --demo-scenarios...');
    processLogs.devApiNormal = await apiNormalProc.stopProcess();
    await waitForPortClosed(`${apiUrl}/api/dash/hall-overview?space=demo`);

    apiScenarioProc = startNpmScript(
      ['run', 'dev:api', '--', '--demo-scenarios'],
      'dev:api (--demo-scenarios)'
    );
    await waitForHttpReady(`${apiUrl}/api/dash/hall-overview?space=demo`);

    const realWithScenario = await captureHttpCall(
      `${apiUrl}/api/dash/hall-overview?space=real&scenario=empty`
    );
    httpEvidence.push(realWithScenario);
    assertCondition(
      assertions,
      'HTTP-REAL-SCENARIO-400',
      'real with scenario is rejected with 400 even when --demo-scenarios is enabled',
      realWithScenario.status === 400 && realWithScenario.body?.code === 'INVALID_REQUEST',
      realWithScenario
    );

    await page.setViewport({ width: 1920, height: 1080, deviceScaleFactor: 1 });

    // Trigger empty scenario in browser
    await page.evaluate(() => {
      const btn = Array.from(document.querySelectorAll('.test-btn')).find((b) =>
        b.textContent?.includes('零床位空态')
      );
      if (btn) btn.click();
    });
    await sleep(350);
    const domEmpty = await inspectPageDom(page);
    await page.screenshot({ path: resolve(outputDir, 'hall-feed-1920x1080-empty.png') });
    assertCondition(
      assertions,
      'BROWSER-SCENARIO-EMPTY',
      'Browser empty scenario via HTTP displays 0/0/0/0 and — occupancy rate',
      domEmpty.statusBadge === '零床位空态' &&
        domEmpty.cardValues.join(',') === '0,0,0,0' &&
        domEmpty.occupancyRate === '—',
      domEmpty
    );

    // Trigger expired scenario in browser
    await page.evaluate(() => {
      const btn = Array.from(document.querySelectorAll('.test-btn')).find((b) =>
        b.textContent?.includes('过期快照')
      );
      if (btn) btn.click();
    });
    await sleep(350);
    const domExpired = await inspectPageDom(page);
    await page.screenshot({ path: resolve(outputDir, 'hall-feed-1920x1080-expired.png') });
    assertCondition(
      assertions,
      'BROWSER-SCENARIO-EXPIRED',
      'Browser expired scenario via HTTP displays expired warning and 60.0%',
      domExpired.statusBadge === '快照已过期' &&
        Boolean(domExpired.expiredBanner) &&
        domExpired.occupancyRate === '60.0%',
      domExpired
    );

    // Trigger invalid scenario in browser
    await page.evaluate(() => {
      const btn = Array.from(document.querySelectorAll('.test-btn')).find((b) =>
        b.textContent?.includes('校验失败')
      );
      if (btn) btn.click();
    });
    await sleep(350);
    const domInvalid = await inspectPageDom(page);
    await page.screenshot({ path: resolve(outputDir, 'hall-feed-1920x1080-invalid-data.png') });
    assertCondition(
      assertions,
      'BROWSER-SCENARIO-INVALID',
      'Browser invalid scenario via HTTP clears numbers and shows invalid-data panel',
      domInvalid.statusBadge === '数据校验未通过' &&
        domInvalid.cardValues.length === 0 &&
        Boolean(domInvalid.panelTitle?.includes('invalid-data')),
      domInvalid
    );

    // Trigger error scenario in browser
    await page.evaluate(() => {
      const btn = Array.from(document.querySelectorAll('.test-btn')).find((b) =>
        b.textContent?.includes('网络错误')
      );
      if (btn) btn.click();
    });
    await sleep(350);
    const domUpstreamError = await inspectPageDom(page);
    await page.screenshot({ path: resolve(outputDir, 'hall-feed-1920x1080-upstream-error.png') });
    assertCondition(
      assertions,
      'BROWSER-SCENARIO-ERROR',
      'Browser upstream 500 scenario via HTTP clears numbers and shows error panel',
      domUpstreamError.statusBadge === '请求异常' &&
        domUpstreamError.cardValues.length === 0 &&
        Boolean(domUpstreamError.panelTitle?.includes('error')),
      domUpstreamError
    );

    // Return to standard demo before stopping backend
    await page.evaluate(() => {
      const btn = Array.from(document.querySelectorAll('.test-btn')).find((b) =>
        b.textContent?.includes('标准演示')
      );
      if (btn) btn.click();
    });
    await sleep(350);
    const domRestored = await inspectPageDom(page);
    assertCondition(
      assertions,
      'BROWSER-RESTORED-DEMO',
      'Standard demo restored before stopping backend',
      domRestored.statusBadge === '正常供数' && domRestored.cardValues.join(',') === '40,24,12,4',
      domRestored
    );

    // Phase C: Stop dev:api process and prove browser enters error state without demo fallback
    console.log('5. Stopping dev:api process to verify browser error state when backend is down...');
    processLogs.devApiScenarios = await apiScenarioProc.stopProcess();
    apiScenarioProc = null;
    await waitForPortClosed(`${apiUrl}/api/dash/hall-overview?space=demo`);

    // Click refresh at 1920x1080 while backend is stopped
    await page.evaluate(() => {
      const btn = document.querySelector('.refresh-btn');
      if (btn) btn.click();
    });
    await sleep(500);
    const dom1920Down = await inspectPageDom(page);
    await page.screenshot({
      path: resolve(outputDir, 'hall-feed-1920x1080-backend-stopped-error.png'),
    });

    assertCondition(
      assertions,
      'BROWSER-1920-BACKEND-STOPPED-ERROR',
      '1920x1080 shows error and clears demo numbers when dev:api is stopped',
      dom1920Down.statusBadge === '请求异常' &&
        dom1920Down.cardValues.length === 0 &&
        Boolean(dom1920Down.panelTitle?.includes('error')) &&
        dom1920Down.viewport.noOverflow,
      dom1920Down
    );

    // Check 1280x720 while backend is stopped
    await page.setViewport({ width: 1280, height: 720, deviceScaleFactor: 1 });
    await page.evaluate(() => {
      const btn = document.querySelector('.refresh-btn');
      if (btn) btn.click();
    });
    await sleep(500);
    const dom1280Down = await inspectPageDom(page);
    await page.screenshot({
      path: resolve(outputDir, 'hall-feed-1280x720-backend-stopped-error.png'),
    });

    assertCondition(
      assertions,
      'BROWSER-1280-BACKEND-STOPPED-ERROR',
      '1280x720 shows error and clears demo numbers when dev:api is stopped',
      dom1280Down.statusBadge === '请求异常' &&
        dom1280Down.cardValues.length === 0 &&
        Boolean(dom1280Down.panelTitle?.includes('error')) &&
        dom1280Down.viewport.noOverflow,
      dom1280Down
    );
  } finally {
    if (browser) {
      await browser.close();
    }
    if (apiScenarioProc) {
      processLogs.devApiScenarios = await apiScenarioProc.stopProcess();
    }
    if (!processLogs.devApiNormal) {
      processLogs.devApiNormal = await apiNormalProc.stopProcess();
    }
    processLogs.viteDev = await viteDevProc.stopProcess();
  }

  writeFileSync(
    resolve(outputDir, 'http-evidence.json'),
    JSON.stringify(httpEvidence, null, 2),
    'utf-8'
  );
  writeFileSync(
    resolve(outputDir, 'browser-verification.json'),
    JSON.stringify(
      {
        verifiedAt: new Date().toISOString(),
        apiUrl,
        viteUrl,
        totalAssertions: assertions.length,
        passedAssertions: assertions.filter((a) => a.passed).length,
        assertions,
        browserNetworkEvents,
        processLogs,
      },
      null,
      2
    ),
    'utf-8'
  );
  writeFileSync(
    resolve(outputDir, 'dev-api-normal.log'),
    `COMMAND: ${processLogs.devApiNormal.command}\nPID: ${processLogs.devApiNormal.pid}\nEXIT_CODE: ${processLogs.devApiNormal.exitCode}\n--- STDOUT ---\n${processLogs.devApiNormal.stdout}\n--- STDERR ---\n${processLogs.devApiNormal.stderr}\n`,
    'utf-8'
  );
  writeFileSync(
    resolve(outputDir, 'dev-api-scenarios.log'),
    `COMMAND: ${processLogs.devApiScenarios.command}\nPID: ${processLogs.devApiScenarios.pid}\nEXIT_CODE: ${processLogs.devApiScenarios.exitCode}\n--- STDOUT ---\n${processLogs.devApiScenarios.stdout}\n--- STDERR ---\n${processLogs.devApiScenarios.stderr}\n`,
    'utf-8'
  );
  writeFileSync(
    resolve(outputDir, 'vite-dev.log'),
    `COMMAND: ${processLogs.viteDev.command}\nPID: ${processLogs.viteDev.pid}\nEXIT_CODE: ${processLogs.viteDev.exitCode}\n--- STDOUT ---\n${processLogs.viteDev.stdout}\n--- STDERR ---\n${processLogs.viteDev.stderr}\n`,
    'utf-8'
  );

  console.log(
    `All ${assertions.length} HTTP & Browser assertions passed! Evidence written to ${outputDir}`
  );
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
