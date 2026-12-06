/* Amdavad Village — DOM UI: landing/registration and base HUD. */
(function () {
  'use strict';
  const AV = window.AV, G = AV.game, A = AV.avatar;
  const $ = (id) => document.getElementById(id);

  const INTERESTS = [
    ['ai', '🤖', 'AI'], ['startups', '🚀', 'Startups'], ['design', '🎨', 'Design'], ['cricket', '🏏', 'Cricket'],
    ['food', '🍛', 'Food'], ['music', '🎵', 'Music'], ['photo', '📷', 'Photography'], ['fitness', '💪', 'Fitness'],
    ['books', '📚', 'Books'], ['travel', '✈️', 'Travel'], ['gaming', '🎮', 'Gaming'], ['finance', '📈', 'Finance'],
  ];
  AV.INTERESTS = INTERESTS;
  const SPAWNS = [['riverfront', '🌊', 'Riverfront'], ['atal', '🪁', 'Atal Bridge'], ['lawgarden', '🌳', 'Law Garden'], ['manek', '🍢', 'Manek Chowk'], ['kankaria', '🎡', 'Kankaria']];

  // progress counters shared with chat.js / hud.js (saved on this device)
  const STAT_KEY = 'amdavad3d_stats_v1';
  let st0 = null; try { st0 = JSON.parse(localStorage.getItem(STAT_KEY) || 'null'); } catch (e) { st0 = null; }
  AV.stats = Object.assign({ waves: 0, nearby: 0, dms: 0, invites: 0, plans: 0, visited: {} }, st0 || {});

  const SAVE_KEY = 'amdavad_village_profile_v1';
  let saved = null;
  try { saved = JSON.parse(localStorage.getItem(SAVE_KEY) || 'null'); } catch (e) { saved = null; }

  const look = saved && saved.look ? Object.assign({}, saved.look) : A.randomLook();
  let interests = saved && Array.isArray(saved.interests) ? saved.interests.slice(0, 3) : [];
  let spawn = (saved && saved.spawn) || 'riverfront';

  function swatchRow(el, colors, key) {
    el.innerHTML = '';
    colors.forEach((c, i) => {
      const b = document.createElement('button');
      b.type = 'button'; b.className = 'sw' + (look[key] === i ? ' on' : ''); b.style.background = c;
      b.setAttribute('aria-label', key + ' ' + (i + 1));
      b.onclick = () => { look[key] = i; refresh(); };
      el.appendChild(b);
    });
  }
  function pillRow(el, items, isOn, onClick) {
    el.innerHTML = '';
    items.forEach((it) => {
      const b = document.createElement('button');
      b.type = 'button'; b.className = 'pill' + (isOn(it) ? ' on' : '');
      b.textContent = it.text; b.onclick = () => onClick(it);
      el.appendChild(b);
    });
  }
  function refresh() {
    swatchRow($('skinRow'), A.SKINS, 'skin');
    swatchRow($('outfitRow'), A.OUTFITS, 'outfit');
    swatchRow($('hairRow'), A.HAIRS, 'hair');
    pillRow($('styleRow'), A.STYLES.map((s) => ({ id: s.id, text: s.label })), (s) => look.style === s.id, (s) => { look.style = s.id; refresh(); });
    pillRow($('interestRow'), INTERESTS.map((i) => ({ id: i[0], text: i[1] + ' ' + i[2] })), (i) => interests.includes(i.id), (i) => {
      if (interests.includes(i.id)) interests = interests.filter((x) => x !== i.id);
      else if (interests.length < 3) interests.push(i.id);
      refresh();
    });
    pillRow($('spawnRow'), SPAWNS.map((s) => ({ id: s[0], text: s[1] + ' ' + s[2] })), (s) => spawn === s.id, (s) => { spawn = s.id; refresh(); });
  }

  // animated preview
  const prev = $('prev'), pctx = prev.getContext('2d');
  const dirs = ['down', 'right', 'up', 'left'];
  function drawPreview(now) {
    if (G.state !== 'landing') return;
    pctx.clearRect(0, 0, prev.width, prev.height);
    const g = pctx.createRadialGradient(110, 205, 5, 110, 205, 100);
    g.addColorStop(0, 'rgba(255,183,3,0.35)'); g.addColorStop(1, 'rgba(255,183,3,0)');
    pctx.fillStyle = g; pctx.fillRect(0, 100, 220, 150);
    const t = now / 1000, dir = dirs[Math.floor(t / 1.7) % 4];
    A.draw(pctx, look, 110, 205, { dir, moving: true, phase: t * 7, t, scale: 5.2 });
    requestAnimationFrame(drawPreview);
  }

  $('shuffle').onclick = () => { Object.assign(look, A.randomLook()); refresh(); };

  $('nameIn').value = saved && saved.name ? saved.name : '';

  function cleanName(s) { return s.replace(/[\u0000-\u001f<>]/g, '').replace(/\s+/g, ' ').trim(); }

  $('regForm').addEventListener('submit', (e) => {
    e.preventDefault();
    const name = cleanName($('nameIn').value);
    const err = $('regErr');
    if (name.length < 2) { err.textContent = 'Please enter a name (at least 2 characters).'; $('nameIn').focus(); return; }
    err.textContent = '';
    const profile = { name, look: Object.assign({}, look), interests: interests.slice(), spawn };
    try { localStorage.setItem(SAVE_KEY, JSON.stringify(profile)); } catch (e2) { /* private mode: fine */ }
    $('landing').classList.add('hide');
    G.start(profile, spawn);
    setTimeout(() => { $('landing').style.display = 'none'; }, 500);
    const chip = $('meChip');
    chip.textContent = '';
    const cv = document.createElement('canvas'); cv.width = 34; cv.height = 40; cv.className = 'chip-av';
    A.draw(cv.getContext('2d'), look, 17, 36, { dir: 'down', scale: 1.05 });
    const nm = document.createElement('span'); nm.textContent = name;
    chip.append(cv, nm);
  });

  $('zoomIn').onclick = () => G.zoomBy(1.25);
  $('zoomOut').onclick = () => G.zoomBy(1 / 1.25);
  $('viewBtn').onclick = () => { const v = G.cycleView(); toast('🎥 View: ' + v); };

  // hero -> registration sheet
  const reg = $('regWrap'), heroMain = $('heroMain');
  const showReg = () => { reg.hidden = false; heroMain.classList.add('dim'); setTimeout(() => $('nameIn').focus(), 60); };
  $('heroGo').onclick = showReg;
  $('regBack').onclick = () => { reg.hidden = true; heroMain.classList.remove('dim'); };
  if (saved && saved.name) {
    $('resume').hidden = false; $('resumeName').textContent = saved.name;
    $('resumeGo').onclick = (e) => { e.preventDefault(); $('regForm').requestSubmit(); };
  }

  // toasts + online count
  function toast(text) {
    const box = $('toasts'); if (!box) return;
    const d = document.createElement('div'); d.className = 'toast'; d.textContent = text;
    box.appendChild(d);
    while (box.children.length > 3) box.removeChild(box.firstChild);
    setTimeout(() => d.classList.add('out'), 3800);
    setTimeout(() => d.remove(), 4400);
  }
  function updateOnline() { const n = $('onlineN'); if (n) n.textContent = G.people.size + (G.me ? 1 : 0); }
  setInterval(updateOnline, 700);
  if (AV.net) {
    AV.net.on('join', (e) => { if (G.state === 'playing') toast('🟢 ' + e.peer.name + ' just arrived at ' + (e.where ? e.where.name : 'the city')); });
    AV.net.on('leave', (e) => { if (G.state === 'playing') toast('⚪ ' + e.peer.name + ' went offline'); });
  }

  AV.ui = { look, refresh, drawPreview, toast, updateOnline };
  refresh();
  requestAnimationFrame(drawPreview);
})();
