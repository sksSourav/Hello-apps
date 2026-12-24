'use strict';
/* Opens every tool in Chromium and checks its results. Run: npm i playwright && node tests/run.js [slug ...] */
const http = require('http'), fs = require('fs'), path = require('path');
const { chromium } = (() => { try { return require('playwright'); } catch { return require(path.join(require('child_process').execSync('npm root -g').toString().trim(), 'playwright')); } })();
const ROOT = path.join(__dirname, '..'), PORT = 8124, URL0 = `http://localhost:${PORT}/`;
const CATALOG = new Function(fs.readFileSync(path.join(ROOT, 'catalog.js'), 'utf8') + ';return CATALOG')();
const NOW = '2026-12-24T14:00:00Z';

/* what the example must say; the numbers were worked out by hand */
const EXPECT = {
  'agent-permission-slip': ['At most €60.00 in one purchase', 'Silence is not a yes'], 'agent-log-check': ['Spent in total: €204.30 of €150.00', 'possibly charged twice'], 'agent-goodbye': ['Thu, 31 Dec 2026: Second test', 'Sat, 23 Jan 2027'], 'agent-dispute-letter': ['The purchase was 3 days ago', 'placed by an AI assistant'], 'claim-splitter': ['4 claims to check'], 'ai-memory-check': ['5 of 7 memories'], 'delegate-or-do': ['Transfer the deposit: it cannot be undone'], 'notetaker-consent': ['Still ask Chen'], 'summary-check': ['Numbers that are not in the original: 421'], 'round-trip-check': ['A “not” was added or lost', 'A number changed'], 'quote-check': ['Close, but changed'],
  'breach-combo': ['Taking over your phone number'], 'lost-phone-drill': ['3 of 7 bad days'], 'share-less-id': ['3 things more than usual'], 'permission-match': ['Say no to 3 permissions'], 'voice-exposure': ['3 of 5'], 'flight-claim-clock': ['Sat, 5 Aug 2028', '€400'], 'ask-why': ['Articles 15 and 22'], 'not-my-training-data': ['Articles 15, 17 and 21'], 'number-goodbye': ['Wed, 24 Feb 2027', 'Main email'], 'recording-rules-sign': ['No recording here'], 'support-sunset': ['€126.60'], 'used-battery-value': ['about 41 km', '€96.12 more'], 'age-check-chooser': ['credit card check'],
  'why-is-my-bill-higher': ['€34.00 higher', '€8.70'], 'same-price-check': ['€23.00 apart, or 12%'], 'shelf-to-till': ['You paid €1.50 too much'], 'what-is-really-in-it': ['22.8 to 28%'], 'family-plan-puzzle': ['€263.64 a year'], 'card-domino': ['Car insurance first'], 'copycat-reviews': ['3 of 4 reviews'], 'card-outage-cash': ['€200.00'], 'nights-here-split': ['€66.65', '€41.54', '€77.81'], 'read-back-numbers': ['This is a valid IBAN'], 'breaker-hunt': ['540 watts', '120 watts are not explained'], 'night-leak-test': ['7.1 litres an hour', '62 m³'], 'charger-drawer': ['Keep 2 of 5'], 'cable-sorter': ['up to 60 W'], 'cloud-off-test': ['Front door lock'], 'smart-home-move-out': ['last of all'], 'robot-ready-home': ['3 of 6 rooms'], 'shared-charger-rota': ['Everyone gets a full charge'],
  'outage-food-clock': ['Freezer, full'], 'blackout-ration': ['4 h 34 min'], 'flood-lift-order': ['Passports and papers'], 'grab-route': ['8 things in 12 min'], 'medicine-heat-budget': ['10 hours left'], 'shady-side': ['south-west'], 'say-where-i-am': ['46° 33.488′ N', 'four six point five five eight one'], 'check-in-ring': ['Backup: Ben'], 'phones-dead-plan': ['4 cards'], 'cool-room-map': ['Sleep in: Cellar'], 'lithium-drawer-check': ['Act now: Old phone'],
  'one-oven-plan': ['Start at 17:14', '18:20', '19:00'], 'quiet-hours-deal': ['17:30 to 18:15'], 'thermostat-truce': ['Set it to 22 °C'], 'fewest-loads': ['5 loads'], 'sibling-care-share': ['€362.29 more', '7.1 hours'], 'care-handover': ['drinking and skin'], 'doctor-opener': ['It started three weeks ago', 'Call the emergency number'], 'how-big-is-it': ['2.7 times the volume'], 'bench-to-bench': ['60 m too far'], 'same-ingredient-check': ['Too much paracetamol', '4,600 mg'], 'one-pharmacy-trip': ['Cholesterol: 10 tablets', 'Diabetes: 16 tablets'],
  'least-regret-vote': ['Indian', 'An ordinary vote would choose Sushi'], 'leave-early-agenda': ['1 h 20 min', 'Eli: 10:15'], 'skill-swap-circle': ['5 of 6 people'], 'shift-swap-chain': ['3 people can swap', 'Chen takes Sat early from Ana'], 'fair-ride-split': ['Ana €4.75, Ben €10.53, Chen €26.72'], 'chat-catch-up': ['2 questions waiting for you'], 'reply-debt': ['Ben, Mia’s teacher and Aunt Rose'], 'bag-shuffle': ['Everything fits', '22.6 of 23 kg'], 'photo-ok-list': ['2 of 4 photos'], 'only-you-know': ['5 things depend on one person'], 'explain-it-back': ['4 of 6 ideas', 'carbon dioxide'], 'will-it-open-in-2050': ['4 of 11 files'], 'latest-moment-to-leave': ['Start at 23:18', 'misses the last Train'], 'charge-here-or-next': ['saves about 29 min', '11%'], 'tare-card': ['Inside: 750 g, which costs €5.18'], 'handover-card': ['WTU207C1234F'], 'date-mix-up-catcher': ['Saturday 3 April 2027 or Thursday 4 March 2027', '15 April 2027'], 'speech-trimmer': ['from 1:48 to 1:25'], 'grown-up-accounts': ['80 days until Mia', 'Mon, 14 Dec 2026, now'], 'rain-plan-shuffle': ['Climbing park (booked)'], 'photo-loss-drill': ['4 bad days'], 'repair-ticket': ['Pull the plug'], 'real-free-time': ['5 h 10 min', '7 h 45 min']
};

/* tools with buttons or a second state */
const click = (p, t) => p.getByRole('button', { name: t }).first().click();
const row = (p, k, i, c) => p.locator(`[data-rows="${k}"] .row`).nth(i).locator(`[data-k="${c}"]`);
const ACT = {
  'secret-budget': async p => { await p.fill('#k', '3'); await click(p, 'Start'); for (const [i, x] of ['300', '120,50', '200'].entries()) { await p.fill('#v', x); await click(p, 'Save and hide'); if (i < 2) await click(p, 'I am person'); } return 'Up to €120.00'; },
  'reach-a-human': async p => { await click(p, /^Start the clock/); await p.click('[data-tap] >> nth=1'); await p.click('[data-tap] >> nth=1'); return /2/; },
  'cancel-maze': async p => { await click(p, /^Start the clock/); await p.click('[data-tap] >> nth=0'); await p.click('[data-tap] >> nth=8'); return /1/; },
  'feed-taste-test': async p => { for (let i = 0; i < 6; i++) await p.click(`[data-tap] >> nth=${i % 3}`); return /6/; },
  'people-or-bots': async p => { await click(p, '30 min with a person'); await click(p, '10 min with a chatbot'); return '30 min with people, 10 min with chatbots'; },
  'think-first': async p => { await p.locator('textarea, input').first().fill('Why is the sky blue?'); await p.locator('textarea, input').nth(1).fill('Because air scatters blue light'); await click(p, 'Fairly sure'); return /sky blue|ask/i; },
  'live-call-challenge': async p => { await click(p, 'Three new ones'); return 'Passing is not proof'; },
  'scam-pause': async p => { await click(p, /start 10 minutes/); await p.waitForTimeout(1300); return /9:5\d/; },
  'payee-fingerprint': async p => { const f = p.locator('#body input'); await f.nth(0).fill('Plumber'); await f.nth(1).fill('DE89370400440532013000'); await click(p, 'Check it'); await p.waitForTimeout(200); await f.nth(0).fill('Plumber'); await f.nth(1).fill('GB82WEST12345698765432'); await click(p, 'Check it'); return /different|not the same|changed|stop/i; },
  'password-fire-drill': async p => { await p.fill('#n', 'Vault'); await p.fill('#a', 'correct horse'); await p.fill('#b', 'correct horse'); await click(p, 'Start practising'); await p.getByText('Come back tomorrow').waitFor(); await p.locator('form[data-id] input').fill('wrong horse!'); await click(p, 'Check'); await p.getByText('That was not it').waitFor(); if ((await p.evaluate(() => JSON.stringify(localStorage))).includes('horse')) throw new Error('password was stored'); await p.locator('form[data-id] input').fill('correct horse'); await click(p, 'Check'); await p.getByText('You know it').waitFor(); return 'Next time: Sat, 26 Dec 2026'; },
  'tap-square-14': async p => { const b = await p.locator('canvas').boundingBox(); await p.locator('canvas').click({ position: { x: b.width * 0.7, y: b.height * 0.28 } }); return 'Tap square 14'; },
  'tap-size-finder': async p => { await click(p, 'Start'); for (let i = 0; i < 30; i++) await p.locator('[data-dot]').dispatchEvent('pointerdown', await p.locator('[data-dot]').evaluate(d => { const r = d.getBoundingClientRect(); return { clientX: r.left + r.width / 2, clientY: r.top + r.height / 2 }; })); return 'Normal buttons fit you'; },
  'quiet-table-finder': async p => { await click(p, 'Measure here'); await p.getByText('Done.').waitFor({ timeout: 15000 }); return 'Sit at: Table by the window'; },
  'claim-splitter': async p => { await click(p, 'Confirmed'); return '1 confirmed'; },
  'same-ingredient-check': async p => { await row(p, 'p', 1, 'i').fill('Acetaminophen'); await row(p, 'p', 1, 'k').fill('2'); return /3,600 mg/; },
  'latest-moment-to-leave': async p => { await p.fill('[data-k=by]', '01:00'); return 'Start at 22:48'; },
  'fair-ride-split': async p => { await p.fill('[data-k=fare] >> nth=0', '10'); await p.fill('[data-k=base] >> nth=0', '0'); return /Ana €0.83, Ben €2.40, Chen €6.77/; },
  'bag-shuffle': async p => { await row(p, 'i', 0, 'kg').fill('14'); return /does not fit/; },
  'explain-it-back': async p => { await p.fill('[data-k=e]', 'Plants take in CO2, water and light, because they need sugars. So that they grow, chlorophyl catches light, and oxygen leaves the leaf.'); return '6 of 6 ideas'; },
  'date-mix-up-catcher': async p => { await p.selectOption('[data-k=me]', 'md'); return 'on Thursday 4 March 2027'; },
  'least-regret-vote': async p => { await row(p, 'o', 2, 'p4').fill('0'); return 'Pizza'; },
  'thermostat-truce': async p => { await row(p, 'p', 2, 'must').selectOption('no'); return 'Set it to 21 °C'; },
  'read-back-numbers': async p => { await p.locator('#body [data-k]').first().fill('DE89370400440532013001'); return /not a valid|mistake|wrong/i; }
};
const RAN = new Set(['secret-budget', 'reach-a-human', 'cancel-maze', 'feed-taste-test', 'people-or-bots', 'think-first', 'live-call-challenge', 'scam-pause', 'payee-fingerprint', 'password-fire-drill', 'tap-square-14', 'tap-size-finder', 'quiet-table-finder']);
const BAD = /NaN|undefined|Infinity|\[object|could not be read/;

(async () => {
  const type = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css' };
  const server = http.createServer((q, r) => { const f = path.join(ROOT, decodeURI(q.url.split('?')[0]).replace(/\/$/, '/index.html')); fs.readFile(f, (e, b) => { r.writeHead(e ? 404 : 200, { 'content-type': type[path.extname(f)] || 'text/plain' }); r.end(e ? '' : b); }); }).listen(PORT);
  const browser = await chromium.launch({ args: ['--use-fake-device-for-media-stream', '--use-fake-ui-for-media-stream'] });
  const fail = []; let checks = 0; const ok = (c, m) => { checks++; if (!c) fail.push(m); };
  const page = async () => { const c = await browser.newContext({ viewport: { width: 390, height: 844 }, timezoneId: 'Europe/Zurich', locale: 'en-GB', permissions: ['microphone'] }), p = await c.newPage(); p.errs = []; p.out = []; p.setDefaultTimeout(5000); p.on('pageerror', e => p.errs.push(String(e))); p.on('console', m => m.type() === 'error' && p.errs.push(m.text())); p.on('request', r => { if (!r.url().startsWith(URL0) && !r.url().startsWith('blob:')) p.out.push(r.url()); }); return p; };
  const only = process.argv.slice(2), todo = CATALOG.filter(t => !only.length || only.includes(t.slug)), files = fs.readdirSync(path.join(ROOT, 'tools')).map(f => f.slice(0, -3));
  ok(CATALOG.length === 100 && new Set(CATALOG.map(t => t.slug)).size === 100 && files.length === 100 && CATALOG.every(t => files.includes(t.slug)), 'the catalogue and the tools folder do not match');

  const one = async (t, p) => {
    const s = t.slug, say = m => `${s}: ${m}`; p.errs.length = p.out.length = 0;
    await p.clock.setFixedTime(new Date(NOW)); if (s === 'scam-pause' || s === 'quiet-table-finder' || s === 'tap-size-finder') { await p.context().close(); p = await page(); }
    await p.goto(URL0 + '#/' + s); await p.reload(); const form = !RAN.has(s); await p.waitForSelector(form ? '#out > *' : '#body > *', { state: 'attached' });
    const text = () => p.innerText('main'), wide = async m => ok(await p.evaluate(() => document.documentElement.scrollWidth) <= 390, say('scrolls sideways ' + m)); let x = await text();
    for (const e of EXPECT[s] || []) ok(x.includes(e), say(`missing “${e}”`)); ok(!BAD.test(x), say('broken text')); ok(EXPECT[s] || ACT[s], say('has no check')); await wide('at the start');
    ok(await p.evaluate(() => [...document.querySelectorAll('main :is(input,select,textarea)')].every(i => i.labels?.length || i.getAttribute('aria-label'))), say('a field has no label'));
    if (ACT[s]) { try { const want = await ACT[s](p); await p.waitForTimeout(260); x = await text(); ok(want instanceof RegExp ? want.test(x) : x.includes(want), say(`after use, missing ${want}`)); ok(!BAD.test(x), say('broken text after use')); await wide('after use'); } catch (e) { ok(false, say('use failed: ' + e.message.split('\n')[0])); } }
    if (form) {
      const add = p.locator('[data-add]'); for (let i = 0, k = await add.count(); i < k; i++) await add.nth(i).click(); await p.waitForTimeout(200); ok(!BAD.test(await p.innerText('#out')), say('broken with an empty line'));
      await p.click('#blank'); await p.waitForTimeout(40); x = await p.innerText('#out'); ok(!BAD.test(x), say('broken when empty: ' + x.slice(0, 80))); await wide('when empty');
      await p.click('#again'); await p.waitForTimeout(40); x = await p.innerText('main'); if (EXPECT[s]) ok(x.includes(EXPECT[s][0]), say('the example does not come back'));
    }
    ok(!p.errs.length, say('console: ' + p.errs[0])); ok(!p.out.length, say('contacted ' + p.out[0])); return p;
  };
  await Promise.all(Array.from({ length: 4 }, async () => { let p = await page(); for (let t; (t = todo.shift());) try { const q = await one(t, p); if (q !== p || RAN.has(t.slug)) { await q.context().close(); p = await page(); } } catch (e) { ok(false, `${t.slug}: ${e.message.split('\n')[0]}`); await p.context().close(); p = await page(); } }));

  if (!only.length) {
    const p = await page(); await p.goto(URL0); ok(await p.locator('a.tool').count() === 100, 'home: not 100 cards');
    await p.fill('#q', 'neighbour'); ok(/Quiet hours deal/.test(await p.innerText('#list')), 'home: search'); await p.fill('#q', 'zzz'); ok(/No tool matches/.test(await p.innerText('main')), 'home: no result'); await p.fill('#q', ''); await click(p, 'Emergencies'); ok(await p.locator('a.tool').count() === 10, 'home: filter');
    await p.goto(URL0 + '#/tare-card'); await p.selectOption('#cur', '£'); ok(/£5.18/.test(await p.innerText('#out')), 'currency'); await p.fill('[data-k=full]', '1486'); await p.waitForTimeout(250); await p.reload(); await p.waitForSelector('#out > *'); ok(/Inside: 1,000 g/.test(await p.innerText('#out')), 'typed values are not kept');
    await p.goto(URL0 + '#/bench-to-bench'); await p.waitForSelector('.row'); await row(p, 'p', 0, 'n').fill('<img src=x onerror=alert(1)>'); await p.waitForTimeout(250); ok(await p.locator('#out img').count() === 0, 'typed text is not escaped');
    await p.goto(URL0 + '#/number-goodbye'); await p.waitForSelector('#out > *'); const [d] = await Promise.all([p.waitForEvent('download'), click(p, 'Add these dates')]), ics = fs.readFileSync(await d.path(), 'utf8'); ok(ics.startsWith('BEGIN:VCALENDAR\r\n') && ics.trim().endsWith('END:VCALENDAR'), 'calendar file');
    await p.goto(URL0 + '#/handover-card'); await p.waitForSelector('.sheet svg'); await p.emulateMedia({ media: 'print' }); ok(await p.locator('.sheet').isVisible() && !await p.locator('form').isVisible(), 'print view'); ok(!p.errs.length, 'home: ' + p.errs[0]);
  }
  await browser.close(); server.close(); console.log(fail.length ? fail.join('\n') + `\n\n${fail.length} of ${checks} checks failed` : `All ${checks} checks passed`); process.exit(fail.length ? 1 : 0);
})();
