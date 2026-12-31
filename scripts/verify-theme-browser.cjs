/* Local production-browser verification with fixture responses only. No backend is contacted.
   Requires Node 22+ and Edge; override EDGE_PATH if necessary. Screenshots go to ignored tmp/. */
const fs = require('node:fs');
const path = require('node:path');
const http = require('node:http');
const assert = require('node:assert/strict');
const { spawn } = require('node:child_process');
const output = path.resolve('tmp/theme-visual');
fs.mkdirSync(output, { recursive: true });
const user = { id: 1, displayName: 'Alice', email: 'alice@example.test', role: 'ADMIN' };
const profile = { ...user, username: 'alice', avatar: 'rabbit', biography: 'A little focus, a little growth.', createdAt: '2026-01-01T00:00:00Z', planted: 3, focusMinutes: 45 };
const summary = { id: 3, name: 'Sage & sunlight', description: 'Our shared corner of calm.', visibility: 'PUBLIC', role: 'OWNER' };
const personal = { id: 2, mapKey: 'personal-v1', rows: 44, cols: 44, revision: 1, objects: [], terrain: Array(44).fill('G'.repeat(44)), name: 'Alice', role: 'OWNER', canEdit: true, communityCampus: false };
const shared = { ...personal, ...summary, mapKey: 'youcode-v1', rows: 80, cols: 80, terrain: Array(80).fill('G'.repeat(80)), communityCampus: true };
const session = { id: 7, flowerId: 1, durationMinutes: 25, status: 'PAUSED', elapsedSeconds: 600, startedAt: null, completedAt: null, createdAt: '2026-12-30T10:00:00Z' };
const economy = {
  wallet: { xp: 1500, availableXp: 500, coins: 120 }, exchangeRate: { xp: 100, coins: 10 },
  catalog: [{ id: 'daisy', assetId: 'daisy', name: 'Daisy', description: 'A bright little beginning.', category: 'FLOWER', coinPrice: 20, unlockXp: 0, footprint: 1, width: 44, height: 53, anchorX: .5, anchorY: .92 }],
  inventory: [{ itemId: 'daisy', quantity: 2 }], animals: [],
};
let historyCompleted = false;
let slowGarden = false;
let apiRequests = 0;
function fixture(url) {
  if (url === '/auth/browser-session') return { user, token: 'local-visual-fixture' };
  if (url === '/sessions') return historyCompleted ? [{ ...session, status: 'COMPLETED' }] : [session];
  if (url === '/profile') return profile;
  if (url === '/economy') return economy;
  if (url === '/economy/exchanges') return [];
  if (url === '/gardens/personal/discover') return [{ id: 1, ownerName: 'Alice' }];
  if (url === '/gardens/personal' || url === '/gardens/personal/1') return personal;
  if (url === '/gardens') return [summary];
  if (url === '/gardens/3') return shared;
  if (url === '/gardens/3/members') return [{ userId: 1, displayName: 'Alice', role: 'OWNER', joinedAt: profile.createdAt }];
  if (url === '/admin/overview') return { users: 12, active: 10, blocked: 2, gardens: 8, personal: 6, shared: 2 };
  if (url.startsWith('/admin/users')) return { items: [{ ...profile, id: 2, role: 'USER', status: 'ACTIVE' }], more: false };
  if (url.startsWith('/admin/gardens')) return { items: [], more: false };
  return [];
}
const browserRoot = path.resolve('dist/app/browser');
const server = http.createServer((req, res) => {
  const url = new URL(req.url, 'http://localhost');
  if (url.pathname.startsWith('/api/')) {
    apiRequests++;
    const respond = () => { res.writeHead(200, { 'content-type': 'application/json' }); res.end(JSON.stringify(fixture(url.pathname.slice(4) + url.search))); };
    if (slowGarden && url.pathname === '/api/gardens/personal') setTimeout(respond, 3000); else respond();
    return;
  }
  const requested = path.resolve(browserRoot, '.' + decodeURIComponent(url.pathname));
  if (!requested.startsWith(browserRoot + path.sep) && requested !== browserRoot) { res.writeHead(403).end(); return; }
  const file = fs.existsSync(requested) && fs.statSync(requested).isFile() ? requested : path.join(browserRoot, 'index.csr.html');
  const types = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.svg': 'image/svg+xml', '.png': 'image/png', '.jpg': 'image/jpeg', '.jpeg': 'image/jpeg', '.ico': 'image/x-icon' };
  res.writeHead(200, { 'content-type': types[path.extname(file)] || 'application/octet-stream' });
  fs.createReadStream(file).pipe(res);
});
const delay = ms => new Promise(resolve => setTimeout(resolve, ms));
let edge;
let socket;
let nextId = 0;
const pending = new Map();
const exceptions = [];
function command(method, params = {}) {
  const id = ++nextId;
  return new Promise((resolve, reject) => {
    const timeout = setTimeout(() => { pending.delete(id); reject(Error('CDP timeout: ' + method)); }, 15000);
    pending.set(id, { resolve: result => { clearTimeout(timeout); resolve(result); }, reject });
    socket.send(JSON.stringify({ id, method, params }));
  });
}
async function evaluate(expression) {
  const result = await command('Runtime.evaluate', { expression, awaitPromise: true, returnByValue: true });
  if (result.exceptionDetails) throw Error(result.exceptionDetails.text + ': ' + JSON.stringify(result.exceptionDetails.exception));
  return result.result?.value;
}
async function waitFor(expression) {
  for (let attempt = 0; attempt < 100; attempt++) { if (await evaluate(expression)) return; await delay(100); }
  throw Error('Timed out: ' + expression);
}
async function capture(name) {
  const { data } = await command('Page.captureScreenshot', { format: 'png' });
  fs.writeFileSync(path.join(output, name + '.png'), Buffer.from(data, 'base64'));
}
async function clickText(text) {
  return evaluate(`(() => { const button = [...document.querySelectorAll('button')].find(b => b.textContent.trim().endsWith(${JSON.stringify(text)})); if (!button) throw Error('Missing button: ' + ${JSON.stringify(text)}); button.click(); })()`);
}
async function main() {
  await new Promise(resolve => server.listen(4173, '127.0.0.1', resolve));
  edge = spawn(process.env.EDGE_PATH || 'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe', [
    '--headless=new', '--disable-gpu', '--no-first-run', '--disable-background-networking',
    '--remote-debugging-port=9223', '--user-data-dir=' + path.join(output, 'browser-profile'), 'about:blank',
  ], { windowsHide: true, stdio: 'ignore' });
  let targets;
  for (let attempt = 0; attempt < 100; attempt++) {
    try { targets = await (await fetch('http://127.0.0.1:9223/json')).json(); break; } catch { await delay(100); }
  }
  assert(targets, 'Edge debugging endpoint did not start');
  socket = new WebSocket(targets.find(target => target.type === 'page').webSocketDebuggerUrl);
  await new Promise(resolve => { socket.onopen = resolve; });
  socket.onmessage = ({ data }) => {
    const message = JSON.parse(data);
    if (message.method === 'Runtime.exceptionThrown') exceptions.push(message.params.exceptionDetails);
    if (pending.has(message.id)) {
      const task = pending.get(message.id); pending.delete(message.id);
      if (message.error) task.reject(Error(JSON.stringify(message.error))); else task.resolve(message.result);
    }
  };
  await command('Page.enable');
  await command('Runtime.enable');
  let initScript;
  const results = [];
  for (const theme of ['light', 'dark']) {
    if (initScript) await command('Page.removeScriptToEvaluateOnNewDocument', { identifier: initScript });
    initScript = (await command('Page.addScriptToEvaluateOnNewDocument', {
      source: `localStorage.setItem('bloomtime.theme.v1', '${theme}'); localStorage.setItem('bloomtime.sound.v1', '{"enabled":false,"volume":0.5}');`,
    })).identifier;
    await command('Emulation.setDeviceMetricsOverride', { width: 1440, height: 1000, deviceScaleFactor: 1, mobile: false });
    for (const route of ['/', '/focus', '/select', '/collection', '/stats', '/marketplace', '/inventory', '/shared-gardens', '/shared-gardens/3', '/profile', '/admin', '/auth', '/garden', '/garden?shared=3']) {
      await command('Page.navigate', { url: 'http://127.0.0.1:4173' + route });
      await waitFor(`document.querySelector('app-root main') && document.documentElement.dataset.theme === '${theme}' && document.querySelector('app-sound-settings button')`);
      await delay(route.startsWith('/garden') ? 1200 : 350);
      if (route.startsWith('/garden')) {
        const expected = route.includes('shared=3')
          ? (theme === 'dark' ? 'youcode-night.jpeg' : 'youcode-lawn.png')
          : (theme === 'dark' ? 'personal-night.jpeg' : 'personal-cottage.png');
        await waitFor(`document.querySelector('.touch-none img')?.src.endsWith('${expected}') && document.querySelector('.touch-none img')?.complete`);
      }
      assert.equal(await evaluate('document.documentElement.scrollWidth > innerWidth'), false, 'Overflow ' + route);
      const name = theme + '-' + (route.slice(1).replace(/[^a-z0-9]/g, '-') || 'landing');
      await capture(name);
      const colors = await evaluate(`({ background: getComputedStyle(document.body).backgroundColor, text: getComputedStyle(document.querySelector('main')).color, panel: document.querySelector('.storybook-panel') ? getComputedStyle(document.querySelector('.storybook-panel')).backgroundColor : null })`);
      assert.equal(colors.background, theme === 'dark' ? 'rgb(25, 30, 26)' : 'rgb(255, 245, 223)');
      results.push({ theme, route, ...colors });
      if (route === '/marketplace') { await clickText('Exchange XP'); await delay(150); await capture(theme + '-exchange-dialog'); }
      if (route === '/profile') { await clickText('Settings'); await delay(150); await capture(theme + '-profile-settings'); }
      if (route === '/collection') { await clickText('View growth stages'); await delay(150); await capture(theme + '-collection-dialog'); }
      if (route === '/admin') { await clickText('Details'); await delay(150); await capture(theme + '-admin-dialog'); }
      if (route === '/garden') {
        await evaluate(`document.querySelector('button[aria-label="Settings"]').click()`);
        await capture(theme + '-garden-settings');
        const requestsBeforeSwitch = apiRequests;
        await clickText(theme === 'dark' ? 'Light' : 'Dark');
        await clickText(theme === 'dark' ? 'Dark' : 'Light');
        const expected = theme === 'dark' ? 'personal-night.jpeg' : 'personal-cottage.png';
        await waitFor(`document.querySelector('.touch-none img')?.src.endsWith('${expected}')`);
        assert.equal(apiRequests, requestsBeforeSwitch, 'Garden theme switches must not issue API requests');
      }
      if (route === '/focus') {
        await evaluate(`document.querySelector('app-sound-settings details').open = true`);
        await capture(theme + '-global-settings');
      }
    }
    await command('Emulation.setDeviceMetricsOverride', { width: 390, height: 844, deviceScaleFactor: 1, mobile: true });
    for (const route of ['/auth', '/focus', '/marketplace', '/profile', '/garden']) {
      await command('Page.navigate', { url: 'http://127.0.0.1:4173' + route });
      await waitFor(`document.querySelector('app-sound-settings button')`);
      await delay(600);
      assert(await evaluate('document.documentElement.scrollWidth <= 390'), 'Mobile overflow ' + route);
      await capture(theme + '-mobile-' + route.slice(1));
      if (route === '/focus') {
        await evaluate(`document.querySelector('app-sound-settings details').open = true`);
        await capture(theme + '-mobile-global-settings');
      }
    }
    await command('Emulation.setDeviceMetricsOverride', { width: 320, height: 568, deviceScaleFactor: 1, mobile: true });
    await command('Page.navigate', { url: 'http://127.0.0.1:4173/auth' });
    await waitFor(`document.querySelector('app-sound-settings button')`);
    await delay(300);
    assert(await evaluate('document.documentElement.scrollWidth <= 320'), '320px overflow');
    await capture(theme + '-small-mobile-auth');
  }
  // Live System changes, persisted reload, and navigation retain the chosen preference.
  await command('Page.removeScriptToEvaluateOnNewDocument', { identifier: initScript });
  await command('Page.navigate', { url: 'http://127.0.0.1:4173/focus' });
  await waitFor(`document.querySelector('app-theme-selector button')`);
  await delay(500);
  const requestsBeforeThemeChange = apiRequests;
  await clickText('System');
  await command('Emulation.setEmulatedMedia', { features: [{ name: 'prefers-color-scheme', value: 'dark' }] });
  await waitFor(`document.documentElement.dataset.theme === 'dark'`);
  await command('Emulation.setEmulatedMedia', { features: [{ name: 'prefers-color-scheme', value: 'light' }] });
  await waitFor(`document.documentElement.dataset.theme === 'light'`);
  await clickText('Dark');
  await delay(200);
  assert.equal(apiRequests, requestsBeforeThemeChange, 'Theme changes must not issue API requests');
  await command('Page.reload');
  await waitFor(`document.querySelector('app-theme-selector button') && document.documentElement.dataset.theme === 'dark'`);
  historyCompleted = true;
  await evaluate(`document.dispatchEvent(new Event('visibilitychange'))`);
  await waitFor(`document.body.textContent.includes('Great work! Time to take a break.')`);
  await capture('dark-mobile-completion-notification');
  slowGarden = true;
  await command('Page.navigate', { url: 'http://127.0.0.1:4173/garden' });
  await waitFor(`document.body.textContent.includes('Growing your garden')`);
  await capture('dark-mobile-loading');
  assert.equal(exceptions.length, 0, JSON.stringify(exceptions));
  fs.writeFileSync(path.join(output, 'results.json'), JSON.stringify(results, null, 2));
  console.log(`PASS: ${results.length} desktop page/theme combinations, 12 mobile views (390px/320px), dialogs/settings/notification/loading, live System changes and persisted reload. No runtime exceptions or horizontal page overflow. Screenshots: ${output}`);
}
main().catch(error => { console.error(error); process.exitCode = 1; }).finally(async () => {
  if (socket?.readyState === WebSocket.OPEN) await command('Browser.close').catch(() => undefined);
  socket?.close(); edge?.kill(); server.close();
});
