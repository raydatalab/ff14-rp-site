(() => {
  history.scrollRestoration = 'manual'; scrollTo(0, 0);
  // 正式站在页面里设 window.HOME_ROOT = '' 和 HOME_MASK；预览默认指回仓库根
  const ROOT = window.HOME_ROOT ?? '../../../', R = ROOT + 'images/';
  const q = new URLSearchParams(location.search);
  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const $ = id => document.getElementById(id);

  // 员工数据：优先 Codex 生成的 P2_STAFF（含修正头像和新员工），否则回退 P1 数据
  // 员工数据：预览用 P2_STAFF；正式站直接读 staff-data.js + 素材清单
  const S = window.P2_STAFF || (window.staffData || []).map(s => ({ name: s.name, index: s.index, face: ROOT + ((window.SITE_ASSETS && SITE_ASSETS.staff[s.image] || {}).face || s.image) }));
  const N = S.length;
  // Keep the grid compact at non-square roster counts and centre the final row.
  const gridMedia = matchMedia("(max-width: 720px)");
  const gridCols = () => Math.max(1, Math.min(gridMedia.matches ? 7 : 8, Math.ceil(Math.sqrt(N))));
  const balanceGrid = (grid, gap) => {
    const cols = gridCols(), rows = Math.ceil(N / cols);
    grid.classList.add("balanced-grid");
    grid.style.setProperty("--grid-cols", cols);
    grid.style.setProperty("--grid-width-units", cols + Math.max(0, cols - 1) * gap);
    grid.style.setProperty("--grid-height-units", rows + Math.max(0, rows - 1) * gap);
    return cols;
  };

  // ── 资源：进入按钮只等「朝」一张。遮罩和其余三张天空后台低优先级加载 ──
  // 档位：省流量/2G 直接用 960；否则按屏幕选 1600 或 2884；首图超过 1.5 秒，其余自动降到 960。
  // 4 秒还没到，先用极小预览图（LQIP）垫底放行，原图到了再替换。
  const conn = navigator.connection || {};
  const tight = conn.saveData || /2g/.test(conn.effectiveType || '') || q.get('net') === 'slow';
  const skies = [['day', '日', '朝'], ['clear', '晴', '晴'], ['cloud', '云', '云'], ['night', '夜', '夜']];
  const pick = (tier, k, zh) => tier === 'l' ? `${R}groups/${encodeURIComponent('合照' + zh)}.webp` : `${R}home/sky-${k}-${tier === 'm' ? 1600 : 960}.webp`;
  let tier = tight ? 's' : innerWidth * devicePixelRatio > 1700 ? 'l' : 'm';
  const src = skies.map(([k, zh]) => pick(tier, k, zh));
  const LQ = window.P2_LQIP || {};
  const MASK = new URL(window.HOME_MASK ?? 'media/lineup-mask.webp', document.baseURI).href;
  const load = (u, pri) => new Promise(r => { const im = new Image(); if (pri) im.fetchPriority = pri; im.onload = () => r(true); im.onerror = () => r(false); im.src = u; });
  const wait = ms => new Promise(r => setTimeout(() => r(false), ms));

  const world = $('world');
  world.innerHTML = skies.map(([k], i) => `<div class="layer" data-i="${i}"><div class="sky"${LQ[k] ? ` style="background-image:url('${LQ[k]}')"` : ''}></div></div>`).join('')
    + '<h1 class="title" id="title"><span>肥</span><span>肥</span><br><span>之</span><span>家</span></h1>'
    + src.map((_, i) => `<div class="layer" data-i="${i}"><div class="fg"></div></div>`).join('');
  const got = [false, false, false, false]; let maskOk = false;
  const paintFg = i => { if (got[i] && maskOk) world.querySelector(`.layer[data-i="${i}"] .fg`).style.backgroundImage = `url('${src[i]}')`; };
  const paint = i => { got[i] = true; world.querySelector(`.layer[data-i="${i}"] .sky`).style.backgroundImage = `url('${src[i]}')`; paintFg(i); };
  const t0 = performance.now();
  const first = load(src[0], 'high').then(ok => {
    if (ok) paint(0);
    if (performance.now() - t0 > 1500 && tier !== 's') { tier = 's'; for (let i = 1; i < 4; i++) src[i] = pick('s', skies[i][0], skies[i][1]); }
    load(MASK, 'low').then(ok2 => { maskOk = ok2; if (ok2) { world.style.setProperty('--mask', `url('${MASK}')`); got.forEach((_, i) => paintFg(i)); } });
    (async () => { for (let i = 1; i < 4; i++) if (await load(src[i], 'low')) paint(i); })();
    return ok;
  });
  const heroReady = Promise.race([first, wait(4000)]);
  // 延后加载展示字体，避免和首屏图抢带宽
  first.then(() => document.body.classList.add('fonts'));
  setTimeout(() => document.body.classList.add('fonts'), 6000);

  // ── 开场：肥肥集合（计数＝真正跑到位的肥；进入按钮只看首屏图是否就绪）──
  const intro = $('intro'), crowd = $('crowd'), count = $('count'), enterBtn = $('enter'), skip = $('skip');
  let entered = false;
  const enter = () => {
    if (entered) return; entered = true;
    sessionStorage.setItem('ff-home-intro', '1');
    intro.classList.add('leaving');
    setTimeout(() => { intro.classList.add('out'); document.body.classList.remove('locked'); }, reduce ? 0 : 260);
    setTimeout(() => { document.body.classList.add('ready'); }, reduce ? 0 : 600);
    setTimeout(() => intro.classList.add('gone'), 1400);
  };
  const skipIntro = q.has('shot') || (sessionStorage.getItem('ff-home-intro') && !q.has('intro'));
  if (skipIntro) {
    intro.classList.add('gone'); entered = true; document.body.classList.remove('locked');
    heroReady.then(() => document.body.classList.add('ready'));
  } else {
    crowd.innerHTML = S.map((_, i) => `<i><b style="--k:${i};--rr:${(Math.random() * 80 - 40) | 0}deg"></b></i>`).join('');
    const slots = [...crowd.querySelectorAll('b')];
    let here = 0;
    const show = () => { count.textContent = here === N ? '全员到齐！' : `${here} / ${N}`; };
    show();
    const cols = balanceGrid(crowd, .18);
    S.forEach((s, i) => load(s.face, 'low').then(ok => {
      const b = slots[i];
      if (ok) b.style.backgroundImage = `url('${s.face}')`;
      const arrive = () => { b.classList.remove('run'); b.classList.add('here'); here++; show(); if (here === N) done(); };
      if (reduce) return arrive();
      const fromLeft = (i % cols) < cols / 2, dx = (fromLeft ? -1 : 1) * (innerWidth * .6 + Math.random() * 200);
      b.classList.add('run');
      b.animate([{ transform: `translateX(${dx}px)` }, { transform: 'none' }], { duration: 650 + Math.random() * 500, delay: Math.random() * 250, easing: 'cubic-bezier(.25,.7,.35,1)', fill: 'backwards' }).onfinish = arrive;
    }));
    let facesDone = false;
    const done = () => { facesDone = true; crowd.classList.add('idle'); offer(); };
    const offer = () => heroReady.then(() => { if (facesDone || slow) { enterBtn.classList.add('show'); enterBtn.focus({ preventScroll: true }); } });
    let slow = false;
    setTimeout(() => { slow = true; offer(); }, 5000);
    setTimeout(() => { slow = true; enterBtn.classList.add('show'); }, 9000);
    setTimeout(() => skip.classList.add('show'), 1200);
    // BPlayers, "door open close with bell.wav" (CC0): https://freesound.org/people/BPlayers/sounds/506817/
    const entryBell = new Audio('assets/home/entry-door-bell.mp3');
    entryBell.preload = 'auto';
    enterBtn.onclick = () => {
      if (entered) return;
      entryBell.play().catch(() => {});
      enter();
    };
    skip.onclick = enter;
    intro.addEventListener('click', e => { if (enterBtn.classList.contains('show') && e.target === intro) enter(); });
    addEventListener('keydown', e => { if (!entered && e.key === 'Escape') enter(); });
  }
  if ($('replay')) $('replay').onclick = () => { sessionStorage.removeItem('ff-home-intro'); location.href = location.pathname + '?intro&v=' + Date.now(); };

  // ── 标题位置：按合照实际渲染尺寸放在人群头顶之上，只让最高的耳朵/帽子压住字脚 ──
  const stage = $('stage'), title = $('title');
  const mobile = matchMedia('(max-width: 720px)');
  const place = () => {
    const vw = stage.clientWidth, vh = stage.clientHeight, H = Math.max(vh, vw / 1.8025), top = vh - H;
    const base = top + H * .675;
    const lines = mobile.matches ? 2 : 1;
    const room = base - (mobile.matches ? 150 : 120);
    const size = Math.min(mobile.matches ? vw * .31 : vw * .18, room / (lines * .92), 320);
    title.style.setProperty('--tb', (vh - base) + 'px');
    title.style.setProperty('--ts', size + 'px');
  };
  addEventListener('resize', place); place();

  // ── 滚动：朝 → 晴 → 云 → 夜 ──
  const time = $('time'), layers = [...world.querySelectorAll('.layer')], beats = [...document.querySelectorAll('.beat')];
  const rail = [...document.querySelectorAll('#rail div')], clockT = $('clockT'), clockL = $('clockL');
  const chips = $('chips'), info = $('info'), glow = $('glow'), hint = $('hint'), top = $('top');
  const ss = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };

  // ── 斜带：业务优先（大、蓝底），员工姓名其次（小、黄底、慢） ──
  const biz = ['贴贴', '搓澡', '小游戏', '占卜', '火锅', '演出', '绝育', '火葬'].map(t => `<span>${t}</span>`).join('');
  $('mqBiz').innerHTML = biz.repeat(4);
  const who = S.map(s => `<span>${s.name}</span>`).join('');
  $('mqWho').innerHTML = who + who;

  // ── 头像汇聚（B，原动效保留）──
  $('wallSub').innerHTML = `店长 <s>拐骗</s> 收留了 ${N} 只肥肥`;
  $('wallTitle').innerHTML = `${N} 种<em>口味</em>`;
  const faces = $('faces'), wall = $('wall');
  balanceGrid(faces, .16);
  gridMedia.addEventListener('change', () => {
    balanceGrid(faces, .16);
    if (crowd.childElementCount) balanceGrid(crowd, .18);
  });
  const rnd = (a, b) => a + Math.random() * (b - a);
  faces.innerHTML = S.map((s, i) => {
    const href = s.index ? `${ROOT}staff.html#staff-${s.index}` : '#';
    return `<a href="${href}" aria-label="${s.name}" style="background-image:url('${s.face}');--dx:${rnd(-520, 520) | 0};--dy:${rnd(-360, 360) | 0};--dr:${rnd(-70, 70) | 0}"><span>${s.name}</span></a>`;
  }).join('');
  faces.addEventListener('click', e => {
    const a = e.target.closest('a'); if (!a || !matchMedia('(hover: none)').matches) return;
    if (!a.classList.contains('tap')) { e.preventDefault(); faces.querySelectorAll('.tap').forEach(x => x.classList.remove('tap')); a.classList.add('tap'); }
  });

  const tick = () => {
    const r = time.getBoundingClientRect(), span = r.height - innerHeight;
    const p = Math.min(1, Math.max(0, -r.top / span)), f = Math.min(3, p * 3.5);
    stage.style.setProperty('--p', p);
    if (mobile.matches) stage.style.setProperty('--bx', (p * 100) + '%'); else stage.style.removeProperty('--bx');
    const w = [1, 2, 3].map(i => ss(i - .8, i - .15, f));
    layers.forEach(l => { const i = +l.dataset.i, fg = l.querySelector('.fg'); l.style.opacity = (i ? w[i - 1] : 1) * (fg && i < 3 && w[i] > .995 ? 0 : 1); });
    const h = 6 + f / 3 * 15, hh = Math.floor(h), mm = Math.floor((h - hh) * 12) * 5;
    clockT.textContent = String(hh).padStart(2, '0') + ':' + String(mm).padStart(2, '0');
    const k = Math.max(0, Math.min(3, Math.round(f - .1)));
    clockL.textContent = skies[k][2];
    rail.forEach((d, i) => d.classList.toggle('on', i === k));
    beats.forEach(b => b.classList.toggle('on', Math.abs(f - +b.dataset.at) < .42));
    chips.classList.toggle('on', f > 2.85);
    info.style.opacity = f < .6 || (f > 2.85 && !mobile.matches) ? 1 : 0;
    glow.style.opacity = ss(2.5, 3, f);
    stage.style.setProperty('--n', ss(2.55, 3, f));
    hint.style.opacity = p < .03 ? .7 : 0;
    top.classList.toggle('solid', r.bottom < innerHeight * .2);
    const wr = wall.getBoundingClientRect(), kk = Math.min(1, Math.max(0, (-wr.top + innerHeight * .4) / (wr.height - innerHeight)));
    faces.style.setProperty('--k', reduce ? 1 : (1 - Math.pow(1 - kk, 3)).toFixed(3));
  };
  addEventListener('scroll', tick, { passive: true });
  addEventListener('resize', tick); tick();

  // ── 可选内容：只有配置了真实物料才渲染（data/content.js）。?demo=event 用现有站点的历史活动看版式 ──
  let C = window.P2_CONTENT || {};
  if (q.get('demo') === 'event') C = { featured: { kicker: '2026-10-31 20:00', title: '惊笑拍卖夜', lines: ['肥肥之家第四届食材鉴赏', '美味肥肥的节日限定 T 台秀 + 肥肥拍卖', '红茶川 23-19 · 肥肥之家地下室'], poster: `${R}events/media/img-9825-thumb.webp` } };
  const ft = C.featured;
  if (ft && ft.title) {
    const el = $('feature');
    el.innerHTML = `${ft.poster ? `<div class="poster"><img src="${ft.poster}" alt="${ft.title}" loading="lazy"></div>` : ''}<div>${ft.kicker ? `<small>${ft.kicker}</small>` : ''}<h3>${ft.title}</h3>${(ft.lines || []).map(t => `<p>${t}</p>`).join('')}</div>`;
    el.hidden = false;
  }

  if (q.has('shot')) setTimeout(() => { scrollTo(0, +q.get('shot') * innerHeight); tick(); }, 80);
})();
