/* Opens the page in Chromium and tries it the way a visitor would.
   Needs Node and Playwright. Usage:
     node tests/check_page.js [--three path/to/three.min.js] [--font path/to/font.woff2] [--shots folder]
   With --three and --font the check builds a preview that loads nothing from the network. */
const {chromium} = require('playwright');
const {execFileSync} = require('child_process');
const fs = require('fs'), path = require('path'), os = require('os');

const ROOT = path.resolve(__dirname, '..');
const args = process.argv.slice(2);
function opt(name) { const i = args.indexOf(name); return i >= 0 ? args[i + 1] : null; }
const shots = opt('--shots');
let page_url = 'file://' + path.join(ROOT, 'index.html');
if (opt('--three') || opt('--font')) {
  const out = fs.mkdtempSync(path.join(os.tmpdir(), 'ibr-'));
  const extra = [];
  if (opt('--font')) extra.push('--local-font', opt('--font'));
  if (opt('--three')) extra.push('--local-three', opt('--three'));
  execFileSync('python3', ['-I', path.join(ROOT, 'src', 'build.py'), out, ...extra]);
  page_url = 'file://' + path.join(out, 'index.html');
}

let failed = 0;
function check(name, ok, detail) {
  console.log((ok ? 'ok   ' : 'FAIL ') + name + (ok || !detail ? '' : ': ' + detail));
  if (!ok) failed++;
}

(async () => {
  const browser = await chromium.launch({args: ['--use-gl=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist']});
  async function open(opts = {}) {
    const ctx = await browser.newContext({viewport: {width: opts.width || 1280, height: 900},
      reducedMotion: opts.calm ? 'reduce' : 'no-preference', javaScriptEnabled: !opts.noScript});
    const page = await ctx.newPage();
    const errors = [];
    page.on('pageerror', e => errors.push(e.message));
    page.on('console', m => { if (m.type() === 'error') errors.push(m.text()); });
    if (opts.noThree) await page.route(/three(\.min)?\.js/, r => r.abort());
    await page.goto(page_url);
    await page.waitForTimeout(600);
    return {page, errors, ctx};
  }

  for (const width of [320, 390, 768, 1024, 1280, 1920]) {
    const {page, errors, ctx} = await open({width});
    check(`${width}px: no script errors`, errors.length === 0, errors.join('; '));
    const over = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
    check(`${width}px: nothing runs off the side`, over <= 0, `${over}px too wide`);
    await page.evaluate(() => document.getElementById('scene').scrollIntoView());
    await page.waitForTimeout(200);
    const st = await page.evaluate(() => window.__ibrHero.state());
    check(`${width}px: the dot field is running`, st.field && st.running, JSON.stringify(st));
    /* The answer box keeps clear of the input labels and of the output node. */
    const clash = await page.evaluate(() => {
      const box = document.getElementById('answer').getBoundingClientRect();
      const hits = [...document.querySelectorAll('.net text')].filter(t => {
        const r = t.getBoundingClientRect();
        return r.right > box.left && r.left < box.right && r.bottom > box.top && r.top < box.bottom;
      });
      return hits.map(t => t.textContent);
    });
    check(`${width}px: the answer box covers no label`, clash.length === 0, clash.join(', '));
    if (shots) await page.screenshot({path: path.join(shots, `page-${width}.png`), fullPage: true});
    await ctx.close();
  }

  {
    const {page, errors, ctx} = await open();
    for (let i = 0; i < 4; i++) {
      await page.click(`.stage-btn[data-stage="${i}"]`);
      const end = await page.evaluate(() => window.__ibrHero.state().end);
      await page.evaluate(e => window.__ibrHero.seek(e), end);
      const got = await page.evaluate(() => ({
        pressed: [...document.querySelectorAll('.stage-btn')].map(b => b.getAttribute('aria-pressed')),
        answer: document.getElementById('answer-text').textContent,
        status: document.getElementById('card-status').textContent,
        runs: document.getElementById('runs').textContent,
        say: document.getElementById('scene-say').textContent,
      }));
      const data = JSON.parse(await page.evaluate(() => document.getElementById('hero-data').textContent));
      const st = data.stages[i];
      check(`stage ${i + 1}: its button is pressed`, got.pressed.indexOf('true') === i && got.pressed.filter(p => p === 'true').length === 1);
      check(`stage ${i + 1}: answer is "${st.answer}"`, got.answer === st.answer, got.answer);
      check(`stage ${i + 1}: status`, got.status === data.status[st.waves ? 'found' : 'fizzled'], got.status);
      check(`stage ${i + 1}: listed under your runs`, got.runs.includes(st.answer), got.runs);
      check(`stage ${i + 1}: told to screen readers`, got.say.includes(st.answer), got.say);
    }
    const color = await page.evaluate(() => { window.__ibrHero.go(0); window.__ibrHero.seek(window.__ibrHero.state().end); return getComputedStyle(document.getElementById('answer-text')).color; });
    check('a fizzled answer is red', color === 'rgb(194, 59, 59)', color);
    await page.click('#again');
    const st = await page.evaluate(() => window.__ibrHero.state());
    check('Run again starts the stage over', st.stage === 0 && st.t < 5, JSON.stringify(st));
    check('no script errors while running the stages', errors.length === 0, errors.join('; '));
    await ctx.close();
  }

  {
    const {page, errors, ctx} = await open({calm: true});
    const a = await page.evaluate(() => window.__ibrHero.state());
    await page.waitForTimeout(500);
    const b = await page.evaluate(() => window.__ibrHero.state());
    check('reduced motion: shows the finished stage and does not move', !a.running && a.t === a.end && b.t === a.t, JSON.stringify(b));
    await page.click('.stage-btn[data-stage="0"]');
    const c = await page.evaluate(() => window.__ibrHero.state());
    check('reduced motion: a stage button jumps to its answer', c.stage === 0 && c.t === c.end, JSON.stringify(c));
    check('reduced motion: no script errors', errors.length === 0, errors.join('; '));
    await ctx.close();
  }

  {
    const {page, errors, ctx} = await open({noThree: true});
    const st = await page.evaluate(() => window.__ibrHero.state());
    const flat = await page.evaluate(() => getComputedStyle(document.getElementById('field'), '::before').display);
    check('without three.js: the network still runs over a flat dot pattern', st.running && !st.field && flat !== 'none', JSON.stringify(st));
    check('without three.js: only the blocked library is an error', errors.every(e => /three|ERR_FAILED/i.test(e)), errors.join('; '));
    await ctx.close();
  }

  {
    const {page, ctx} = await open({noScript: true});
    const vis = await page.evaluate(() => getComputedStyle(document.querySelector('.net-flat')).display);
    check('without scripts: a still drawing of the network is shown', vis !== 'none', vis);
    await ctx.close();
  }

  await browser.close();
  console.log(failed ? `${failed} check(s) failed` : 'all checks passed');
  process.exit(failed ? 1 : 0);
})();
