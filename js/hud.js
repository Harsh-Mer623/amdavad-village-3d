/* Amdavad Village 3D — HUD in the style of the reference study: place card, hotkey rail, full-screen sheets
   (Find people, Leaderboard, Connections, Travel, Plans, Missions, My card, More), radar, clock/weather/AQI, Kem cho counter. */
(function () {
  'use strict';
  const AV = window.AV, G = AV.game, world = AV.world, net = AV.net, render = AV.render, h = AV.h, P = AV.places, { clamp } = AV;
  const ui = document.getElementById('ui'), $ = (id) => document.getElementById(id);
  const hud = (AV.hud = {});
  const stats = AV.stats;
  const save = () => { try { localStorage.setItem('amdavad3d_stats_v1', JSON.stringify(stats)); } catch (e) { /* ignore */ } };
  const typingNow = () => { const a = document.activeElement; return a && (a.tagName === 'INPUT' || a.tagName === 'TEXTAREA' || a.isContentEditable); };
  const myPoints = () => stats.waves + stats.nearby + stats.dms * 2 + stats.invites * 5 + AV.chat.connections * 15 + Object.keys(stats.visited).length * 5 + stats.plans * 4;

  /* ================= sheets ================= */
  const wrap = h('div', { class: 'sheet-wrap', hidden: true, onclick: (e) => { if (e.target === wrap) closeSheet(); } });
  let cur = null;
  function closeSheet() { wrap.hidden = true; cur = null; wrap.textContent = ''; }
  hud.hideSides = closeSheet; hud.closeSheet = closeSheet;
  function openSheet(name, o) {
    if (cur && cur.name === name) { closeSheet(); return; }
    if (AV.chat.closeDM) AV.chat.closeDM();
    wrap.textContent = '';
    const body = h('div', { class: 'sh-body' });
    const head = h('div', { class: 'sh-head' }, h('span', { class: 'sh-ico' }, o.icon), h('b', { class: 'sh-t' }, o.title), h('button', { class: 'esc', onclick: closeSheet }, 'ESC'));
    const foot = h('button', { class: 'sh-foot', onclick: closeSheet }, h('kbd', null, 'ESC'), ' BACK TO THE CITY');
    wrap.append(h('section', { class: 'sheet3' + (o.wide ? ' wide' : '') }, head, body, foot));
    wrap.hidden = false;
    cur = { name, o, body };
    o.build(body);
  }
  hud.openSheet = openSheet;
  const refreshSheet = () => { if (cur && cur.o.live && G.me) { const st = cur.body.scrollTop; cur.body.textContent = ''; cur.o.build(cur.body); cur.body.scrollTop = st; } };
  setInterval(refreshSheet, 3000);
  const H1 = (t) => h('h3', { class: 'sh-h' }, t);
  const nearestLm = (x, y) => world.lm.slice().sort((a, b) => Math.hypot(a.x - x, a.y - y) - Math.hypot(b.x - x, b.y - y))[0];

  /* ================= Travel (BRTS-style place list) ================= */
  const LM_COL = { ashram: '#8ecae6', riverfront: '#2a9d8f', atal: '#ef476f', lawgarden: '#8ac926', manek: '#ffb703', sidi: '#e9c46a', kankaria: '#3a86ff', vastrapur: '#06d6a0', science: '#9d4edd', gate: '#8d99ae' };
  function teleport(lm) {
    const me = G.me; if (!me) return;
    const f = $('flash'); if (f) { f.classList.remove('go'); void f.offsetWidth; f.classList.add('go'); }
    setTimeout(() => { me.x = lm.sp.x; me.y = lm.sp.y; me.path = []; me.moving = false; G.marker = null; G.snapCam(); }, 160);
  }
  function buildTravel(body) {
    const me = G.me;
    body.append(H1('KYA JAVU CHE?'));
    const lms = world.lm.slice().sort((a, b) => Math.hypot(a.x - me.x, a.y - me.y) - Math.hypot(b.x - me.x, b.y - me.y));
    for (const lm of lms) {
      const d = Math.hypot(lm.sp.x - me.x, lm.sp.y - me.y), here = d < 160;
      const n = [...G.people.values()].filter((p) => Math.hypot(p.x - lm.x, p.y - lm.y) < 300).length;
      body.append(h('div', { class: 'row3' + (here ? ' here' : '') },
        h('i', { class: 'swatch', style: 'background:' + (LM_COL[lm.id] || '#ffb703') }),
        h('div', { class: 'r3-main' }, h('b', null, lm.emoji + ' ' + lm.name), h('small', null, lm.blurb), n ? h('em', null, n + ' people around') : null),
        here ? h('span', { class: 'r3-here' }, 'YOU ARE HERE')
          : lm.soon ? h('span', { class: 'r3-here' }, 'COMING SOON')
            : h('div', { class: 'r3-act' },
              h('button', { class: 'go3', onclick: () => { G.walkToMarker(lm.sp.x, lm.sp.y); closeSheet(); } }, 'WALK · ' + P.walkMin(me.x, me.y, lm.sp.x, lm.sp.y) + ' MIN ▸'),
              h('button', { class: 'go3 alt', onclick: () => { teleport(lm); closeSheet(); } }, '⚡ GO NOW'))));
    }
    body.append(H1('☕ CHAI SPOTS'), h('p', { class: 'fine3' }, 'Sample cafés for the demo. The Google Maps version will search real places near the midpoint of two people.'));
    for (const sp of P.spots.slice().sort((a, b) => Math.hypot(a.x - me.x, a.y - me.y) - Math.hypot(b.x - me.x, b.y - me.y))) {
      body.append(h('div', { class: 'row3' }, h('i', { class: 'swatch', style: 'background:' + sp.color }),
        h('div', { class: 'r3-main' }, h('b', null, sp.name), h('small', null, sp.lmName + ' · ' + sp.vibe)),
        h('button', { class: 'go3', onclick: () => { G.walkToMarker(sp.x, sp.y + 14); closeSheet(); } }, 'WALK ▸')));
    }
  }

  /* ================= Find people ================= */
  let filterShared = false, query = '', ping = null;
  function buildFind(body) {
    const me = G.me;
    const search = h('input', { type: 'text', class: 'find-in', placeholder: 'Search by name or interest…', value: query, oninput: (e) => { query = e.target.value; fill(); } });
    const chips = h('div', { class: 'seg' },
      h('button', { class: 'seg-b' + (!filterShared ? ' on' : ''), onclick: () => { filterShared = false; rebuild(); } }, 'EVERYONE'),
      h('button', { class: 'seg-b' + (filterShared ? ' on' : ''), onclick: () => { filterShared = true; rebuild(); } }, '✨ LIKE ME'));
    const list = h('div', { class: 'plist' });
    const ghost = h('label', { class: 'switch' }, h('input', { type: 'checkbox', checked: !!me.ghost, onchange: (e) => { me.ghost = e.target.checked; AV.ui.toast(me.ghost ? '👻 You are invisible now.' : '👋 You are visible again.'); } }), h('span', null, '👻 Invisible: hide me from others'));
    body.append(H1('KOI NE SHODHO · ' + (G.people.size + 1) + ' ONLINE'), search, chips, list, ghost);
    function rebuild() { body.textContent = ''; buildFind(body); }
    function fill() {
      list.textContent = '';
      let arr = [...G.people.values()].map((p) => ({ p, sh: AV.sharedInterests(p), d: Math.hypot(p.x - me.x, p.y - me.y) }));
      const q = query.trim().toLowerCase();
      if (filterShared) arr = arr.filter((o) => o.sh.length);
      if (q) arr = arr.filter((o) => o.p.name.toLowerCase().includes(q) || (o.p.interests || []).some((i) => AV.interestLabel(i).toLowerCase().includes(q)));
      arr.sort((a, b) => b.sh.length - a.sh.length || a.d - b.d);
      if (!arr.length) list.append(h('div', { class: 'empty3' }, 'Nobody matches right now. Try another search.'));
      for (const { p, sh, d } of arr) {
        list.append(h('div', { class: 'person' },
          AV.avatarCanvas(p.look, 44, 52, 1.25),
          h('div', { class: 'r3-main' }, h('b', null, p.name, h('i', { class: 'dot on' })), h('small', null, net.statusOf(p) + ' · ' + P.metres(d) + ' m'), sh.length ? h('em', null, '✨ ' + sh.map(AV.interestLabel).join(' · ')) : null),
          h('div', { class: 'r3-act' },
            h('button', { class: 'go3', onclick: () => { ping = { peer: p, t0: G.t }; closeSheet(); AV.chat.openCard(p); } }, 'FIND ▸'),
            h('button', { class: 'go3 alt', onclick: () => { closeSheet(); AV.chat.openDM(p.id); } }, '💬'))));
      }
    }
    fill();
    setTimeout(() => { if (!typingNow()) search.focus(); }, 40);
  }
  buildFind.live = false;
  G.overlays.push((ctx) => {
    if (!ping) return;
    const age = G.t - ping.t0;
    if (age > 6) { ping = null; return; }
    const p = ping.peer, s = render.toScreen(p.x, p.y, 70), W = render.view.cw, Hh = render.view.ch;
    const on = s.vis && s.w > 0 && s.x > 24 && s.x < W - 24 && s.y > 24 && s.y < Hh - 24;
    ctx.strokeStyle = '#ffb703'; ctx.fillStyle = '#ffb703'; ctx.lineWidth = 3;
    if (on) {
      const k = (age * 1.2) % 1;
      ctx.globalAlpha = 1 - k; ctx.beginPath(); ctx.arc(s.x, s.y + 24, 14 + k * 40, 0, 6.3); ctx.stroke(); ctx.globalAlpha = 1;
      ctx.beginPath(); ctx.moveTo(s.x, s.y - 30 + Math.sin(age * 8) * 4); ctx.lineTo(s.x - 9, s.y - 46 + Math.sin(age * 8) * 4); ctx.lineTo(s.x + 9, s.y - 46 + Math.sin(age * 8) * 4); ctx.closePath(); ctx.fill();
    } else {
      // arrow on the screen edge pointing at them (flip when behind the camera)
      let dx = s.x - W / 2, dy = s.y - Hh / 2; if (s.w <= 0) { dx = -dx; dy = -dy || 1; }
      const k = Math.min((W / 2 - 34) / Math.abs(dx || 1), (Hh / 2 - 34) / Math.abs(dy || 1)), ax = W / 2 + dx * k, ay = Hh / 2 + dy * k, a = Math.atan2(dy, dx);
      ctx.save(); ctx.translate(ax, ay); ctx.rotate(a); ctx.globalAlpha = 0.6 + 0.4 * Math.sin(age * 8);
      ctx.beginPath(); ctx.moveTo(15, 0); ctx.lineTo(-9, -12); ctx.lineTo(-9, 12); ctx.closePath(); ctx.fill(); ctx.restore(); ctx.globalAlpha = 1;
      ctx.font = '800 13px "Baloo Bhai 2",system-ui'; ctx.textAlign = 'center'; ctx.fillStyle = '#fff6e5';
      ctx.fillText(p.name.toUpperCase(), clamp(ax - Math.cos(a) * 38, 40, W - 40), clamp(ay - Math.sin(a) * 38, 22, Hh - 22));
    }
  });

  /* ================= Leaderboard ================= */
  const BOT_PTS = { Deep: 482, Meera: 431, Kabir: 377, Isha: 352, Rohan: 301, Anaya: 288, Vihaan: 244, Naina: 210, Jay: 199, Tara: 176, Dev: 160, Zoya: 134, Arjun: 118, Sana: 97 };
  let lbTab = 'week';
  function buildLeader(body) {
    const tabs = h('div', { class: 'seg' }, ...[['week', 'THIS WEEK'], ['all', 'ALL-TIME']].map(([k, t]) => h('button', { class: 'seg-b' + (lbTab === k ? ' on' : ''), onclick: () => { lbTab = k; body.textContent = ''; buildLeader(body); } }, t)));
    body.append(H1('🏆 AMDAVAD NO STAR'), tabs);
    const mult = lbTab === 'all' ? 2.7 : 1;
    const rows = (G.me ? [{ name: G.me.name + ' (you)', pts: Math.round(myPoints() * mult), me: true, sub: 'You · ' + nearestLm(G.me.x, G.me.y).name }] : [])
      .concat(net.bots.map((b) => ({ name: b.name, pts: Math.round((BOT_PTS[b.name] || 100) * mult), sub: (b.bio || '').slice(0, 44), look: b.look })));
    rows.sort((a, b) => b.pts - a.pts);
    rows.forEach((r, i) => body.append(h('div', { class: 'lb' + (r.me ? ' me' : '') },
      h('span', { class: 'lb-rank' }, i === 0 ? '🥇' : i === 1 ? '🥈' : i === 2 ? '🥉' : String(i + 1)),
      h('div', { class: 'r3-main' }, h('b', null, r.name), h('small', null, r.sub)),
      h('span', { class: 'lb-pts' }, h('b', null, String(r.pts)), ' PTS'))));
    body.append(h('details', { class: 'how' }, h('summary', null, 'How points work ▾'),
      h('p', null, '👋 Wave at a neighbour +1 · 💬 nearby chat +1 · ✉️ message +2 · ☕ chai invite +5 · 🤝 chai meetup +15 · 📍 first visit to a place +5 · 🎬 post a plan +4. Demo scores for the simulated people are fixed.')));
  }

  /* ================= Plans ================= */
  const KINDS = [['all', '🌆', 'All'], ['movie', '🎬', 'Movie or show'], ['food', '🍛', 'Food run'], ['garba', '💃', 'Garba'], ['startup', '💼', 'Startup talk'], ['other', '✨', 'Something else']];
  const kindIco = (k) => (KINDS.find((x) => x[0] === k) || KINDS[5])[1];
  const SEED_PLANS = [
    { id: 's1', kind: 'food', title: 'Khau Gali run', where: 'lawgarden', when: 'Tonight · 8 pm', host: 'Anaya' },
    { id: 's2', kind: 'startup', title: 'Pitch practice over chai', where: 'riverfront', when: 'Sat · 5 pm', host: 'Isha' },
    { id: 's3', kind: 'garba', title: 'Garba warm-up', where: 'kankaria', when: 'Fri · 9 pm', host: 'Zoya' },
    { id: 's4', kind: 'movie', title: 'Sci-fi night, then discuss', where: 'science', when: 'Sun · 7 pm', host: 'Rohan' },
    { id: 's5', kind: 'other', title: 'Golden-hour photo walk', where: 'atal', when: 'Today · 6 pm', host: 'Meera' },
    { id: 's6', kind: 'food', title: 'Jalebi crawl in the old city', where: 'manek', when: 'Sun · 8 am', host: 'Sana' },
    { id: 's7', kind: 'startup', title: 'Build an agent together', where: 'riverfront', when: 'Sat · 11 am', host: 'Dev' },
  ];
  let myPlans = [];
  try { myPlans = JSON.parse(localStorage.getItem('amdavad3d_plans_v1') || '[]'); } catch (e) { myPlans = []; }
  let planKind = 'all', composing = false;
  const lmName = (id) => (world.lm.find((l) => l.id === id) || {}).name || 'Ahmedabad';
  function joinPlan(pl) {
    const host = net.bots.find((b) => b.name === pl.host) || net.bots.find((b) => b.online);
    if (!host) return;
    closeSheet();
    AV.chat.openDM(host.id);
    AV.chat.sendDM(host, "I'd love to join: " + pl.title + ' (' + pl.when + ', ' + lmName(pl.where) + '). Count me in?');
  }
  function buildPlans(body) {
    body.append(H1('FIND SOMEONE TO DO IT WITH'));
    body.append(h('div', { class: 'seg wrapseg' }, ...KINDS.map(([k, i, t]) => h('button', { class: 'seg-b' + (planKind === k ? ' on' : ''), onclick: () => { planKind = k; body.textContent = ''; buildPlans(body); } }, i + ' ' + t))));
    if (composing) {
      const title = h('input', { type: 'text', maxlength: 48, placeholder: 'What is the plan? e.g. Evening chai walk' });
      const kind = h('select', { class: 'sel' }, ...KINDS.slice(1).map(([k, i, t]) => h('option', { value: k }, i + ' ' + t)));
      const where = h('select', { class: 'sel' }, ...world.lm.filter((l) => !l.soon).map((l) => h('option', { value: l.id }, l.name)));
      const when = h('input', { type: 'text', maxlength: 24, placeholder: 'When? e.g. Today 7 pm', value: 'Today · 7 pm' });
      body.append(h('form', { class: 'compose', onsubmit: (e) => {
        e.preventDefault();
        const t = title.value.replace(/[<>]/g, '').trim(); if (t.length < 3) { title.focus(); return; }
        const pl = { id: 'm' + Date.now(), kind: kind.value, title: t, where: where.value, when: when.value.trim() || 'Soon', host: G.me.name, mine: true };
        myPlans.unshift(pl); stats.plans++; save();
        try { localStorage.setItem('amdavad3d_plans_v1', JSON.stringify(myPlans.slice(0, 20))); } catch (e2) { /* ignore */ }
        composing = false; body.textContent = ''; buildPlans(body); AV.ui.toast('🎬 Plan posted. Let’s see who’s in…');
        replyToPlan(pl);
      } }, title, h('div', { class: 'row2' }, kind, where), when, h('div', { class: 'row2' }, h('button', { class: 'go3', type: 'submit' }, 'POST IT'), h('button', { class: 'go3 alt', type: 'button', onclick: () => { composing = false; body.textContent = ''; buildPlans(body); } }, 'CANCEL'))));
    } else body.append(h('button', { class: 'post3', onclick: () => { composing = true; body.textContent = ''; buildPlans(body); } }, '＋ POST A PLAN'));
    body.append(h('p', { class: 'fine3' }, '📍 Sample plans for the demo. People are simulated, so replies are too.'));
    const all = myPlans.concat(SEED_PLANS).filter((p) => planKind === 'all' || p.kind === planKind);
    if (!all.length) body.append(h('div', { class: 'empty3' }, 'No plans here yet. Be the first to post one.'));
    for (const pl of all) {
      body.append(h('div', { class: 'row3 plan' },
        h('span', { class: 'p-ico' }, kindIco(pl.kind)),
        h('div', { class: 'r3-main' }, h('b', null, pl.title.toUpperCase()), h('small', null, pl.when + ' · ' + lmName(pl.where) + ' · hosted by ' + (pl.mine ? 'you' : pl.host))),
        pl.mine ? h('span', { class: 'r3-here' }, 'YOUR PLAN') : h('button', { class: 'go3', onclick: () => joinPlan(pl) }, 'FIND COMPANY ▸')));
    }
  }
  const KIND_INT = { food: ['food'], startup: ['startups', 'ai', 'finance'], garba: ['music'], movie: ['gaming', 'books', 'ai'], other: ['photo', 'travel', 'fitness'] };
  function replyToPlan(pl) {
    const want = KIND_INT[pl.kind] || [];
    const cand = net.bots.filter((b) => b.online && b.interests.some((i) => want.includes(i)));
    (cand.length ? cand : net.bots.filter((b) => b.online)).slice(0, 2).forEach((b, i) => {
      setTimeout(() => { if (G.state === 'playing') { AV.chat.pushMsg(b.id, { from: b.id, text: "Saw your plan '" + pl.title + "'. I'm in! 🙌 Where do we meet?" }); G.say(b, '🙋 ' + pl.title, 4); } }, 7000 + i * 5000 + Math.random() * 3000);
    });
  }

  /* ================= Missions ================= */
  const MISSIONS = [
    ['👋', 'Pehlo Kem Cho', 'Wave at someone nearby (Q)', () => stats.waves >= 1],
    ['🗣️', 'Say hi, Amdavad', 'Send a nearby chat message (Enter)', () => stats.nearby >= 1],
    ['🪁', 'Atal ni sair', 'Walk onto the Atal Bridge', () => !!stats.visited.atal],
    ['🧭', 'Sheher fariye', 'Visit 4 different landmarks', () => Object.keys(stats.visited).length >= 4],
    ['✉️', 'Dil ni vaat', 'Send someone a private message', () => stats.dms >= 1],
    ['🎬', 'Koi che?', 'Post a plan in the Plans sheet (G)', () => stats.plans >= 1],
    ['☕', 'Cutting chai', 'Invite someone for chai', () => stats.invites >= 1],
    ['🤝', 'Chai pe charcha', 'Actually meet someone for chai', () => AV.chat.connections >= 1],
  ];
  function buildMissions(body) {
    const done = MISSIONS.filter((m) => m[3]()).length;
    body.append(H1('🎯 CHAPTER 1 · NAVO AMDAVADI'), h('p', { class: 'fine3' }, done + ' of ' + MISSIONS.length + ' done. Saved on this device.'));
    MISSIONS.forEach((m, i) => { const ok = m[3](); body.append(h('div', { class: 'row3 mission' + (ok ? ' done' : '') }, h('span', { class: 'p-ico' }, ok ? '✅' : m[0]), h('div', { class: 'r3-main' }, h('b', null, (i + 1) + '. ' + m[1].toUpperCase()), h('small', null, m[2])))); });
  }
  let lastDone = -1;
  function pollMissions() {
    const n = MISSIONS.filter((m) => m[3]()).length;
    const chip = $('msN'); if (chip) chip.textContent = 'Missions · ' + n + '/' + MISSIONS.length;
    if (lastDone >= 0 && n > lastDone) AV.ui.toast('🎯 Mission complete! ' + n + '/' + MISSIONS.length);
    lastDone = n;
  }

  /* ================= My card ================= */
  function buildCard(body) {
    const me = G.me;
    body.append(h('div', { class: 'mycard' }, AV.avatarCanvas(me.look, 96, 118, 2.6),
      h('div', { class: 'r3-main' }, h('b', { class: 'mc-n' }, me.name), h('small', null, 'Resident of Amdavad Village'),
        h('div', { class: 'chips' }, ...(me.interests || []).map((i) => h('span', { class: 'pill static' }, AV.interestLabel(i)))))));
    const cells = [['⭐', myPoints(), 'POINTS'], ['👋', stats.waves, 'KEM CHO'], ['💬', stats.nearby + stats.dms, 'MESSAGES'], ['☕', AV.chat.connections, 'CHAI MEETS'], ['📍', Object.keys(stats.visited).length, 'PLACES'], ['🎬', stats.plans, 'PLANS']];
    body.append(h('div', { class: 'stats3' }, ...cells.map(([i, v, l]) => h('div', { class: 'st' }, h('span', null, i), h('b', null, String(v)), h('small', null, l)))));
    body.append(h('button', { class: 'post3', onclick: (e) => { const url = location.href.split('?')[0]; (navigator.clipboard ? navigator.clipboard.writeText(url) : Promise.reject()).then(() => AV.ui.toast('🔗 Link copied. Invite a friend to walk with you.'), () => AV.ui.toast('🔗 ' + url)); } }, '🔗 COPY INVITE LINK'));
  }

  /* ================= More ================= */
  const MODES = [['live', '🕒', 'Live (IST)'], [9, '🌅', 'Morning'], [13, '☀️', 'Afternoon'], [18, '🌇', 'Golden hour'], [21, '🌙', 'Night']];
  let mode = 0;
  const urlHour = new URLSearchParams(location.search).get('hour');
  function applyMode() { const m = MODES[mode]; G.hourOverride = m[0] === 'live' ? (urlHour !== null ? +urlHour : null) : m[0]; updateClock(); }
  function buildMore(body) {
    const me = G.me;
    const item = (ico, t, sub, fn) => h('button', { class: 'row3 btnrow', onclick: fn }, h('span', { class: 'p-ico' }, ico), h('div', { class: 'r3-main' }, h('b', null, t), h('small', null, sub)));
    body.append(H1('MORE'),
      item('🎯', 'MISSIONS', 'Eight small things to try (J)', () => { closeSheet(); openSheet('missions', SHEETS.missions); }),
      item('🪪', 'MY CARD', 'Your resident card and stats (K)', () => { closeSheet(); openSheet('card', SHEETS.card); }),
      item(MODES[mode][1], 'TIME OF DAY', MODES[mode][2] + ' · tap to change', () => { mode = (mode + 1) % MODES.length; applyMode(); body.textContent = ''; buildMore(body); }),
      item('🎥', 'CAMERA VIEW', 'Close, far or bird’s eye (P)', () => { G.cycleView(); }),
      item(me.ghost ? '👻' : '👋', me.ghost ? 'YOU ARE INVISIBLE' : 'VISIBLE TO EVERYONE', 'Tap to ' + (me.ghost ? 'show yourself' : 'hide from others'), () => { me.ghost = !me.ghost; AV.ui.toast(me.ghost ? '👻 You are invisible now.' : '👋 You are visible again.'); body.textContent = ''; buildMore(body); }),
      h('p', { class: 'fine3' }, 'Meet in public places. Block or report anyone from their card. Names and chat are filtered for bad words.'));
  }

  const SHEETS = {
    find: { icon: '🔍', title: 'KOI NE SHODHO', build: buildFind, live: false },
    leader: { icon: '🏆', title: 'LEADERBOARD', build: buildLeader },
    travel: { icon: '🚌', title: 'TRAVEL · ચાલો', build: buildTravel, live: true },
    plans: { icon: '🎬', title: 'PLANS · KOI CHE?', build: buildPlans, wide: true },
    missions: { icon: '🎯', title: 'MISSIONS', build: buildMissions, live: true },
    card: { icon: '🪪', title: 'MY CARD', build: buildCard },
    more: { icon: '☰', title: 'MORE', build: buildMore },
  };
  const toggle = (k) => openSheet(k, SHEETS[k]);

  /* ================= rail ================= */
  const RAIL = [['find', '🔍', 'KOI NE SHODHO', 'F'], ['leader', '🏆', 'LEADERBOARD', 'Y'], ['conn', '💬', 'CONNECTIONS', 'I'], ['travel', '🚌', 'TRAVEL', 'T'], ['plans', '🎬', 'PLANS', 'G'], ['more', '☰', 'MORE', 'M']];
  const rail = h('nav', { class: 'rail', 'aria-label': 'Menu' });
  const connBadge = h('b', { class: 'badge', hidden: true }, '0');
  for (const [k, ico, label, key] of RAIL) {
    rail.append(h('button', { class: 'rb', onclick: () => railAct(k), 'aria-label': label }, h('span', { class: 'rb-i' }, ico), h('span', { class: 'rb-l' }, label), h('kbd', null, key), k === 'conn' ? connBadge : null));
  }
  function railAct(k) {
    if (k === 'conn') { closeSheet(); const dm = AV.chat; const unread = [...dm.threads.values()].filter((t) => t.unread).sort((a, b) => b.last - a.last)[0]; if (document.querySelector('.dm') && !document.querySelector('.dm').hidden) dm.closeDM(); else dm.openDM(unread ? unread.id : dm.openThread); }
    else toggle(k);
  }
  hud.rail = rail;

  /* ================= place card / clock / weather ================= */
  function whereAmI() {
    const me = G.me, x = me ? me.x : world.lm[0].x, y = me ? me.y : world.lm[0].y;
    for (const lm of world.lm) if (Math.hypot(lm.x - x, lm.y - y) < Math.min(lm.excl || 200, 220) + 30 && lm.id !== 'atal') return [lm.name, lm.blurb.split('.')[0].toUpperCase()];
    const atal = world.bridges.find((b) => b.id === 'atal');
    if (atal && Math.hypot(atal.x - x, atal.y - y) < 130) return ['Atal Bridge', 'KITE FOOTBRIDGE · OVER THE SABARMATI'];
    const r = world.nearestRiver(x, y);
    if (r.d < 125) { const west = (x - r.px) * r.ty - (y - r.py) * r.tx < 0; return ['Sabarmati Riverfront', (r.d < 70 ? 'RIVERFRONT STEPS' : 'UPPER PROMENADE') + ' · ' + (west ? 'WEST BANK' : 'EAST BANK')]; }
    const d = world.districtAt(x, y);
    return d === 'old' ? ['Old City', 'WALLED AMDAVAD · POLS AND CHOWKS'] : d === 'west' ? ['West Amdavad', 'TOWERS, CAFÉS AND LATE NIGHTS'] : ['East Amdavad', 'MARKETS AND MILL LANES'];
  }
  let lastPlace = '';
  function updatePlace() {
    const [n, s] = whereAmI();
    if (n !== lastPlace) { lastPlace = n; $('placeName').textContent = n.toUpperCase(); $('placeTag').textContent = s; const pc = $('placeCard'); pc.classList.remove('pop'); void pc.offsetWidth; pc.classList.add('pop'); }
    if (G.me) { for (const lm of world.lm) if (!lm.soon && Math.hypot(lm.x - G.me.x, lm.y - G.me.y) < 110 + (lm.id === 'atal' ? 90 : 0) && !stats.visited[lm.id]) { stats.visited[lm.id] = 1; save(); AV.ui.toast('📍 First visit: ' + lm.name + ' +5'); } }
  }
  const wx = { temp: null, wind: null, code: null, aqi: null };
  const wxLine = () => {
    if (wx.temp === null) return 'Mausam mast che';
    const c = wx.code, w = c === 0 ? 'Mausam mast che' : c <= 3 ? 'Thodu vaadal, mast che' : c <= 48 ? 'Dhummas jevu che' : c <= 67 || (c >= 80 && c <= 82) ? 'Varsad padi rahyo che ☔' : c >= 95 ? 'Vijli kadke che ⚡' : 'Mausam badlay che';
    return Math.round(wx.temp) + '°C · ' + w + ' · pavan ' + Math.round(wx.wind) + ' km/h';
  };
  const aqiLine = () => {
    const a = wx.aqi; if (a === null) return 'AQI · checking the air…';
    return 'AQI ' + Math.round(a) + ' · ' + (a <= 50 ? 'Hawa saaf che' : a <= 100 ? 'Hawa theek che' : a <= 150 ? 'Hawa kharab, mask lai lo' : a <= 200 ? 'Hawa bahu kharab' : 'Hawa jhehri, ghare raho');
  };
  async function loadWeather() {
    try {
      const [a, b] = await Promise.all([
        fetch('https://api.open-meteo.com/v1/forecast?latitude=23.03&longitude=72.58&current=temperature_2m,wind_speed_10m,weather_code').then((r) => r.json()),
        fetch('https://air-quality-api.open-meteo.com/v1/air-quality?latitude=23.03&longitude=72.58&current=us_aqi').then((r) => r.json()),
      ]);
      wx.temp = a.current.temperature_2m; wx.wind = a.current.wind_speed_10m; wx.code = a.current.weather_code; wx.aqi = b.current.us_aqi;
    } catch (e) { /* offline: keep the friendly defaults */ }
    updateClock();
  }
  hud.loadWeather = loadWeather;
  function updateClock() {
    const hr = G.hourOverride !== null ? G.hourOverride : AV.istHour(), hh = Math.floor(hr) % 24, mm = Math.floor((hr % 1) * 60);
    const ap = hh >= 12 ? 'PM' : 'AM', h12 = hh % 12 || 12;
    const lab = hr < 5 || hr >= 20.5 ? 'NIGHT' : hr < 7.5 ? 'EARLY MORNING' : hr < 12 ? 'MORNING' : hr < 16.5 ? 'AFTERNOON' : hr < 19.5 ? 'EVENING' : 'DUSK';
    const ico = hr < 5.5 || hr >= 19.8 ? '🌙' : hr < 7.5 ? '🌅' : hr < 16.5 ? '☀' : '🌇';
    $('ccIco').textContent = ico; $('ccTime').textContent = h12 + ':' + String(mm).padStart(2, '0') + ' ' + ap; $('ccLabel').textContent = lab + (G.hourOverride === null ? '' : ' ·');
    $('ccWx').textContent = wxLine(); const aq = $('ccAqi'); aq.textContent = aqiLine();
    aq.className = 'cc-aqi ' + (wx.aqi === null ? '' : wx.aqi <= 50 ? 'ok' : wx.aqi <= 100 ? 'mid' : 'bad');
    const ha = $('heroAqi'); if (ha) ha.textContent = aqiLine();
  }
  setInterval(updateClock, 1000);
  $('clockCard').onclick = () => { mode = (mode + 1) % MODES.length; applyMode(); AV.ui.toast('🕒 ' + MODES[mode][2]); };
  $('clockCard').style.cursor = 'pointer';
  $('clockCard').title = 'Click to change the time of day';

  /* ================= radar ================= */
  const RS = 132, rad = h('canvas', { class: 'radar', width: RS * 2, height: RS * 2, 'aria-label': 'Radar. Click to walk.' });
  const radarWrap = h('div', { class: 'radar-wrap' }, rad);
  const RR = 620;
  let radT = 0;
  function drawRadar(dt) {
    radT += dt; if (radT < 0.08 || !G.me) return; radT = 0;
    const c = rad.getContext('2d'), me = G.me, f = render.forward(), rg = [Math.cos(render.cam.yaw), Math.sin(render.cam.yaw)], K = RS / RR;
    c.setTransform(2, 0, 0, 2, 0, 0); c.clearRect(0, 0, RS, RS);
    c.save(); c.beginPath(); c.arc(RS / 2, RS / 2, RS / 2 - 1, 0, 6.3); c.clip();
    c.fillStyle = 'rgba(20,24,43,0.9)'; c.fillRect(0, 0, RS, RS);
    const P2 = (x, y) => { const dx = x - me.x, dz = y - me.y; return [RS / 2 + (dx * rg[0] + dz * rg[1]) * K, RS / 2 - (dx * f[0] + dz * f[1]) * K]; };
    c.strokeStyle = 'rgba(90,170,210,0.85)'; c.lineWidth = 92 * K; c.lineJoin = 'round'; c.beginPath();
    let started = false; for (const p of world.riverPts) { if (Math.abs(p.x - me.x) > RR * 1.6 || Math.abs(p.y - me.y) > RR * 1.6) { started = false; continue; } const q = P2(p.x, p.y); if (!started) { c.moveTo(q[0], q[1]); started = true; } else c.lineTo(q[0], q[1]); } c.stroke();
    c.lineWidth = 1; c.strokeStyle = 'rgba(255,246,229,0.15)'; c.beginPath(); c.arc(RS / 2, RS / 2, RS / 4, 0, 6.3); c.stroke();
    for (const lm of world.lm) { const q = P2(lm.x, lm.y); c.fillStyle = '#ffb703'; c.fillRect(q[0] - 2.5, q[1] - 2.5, 5, 5); }
    for (const p of G.people.values()) { if (p.hidden) continue; const q = P2(p.x, p.y); c.fillStyle = '#4ade80'; c.beginPath(); c.arc(q[0], q[1], 2.1, 0, 6.3); c.fill(); }
    c.fillStyle = '#fff'; c.beginPath(); c.moveTo(RS / 2, RS / 2 - 6); c.lineTo(RS / 2 - 4.5, RS / 2 + 4); c.lineTo(RS / 2 + 4.5, RS / 2 + 4); c.closePath(); c.fill();
    c.restore();
    c.strokeStyle = 'rgba(255,246,229,0.35)'; c.lineWidth = 2; c.beginPath(); c.arc(RS / 2, RS / 2, RS / 2 - 1, 0, 6.3); c.stroke();
    c.fillStyle = '#ffb703'; c.font = '700 10px system-ui'; c.textAlign = 'center'; c.fillText('N', RS / 2 + (-Math.sin(render.cam.yaw) * (RS / 2 - 9)) * 1, RS / 2 - Math.cos(render.cam.yaw) * (RS / 2 - 9) * 1 + 3);
  }
  rad.addEventListener('click', (e) => {
    const r = rad.getBoundingClientRect(), sx = ((e.clientX - r.left) / r.width) * RS - RS / 2, sy = ((e.clientY - r.top) / r.height) * RS - RS / 2;
    const f = render.forward(), rg = [Math.cos(render.cam.yaw), Math.sin(render.cam.yaw)], u = sx / (RS / RR), v = -sy / (RS / RR);
    G.walkToMarker(G.me.x + rg[0] * u + f[0] * v, G.me.y + rg[1] * u + f[1] * v);
  });

  /* ================= Kem cho (wave) counter ================= */
  const lastGreet = new Map();
  G.onWave = function () {
    if (!G.me) return;
    stats.waves++; // each wave counts a little; unique neighbours get a reply
    const near = [...G.people.values()].filter((p) => p.online && !p.hidden && Math.hypot(p.x - G.me.x, p.y - G.me.y) < 260).sort((a, b) => Math.hypot(a.x - G.me.x, a.y - G.me.y) - Math.hypot(b.x - G.me.x, b.y - G.me.y)).slice(0, 3);
    G.say(G.me, '👋', 2.2);
    let got = 0;
    near.forEach((p, i) => {
      if (G.t - (lastGreet.get(p.id) || -99) < 40) return;
      lastGreet.set(p.id, G.t); got++;
      setTimeout(() => { if (p.online) { p.tface = Math.atan2(G.me.x - p.x, G.me.y - p.y); p.waveT = G.t; G.say(p, ['Kem cho! 👋', 'Majama? 😄', 'Arre wah, hi! 👋'][i % 3], 3); } }, 500 + i * 450);
    });
    if (near.length && got) AV.ui.toast('👋 Kem cho! ' + near[0].name + (near.length > 1 ? ' and ' + (near.length - 1) + ' more waved back' : ' waved back') + ' +' + got);
    else if (!near.length) AV.ui.toast('👋 Nobody close enough. Walk towards someone.');
    save(); updateKc();
  };
  function updateKc() { $('kcN').textContent = String(stats.waves); $('kcT').textContent = stats.waves ? 'Kem cho counter · wave at neighbours to climb the leaderboard' : 'Wave at someone to start your Kem cho counter'; }
  $('waveBtn').onclick = () => G.wave();
  const origNearby = net.sendNearby;
  net.sendNearby = function (text) { stats.nearby++; save(); return origNearby.apply(net, arguments); };

  /* ================= keys + mount ================= */
  window.addEventListener('keydown', (e) => {
    if (G.state !== 'playing' || typingNow() || e.ctrlKey || e.metaKey || e.altKey) return;
    const k = e.key.toLowerCase();
    const map = { f: 'find', y: 'leader', t: 'travel', g: 'plans', j: 'missions', k: 'card', m: 'more' };
    if (map[k]) { e.preventDefault(); toggle(map[k]); }
    else if (k === 'i') { e.preventDefault(); railAct('conn'); }
    else if (k === 'e') { const inp = document.querySelector('.chatbar input'); if (inp) { e.preventDefault(); inp.focus(); } }
    else if (k === 'escape') closeSheet();
  });
  const keysEl = $('keys');
  [['W A S D', 'MOVE'], ['DRAG', 'LOOK'], ['SCROLL', 'ZOOM'], ['E', 'SAY HI'], ['Q', 'WAVE'], ['SPACE', 'JUMP'], ['P', 'VIEW'], ['J', 'MISSIONS'], ['K', 'CARD']].forEach(([k, l]) => keysEl.append(h('span', { class: 'kh' }, h('kbd', null, k), h('i', null, l))));
  const tb = AV.chat.toolbar; tb.classList.add('toolbar3');
  ui.append(wrap, radarWrap, rail);
  const sheetNote = $('missionChip'); if (sheetNote) sheetNote.onclick = () => toggle('missions');
  G.onToast = (t) => AV.ui.toast(t);
  applyMode(); updateKc(); loadWeather(); setInterval(loadWeather, 15 * 60 * 1000);

  G.updaters.push({
    onStart() {
      const b = $('banner'); b.textContent = 'Amdavad ma tamaru swagat chhe! Chalo, sheher fariye.'; b.hidden = false; setTimeout(() => { b.hidden = true; }, 6500);
      setTimeout(() => AV.ui.toast('🧭 Drag to look around · WASD to walk · tap a person to say hi'), 2400);
      setTimeout(() => { const d = G.people.get('bot_deep'); if (d && d.online) AV.ui.toast('☕ Deep is online. Say hi?'); }, 9000);
    },
    update(dt) { drawRadar(dt); radPlace += dt; if (radPlace > 0.5) { radPlace = 0; updatePlace(); pollMissions(); const u = [...AV.chat.threads.values()].reduce((s, t) => s + (t.unread || 0), 0); connBadge.hidden = !u; connBadge.textContent = u; } },
  });
  let radPlace = 0;
  hud.teleport = teleport; hud.toggle = toggle; hud.stats = stats;
})();
