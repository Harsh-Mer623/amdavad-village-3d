/* Amdavad Village — social layer: profile card, nearby chat, DMs, chai invites, meetups, block/report.
   Everything routes through AV.net (local bots now, Supabase later). */
(function () {
  'use strict';
  const AV = window.AV, G = AV.game, world = AV.world, net = AV.net, P = AV.places, { pick, rng, clamp } = AV;
  const R = rng(4242);
  const ui = document.getElementById('ui');
  const chat = (AV.chat = { threads: new Map(), blocked: new Set(), meetup: null, connections: 0, openThread: null, cardPeer: null });
  G.extraDyn = G.extraDyn || [];

  /* ---------- tiny DOM helper (text always via text nodes) ---------- */
  function h(tag, props, ...kids) {
    const el = document.createElement(tag);
    if (props) for (const k in props) {
      const v = props[k];
      if (k === 'class') el.className = v;
      else if (k === 'text') el.textContent = v;
      else if (k === 'style') el.style.cssText = v;
      else if (k.startsWith('on')) el.addEventListener(k.slice(2), v);
      else if (v !== false && v != null) el.setAttribute(k, v === true ? '' : v);
    }
    for (const kid of kids.flat(Infinity)) if (kid != null && kid !== false) el.append(kid.nodeType ? kid : document.createTextNode(kid));
    return el;
  }
  function avatarCanvas(look, w, hgt, scale) {
    const c = h('canvas', { width: w, height: hgt, class: 'mini-av' });
    AV.avatar.draw(c.getContext('2d'), look, w / 2, hgt - 4, { dir: 'down', scale });
    return c;
  }
  const interestLabel = (id) => { const i = AV.INTERESTS.find((x) => x[0] === id); return i ? i[1] + ' ' + i[2] : id; };
  const shared = (peer) => (G.me ? peer.interests.filter((i) => G.me.interests.includes(i)) : []);
  const peerById = (id) => net.bots.find((b) => b.id === id);
  const toast = (t) => AV.ui && AV.ui.toast(t);

  const BAD = /\b(fuck\w*|shit\w*|bitch\w*|asshole|bastard|chutiya\w*|madarchod|bhenchod|behenchod|gaand\w*|randi)\b/gi;
  const clean = (s) => String(s).replace(/[\u0000-\u001f<>]/g, '').replace(/\s+/g, ' ').trim().slice(0, 160).replace(BAD, (m) => '*'.repeat(m.length));

  /* ---------- reply engine for the simulated people ---------- */
  const ICE = {
    ai: 'What are you building with AI right now?', startups: "What's your startup idea?", design: 'Seen any great design lately?',
    cricket: 'Who are you backing in the next match?', food: 'Best street food in Amdavad?', music: "What's on your playlist?",
    photo: 'Best spot for photos around here?', fitness: 'Run or gym person?', books: 'Reading anything good?', travel: 'Dream trip?',
    gaming: 'What are you playing lately?', finance: 'SIPs or stocks?',
  };
  function smartReply(peer, text) {
    const t = text.toLowerCase(), me = G.me ? G.me.name : 'friend';
    const sh = shared(peer);
    if (/\b(chai|tea|coffee|cafe|café|tapri|snack|hungry|bite)\b/.test(t))
      return peer.chai ? pick(R, ["Chai?! I'm always in ☕ Hit the ☕ button up top and pick a spot!", 'Say no more. Send me a chai invite 😄']) : pick(R, ['Chai sounds good! Send me an invite ☕', 'Haha, I could do a chai. Use the ☕ button!']);
    if (/\b(hi|hello|hey|namaste|kem cho|hola|yo)\b/.test(t)) return pick(R, ['Kem cho, ' + me + '! 👋', 'Hey ' + me + '! Majama?', 'Hello hello! How is your walk?']);
    if (/\b(where|location|kaha|kahan)\b/.test(t)) return "I'm " + net.statusOf(peer).toLowerCase().replace('hanging out at', 'at').replace('heading to', 'headed to') + '.';
    if (/\b(who are you|your name|about you|bio)\b/.test(t)) return "I'm " + peer.name + '. ' + peer.bio;
    if (/\b(thanks|thank you|thx)\b/.test(t)) return pick(R, ['Anytime! 🙂', 'Arre, no problem!']);
    if (/\b(bye|cya|see you|later)\b/.test(t)) return pick(R, ['Catch you later 👋', 'Bye bye! Come back for chai ☕']);
    for (const id of ['ai', 'startups', 'design', 'cricket', 'food', 'music', 'photo', 'fitness', 'books', 'travel', 'gaming', 'finance']) {
      const words = { ai: /\b(ai|claude|llm|agent|gpt)\b/, startups: /\b(startup|founder|pitch|funding)\b/, design: /\bdesign\w*\b/, cricket: /\b(cricket|match|ipl)\b/, food: /\b(food|pav|dhokla|jalebi|fafda|eat)\b/, music: /\b(music|garba|song|jam)\b/, photo: /\b(photo\w*|camera)\b/, fitness: /\b(run|gym|fitness|workout)\b/, books: /\b(book|read\w*)\b/, travel: /\b(travel|trip|kutch)\b/, gaming: /\b(game|gaming)\b/, finance: /\b(stock|sip|market|finance)\b/ }[id];
      if (words && words.test(t)) return peer.interests.includes(id) ? pick(R, ['Oh you like that too? Love it! ' + (AV.LINES[id] ? pick(R, AV.LINES[id]) : ''), 'Now we are talking! ' + (AV.LINES[id] ? pick(R, AV.LINES[id]) : '')]) : pick(R, ['Not my thing, but tell me more!', 'Interesting! I should try it.']);
    }
    if (sh.length && R() < 0.5) return 'We both like ' + interestLabel(pick(R, sh)) + '! ' + pick(R, ['Fun coincidence.', "That's a good sign 😄"]);
    return pick(R, ['Haha, tell me more!', 'Interesting! What brings you here?', 'Ha, true.', 'Ek minute, let me think 😄', 'Nice! Want to grab chai and talk about it? ☕']);
  }

  /* ---------- threads & messages ---------- */
  let mid = 0;
  function thread(id) {
    let t = chat.threads.get(id);
    if (!t) { t = { id, msgs: [], unread: 0, typing: false, last: 0 }; chat.threads.set(id, t); }
    return t;
  }
  function pushMsg(id, m) {
    const t = thread(id);
    m.id = ++mid; m.t = Date.now();
    t.msgs.push(m); t.last = m.t;
    const viewing = chat.openThread === id && !dm.hidden;
    if (m.from !== 'me' && m.from !== 'sys' && !viewing) {
      t.unread++;
      const p = peerById(id);
      toast('💬 ' + (p ? p.name : 'Someone') + ': ' + (m.type === 'invite' ? 'invited you for chai ☕' : m.text));
    }
    renderDM(); updateBadge();
    return m;
  }
  function updateBadge() {
    let n = 0; chat.threads.forEach((t) => (n += t.unread));
    badge.textContent = n; badge.hidden = n === 0;
  }

  /* ---------- DM panel ---------- */
  const dmTitle = h('div', { class: 'dm-title' });
  const dmBack = h('button', { class: 'icon', 'aria-label': 'Back to inbox', onclick: () => { chat.openThread = null; renderDM(); } }, '‹');
  const dmChai = h('button', { class: 'icon chai-btn', 'aria-label': 'Invite for chai', title: 'Invite for chai', onclick: () => { const p = peerById(chat.openThread); if (p) openChai(p); } }, '☕');
  const dmClose = h('button', { class: 'icon', 'aria-label': 'Close messages', onclick: () => closeDM() }, '✕');
  const dmBody = h('div', { class: 'dm-body' });
  const dmIn = h('input', { type: 'text', class: 'chat-in', placeholder: 'Message…', maxlength: '160', autocomplete: 'off', 'aria-label': 'Message' });
  const dmForm = h('form', { class: 'dm-form', onsubmit: (e) => { e.preventDefault(); const p = peerById(chat.openThread); const tx = clean(dmIn.value); if (p && tx) { dmIn.value = ''; sendDM(p, tx); } } },
    dmIn, h('button', { class: 'send', 'aria-label': 'Send' }, '➤'));
  const dm = h('aside', { class: 'panel dm', hidden: true }, h('header', null, dmBack, dmTitle, dmChai, dmClose), dmBody, dmForm);

  function openDM(id) { if (AV.hud) AV.hud.hideSides(); chat.openThread = id || null; dm.hidden = false; if (id) thread(id).unread = 0; renderDM(); updateBadge(); closeCard(); if (id) setTimeout(() => dmIn.focus(), 30); }
  function closeDM() { dm.hidden = true; }
  chat.openDM = openDM; chat.closeDM = closeDM; chat.openCard = null;

  function msgNode(m, peer) {
    if (m.from === 'sys') return h('div', { class: 'msg sys' }, m.text);
    if (m.type === 'invite') return inviteCard(m, peer);
    return h('div', { class: 'msg ' + (m.from === 'me' ? 'me' : 'them') }, m.text);
  }
  function inviteCard(m, peer) {
    const s = m.spot, name = peer ? peer.name : 'them';
    const stat = { pending: m.dir === 'out' ? 'Waiting for ' + name + '…' : 'Pending', accepted: '✅ Accepted', declined: '✖ Declined', expired: 'Expired', done: '☕ Done' }[m.status];
    const body = h('div', { class: 'invite ' + m.status },
      h('div', { class: 'inv-h' }, m.dir === 'out' ? '☕ You invited ' + name : '☕ ' + name + ' invited you'),
      h('div', { class: 'inv-s' }, s.name), h('div', { class: 'inv-m' }, s.lmName + ' · ' + s.vibe + ' · sample spot'),
      h('div', { class: 'inv-st' }, stat));
    if (m.status === 'pending' && m.dir === 'in') {
      body.append(h('div', { class: 'inv-act' },
        h('button', { class: 'btn pri', onclick: () => respondInvite(m, peer, true) }, 'Accept'),
        h('button', { class: 'btn', onclick: () => respondInvite(m, peer, false) }, 'Not now')));
    }
    if (m.status === 'accepted' && chat.meetup && chat.meetup.msg === m) body.append(h('div', { class: 'inv-act' }, h('button', { class: 'btn', onclick: () => G.walkToMarker(chat.meetup.seatMe.x, chat.meetup.seatMe.y) }, '🚶 Walk there')));
    return body;
  }
  function renderDM() {
    if (dm.hidden) return;
    dmBody.textContent = '';
    const id = chat.openThread;
    dmBack.hidden = !id; dmChai.hidden = !id; dmForm.hidden = !id;
    if (!id) {
      dmTitle.textContent = 'Messages';
      const ts = [...chat.threads.values()].filter((t) => t.msgs.length).sort((a, b) => b.last - a.last);
      if (!ts.length) dmBody.append(h('div', { class: 'empty' }, h('div', { class: 'big' }, '💬'), 'No messages yet.', h('br'), 'Tap a person on the map to say hi.'));
      ts.forEach((t) => {
        const p = peerById(t.id), last = t.msgs[t.msgs.length - 1];
        dmBody.append(h('button', { class: 'thread-row', onclick: () => openDM(t.id) },
          avatarCanvas(p.look, 40, 48, 1.15),
          h('div', { class: 'tr-main' }, h('div', { class: 'tr-n' }, p.name, h('i', { class: 'dot ' + (p.online ? 'on' : '') })), h('div', { class: 'tr-p' }, last.type === 'invite' ? '☕ Chai invite' : last.text)),
          t.unread ? h('b', { class: 'badge' }, t.unread) : null));
      });
      return;
    }
    const p = peerById(id), t = thread(id);
    dmTitle.textContent = '';
    dmTitle.append(avatarCanvas(p.look, 34, 42, 1.0), h('div', null, h('div', { class: 'tn' }, p.name), h('div', { class: 'ts' }, p.online ? net.statusOf(p) : 'Offline')));
    if (!t.msgs.length) {
      const sh = shared(p);
      const chips = [h('button', { class: 'pill', onclick: () => sendDM(p, 'Kem cho! 👋') }, 'Kem cho! 👋')];
      sh.slice(0, 2).forEach((i) => chips.push(h('button', { class: 'pill', onclick: () => sendDM(p, ICE[i]) }, ICE[i])));
      chips.push(h('button', { class: 'pill', onclick: () => openChai(p) }, '☕ Chai?'));
      dmBody.append(h('div', { class: 'empty' }, h('div', { class: 'big' }, '👋'), sh.length ? 'You both like ' + sh.map(interestLabel).join(', ') + '.' : 'Say hi to ' + p.name + '.', h('div', { class: 'chips' }, chips)));
    }
    t.msgs.forEach((m) => dmBody.append(msgNode(m, p)));
    if (t.typing) dmBody.append(h('div', { class: 'msg them typing' }, h('i'), h('i'), h('i')));
    dmBody.scrollTop = dmBody.scrollHeight;
  }

  function sendDM(peer, text) {
    if (AV.stats) AV.stats.dms++;
    pushMsg(peer.id, { from: 'me', text });
    if (!peer.online) { pushMsg(peer.id, { from: 'sys', text: peer.name + ' is offline. They will see this when they are back.' }); return; }
    botTyping(peer, () => smartReply(peer, text), 900 + Math.min(text.length, 80) * 20);
  }
  function botTyping(peer, getText, delay) {
    const t = thread(peer.id);
    t.typing = true; renderDM();
    setTimeout(() => {
      t.typing = false;
      if (!peer.online) { renderDM(); return; }
      pushMsg(peer.id, { from: peer.id, text: getText() });
    }, delay);
  }
  chat.sendDM = sendDM; chat.peerById = peerById; chat.pushMsg = pushMsg;
  net.sendDM = (id, text) => { const p = peerById(id); if (p) sendDM(p, text); };

  /* ---------- profile card ---------- */
  const card = h('div', { class: 'panel card-pop', hidden: true });
  let cardTimer = 0, blockArmed = false;
  function closeCard() { card.hidden = true; chat.cardPeer = null; clearInterval(cardTimer); }
  function openCard(peer) {
    chat.cardPeer = peer; blockArmed = false;
    const build = () => {
      const me = G.me, d = Math.hypot(peer.x - me.x, peer.y - me.y), sh = shared(peer);
      card.textContent = '';
      const blockBtn = h('button', { class: 'btn danger', onclick: () => { if (!blockArmed) { blockArmed = true; build(); } else { blockPeer(peer); } } }, blockArmed ? 'Confirm block' : '🚫 Block');
      card.append(
        h('header', null, avatarCanvas(peer.look, 56, 68, 1.7), h('div', { class: 'ci' }, h('div', { class: 'cn' }, peer.name, h('i', { class: 'dot ' + (peer.online ? 'on' : '') })), h('div', { class: 'cs' }, net.statusOf(peer)), h('div', { class: 'cd' }, '~' + P.metres(d) + ' m away')), h('button', { class: 'icon', 'aria-label': 'Close', onclick: closeCard }, '✕')),
        h('p', { class: 'bio' }, '“' + peer.bio + '”'),
        h('div', { class: 'chips' }, peer.interests.map((i) => h('span', { class: 'pill static' + (sh.includes(i) ? ' on' : '') }, interestLabel(i)))),
        sh.length ? h('div', { class: 'shared' }, 'You both like ' + sh.map(interestLabel).join(', ')) : null,
        h('div', { class: 'card-act' },
          h('button', { class: 'btn pri', onclick: () => openDM(peer.id) }, '💬 Message'),
          h('button', { class: 'btn chai', onclick: () => openChai(peer) }, '☕ Invite for chai')),
        h('div', { class: 'card-act sec' },
          h('button', { class: 'btn', onclick: () => wave(peer) }, '👋 Wave'),
          h('button', { class: 'btn', onclick: () => { G.walkToMarker(peer.x + 24, peer.y + 6); closeCard(); } }, '🚶 Walk to'),
          blockBtn,
          h('button', { class: 'btn', onclick: () => { toast('⚑ Reported ' + peer.name + '. Thanks, we will review it.'); closeCard(); } }, '⚑ Report')));
    };
    build(); card.hidden = false;
    clearInterval(cardTimer); cardTimer = setInterval(() => { if (!card.hidden && chat.cardPeer === peer && !blockArmed) build(); }, 1500);
  }
  function wave(peer) {
    G.say(G.me, '👋', 2.4);
    if (peer.online && !peer.busy) setTimeout(() => { peer.dir = peer.x < G.me.x ? 'right' : 'left'; G.say(peer, '👋 Hi ' + G.me.name + '!', 3.2); }, 900);
    closeCard();
  }
  function blockPeer(peer) {
    chat.blocked.add(peer.id); peer.blocked = true;
    if (chat.meetup && chat.meetup.peer === peer) cancelMeetup('You blocked ' + peer.name + '.');
    G.people.delete(peer.id); peer.online = false; peer.bubble = null;
    closeCard(); toast('🚫 ' + peer.name + ' is blocked. You will not see them again this session.');
  }
  G.onPickPerson = (peer) => { if (peer.blocked) return; openCard(peer); };
  G.onTapGround = () => { if (!card.hidden) closeCard(); return false; };

  /* ---------- nearby chat ---------- */
  const feed = h('div', { class: 'feed', 'aria-live': 'polite' });
  const chatIn = h('input', { type: 'text', class: 'chat-in', placeholder: 'Say something to people nearby…  (press Enter)', maxlength: '140', autocomplete: 'off', 'aria-label': 'Nearby chat' });
  let lastSend = 0;
  const chatBar = h('form', { class: 'chatbar', onsubmit: (e) => { e.preventDefault(); const tx = clean(chatIn.value); if (!tx) return; if (performance.now() - lastSend < 700) return; lastSend = performance.now(); chatIn.value = ''; net.sendNearby(tx); } },
    feed, h('div', { class: 'cb-row' }, chatIn, h('button', { class: 'send', 'aria-label': 'Send' }, '➤')));
  function addFeed(name, text, mine) {
    const line = h('div', { class: 'fl' + (mine ? ' mine' : '') }, h('b', null, name + ': '), text);
    feed.append(line);
    while (feed.children.length > 5) feed.removeChild(feed.firstChild);
    setTimeout(() => line.classList.add('out'), 13000);
    setTimeout(() => line.remove(), 14000);
  }
  net.sendNearby = function (text) {
    const me = G.me; if (!me) return;
    if (me.ghost) { toast('👻 You are invisible. Nobody nearby can hear you.'); return; }
    G.say(me, text, 5); addFeed(me.name, text, true);
    const near = [...G.people.values()].filter((p) => p.isBot && p.online && !p.busy && Math.hypot(p.x - me.x, p.y - me.y) < net.CHAT_RADIUS);
    near.sort(() => R() - 0.5);
    near.slice(0, 2).forEach((p, i) => {
      if (R() > 0.7 && i > 0) return;
      setTimeout(() => { if (!p.online) return; p.dir = p.x < me.x ? 'right' : 'left'; G.say(p, smartReply(p, text), 4.6); }, 1300 + i * 1700 + R() * 900);
    });
    net.emit('chat', { peer: me, text });
  };
  const baseSay = G.say;
  G.say = function (e, text, dur) {
    baseSay(e, text, dur);
    if (G.me && e !== G.me && e.online && Math.hypot(e.x - G.me.x, e.y - G.me.y) < 220 && e.state !== 'idle-quiet') addFeed(e.name, text, false);
  };

  /* ---------- chai invite ---------- */
  const modal = h('div', { class: 'modal', hidden: true, onclick: (e) => { if (e.target === modal) closeModal(); } });
  function closeModal() { modal.hidden = true; modal.textContent = ''; }
  const KIND = { tapri: '🫖 Tapri', cafe: '☕ Café', snacks: '🍪 Snacks' };
  const VIBES = [['chai', '🫖 Chai', ['tapri', 'snacks']], ['coffee', '☕ Coffee', ['cafe']], ['snacks', '🍪 Snacks', ['snacks', 'tapri']]];
  function openChai(peer) {
    if (!G.me) return;
    if (chat.meetup) { toast('You already have a chai plan with ' + chat.meetup.peer.name + '. Cancel it first.'); return; }
    if (!peer.online) { toast(peer.name + ' is offline.'); return; }
    let vibe = 'chai', sel = null;
    const draw = () => {
      const kinds = VIBES.find((v) => v[0] === vibe)[2];
      const all = P.suggest(G.me, peer, 8);
      const spots = all.filter((s) => kinds.includes(s.kind)).concat(all.filter((s) => !kinds.includes(s.kind))).slice(0, 3);
      if (!sel || !spots.includes(sel)) sel = spots[0];
      modal.textContent = '';
      modal.append(h('div', { class: 'sheet', role: 'dialog', 'aria-label': 'Invite for chai' },
        h('header', null, avatarCanvas(peer.look, 44, 54, 1.3), h('div', null, h('div', { class: 'tn' }, 'Chai with ' + peer.name + '?'), h('div', { class: 'ts' }, 'Spots near the middle of you two')), h('button', { class: 'icon', 'aria-label': 'Close', onclick: closeModal }, '✕')),
        h('div', { class: 'chips' }, VIBES.map((v) => h('button', { class: 'pill' + (vibe === v[0] ? ' on' : ''), onclick: () => { vibe = v[0]; draw(); } }, v[1]))),
        h('div', { class: 'spots' }, spots.map((s) => h('button', { class: 'spot' + (s === sel ? ' on' : ''), onclick: () => { sel = s; draw(); } },
          h('div', { class: 'sp-ico', style: 'background:' + s.color }, '☕'),
          h('div', { class: 'sp-main' }, h('div', { class: 'sp-n' }, s.name), h('div', { class: 'sp-m' }, KIND[s.kind] + ' · ' + s.vibe + ' · near ' + s.lmName), h('div', { class: 'sp-w' }, 'You ~' + P.walkMin(G.me.x, G.me.y, s.x, s.y) + ' min · ' + peer.name + ' ~' + P.walkMin(peer.x, peer.y, s.x, s.y) + ' min'))))),
        h('p', { class: 'fine' }, 'Sample spots for the demo. With Google Maps connected these become real cafés near both of you.'),
        h('div', { class: 'sheet-act' }, h('button', { class: 'btn', onclick: closeModal }, 'Cancel'), h('button', { class: 'btn pri', onclick: () => { closeModal(); sendInvite(peer, sel); } }, 'Send invite →'))));
    };
    draw(); modal.hidden = false;
  }
  net.sendInvite = (id, spot) => { const p = peerById(id); if (p) sendInvite(p, spot); };
  function sendInvite(peer, spot) {
    if (AV.stats) AV.stats.invites++;
    const m = pushMsg(peer.id, { from: 'me', type: 'invite', dir: 'out', spot, status: 'pending' });
    openDM(peer.id);
    net.emit('invite', { peer, place: spot });
    const t = thread(peer.id); t.typing = true; renderDM();
    setTimeout(() => {
      t.typing = false;
      if (!peer.online || m.status !== 'pending') { renderDM(); return; }
      const accept = !peer.busy && (peer.chai || R() < 0.8); // chai lovers (Deep, Dev) never say no
      if (accept) {
        m.status = 'accepted';
        pushMsg(peer.id, { from: peer.id, text: pick(R, ['Yes! See you there ☕', 'Bilkul, chalo chai!', 'Perfect spot. On my way!']) });
        startMeetup(peer, spot, m);
      } else {
        m.status = 'declined';
        pushMsg(peer.id, { from: peer.id, text: peer.busy ? 'Caught up right now, rain check? 🙏' : pick(R, ['Can\'t right now, rain check? 🙏', 'Busy for a bit. Ping me later!']) });
      }
      renderDM();
    }, 1800 + R() * 1800);
  }
  function respondInvite(m, peer, yes) {
    if (m.status !== 'pending') return;
    if (yes && chat.meetup) { toast('You already have a chai plan. Cancel it first.'); return; }
    if (yes && !peer.online) { m.status = 'expired'; renderDM(); return; }
    m.status = yes ? 'accepted' : 'declined';
    if (yes) { startMeetup(peer, m.spot, m); setTimeout(() => pushMsg(peer.id, { from: peer.id, text: 'Yay! See you at ' + m.spot.name + ' ☕' }), 700); }
    else setTimeout(() => pushMsg(peer.id, { from: peer.id, text: 'No worries! Another time 🙂' }), 700);
    renderDM();
  }

  /* ---------- meetup ---------- */
  const meetBar = h('div', { class: 'meetbar', hidden: true });
  const steam = { y2: 0, active: false, spot: null, draw3(D) {
    if (!steam.active || !steam.spot) return;
    const s = steam.spot, t = D.t;
    for (const dx of [-5, 5]) for (let k = 0; k < 3; k++) {
      const ph = (t * 0.7 + k / 3 + dx * 0.05) % 1;
      D.mb.cone(s.x + dx + Math.sin(ph * 7 + dx) * 2, 20 + ph * 34, s.y + 1, 1.7 * (1 - ph) + 0.4, 6, 5, [1, 1, 1], { em: 0.6 });
    }
    const k = (t * 0.6) % 1;
    D.glow(s.x + Math.sin(t * 2) * 8, 60 + k * 34, s.y, 14 * (1 - k * 0.5), [255, 120, 160], 0.9 * (1 - k));
  } };
  G.extraDyn.push(steam);

  function seat(spot, side) {
    let x = spot.x + side * 24, y = spot.y + 12;
    if (!world.canStand(x, y, 6)) { const p = world.nearestWalkable(x, y); x = p.x; y = p.y; }
    return { x, y };
  }
  function startMeetup(peer, spot, msg) {
    const me = G.me;
    const m = (chat.meetup = { peer, spot, msg, state: 'walking', seatMe: seat(spot, -1), seatPeer: seat(spot, 1), meAt: false, peerAt: false, t0: G.t, arrived: 0 });
    peer.busy = true; peer.state = 'meet'; peer.partner = null; peer.script = null; peer.bubble = null;
    if (!G.walkTo(peer, m.seatPeer.x, m.seatPeer.y)) peer.path = [m.seatPeer];
    G.walkToMarker(m.seatMe.x, m.seatMe.y);
    toast('☕ ' + peer.name + ' is heading to ' + spot.name);
    renderMeetBar();
  }
  function cancelMeetup(reason) {
    const m = chat.meetup; if (!m) return;
    m.peer.busy = false; m.peer.state = 'idle'; m.peer.wait = 2; m.peer.path = []; m.peer.chatCool = 20;
    if (m.msg && m.msg.status === 'accepted') m.msg.status = 'expired';
    steam.active = false; chat.meetup = null; renderMeetBar();
    if (reason) toast(reason);
    renderDM();
  }
  function renderMeetBar() {
    const m = chat.meetup;
    meetBar.hidden = !m;
    if (!m) return;
    meetBar.textContent = '';
    const me = G.me, d = Math.hypot(me.x - m.seatMe.x, me.y - m.seatMe.y);
    const label = m.state === 'chat' ? '☕ Chai with ' + m.peer.name + ' at ' + m.spot.name + '!' : '☕ Meeting ' + m.peer.name + ' at ' + m.spot.name + ' · ' + P.metres(d) + ' m to go';
    meetBar.append(...[h('span', { class: 'mb-t' }, label),
      m.state === 'chat' ? null : h('button', { class: 'btn small', onclick: () => G.walkToMarker(m.seatMe.x, m.seatMe.y) }, 'Walk there'),
      h('a', { class: 'btn small', href: P.mapsUrl(m.spot), target: '_blank', rel: 'noopener noreferrer' }, '📍 Google Maps'),
      h('button', { class: 'btn small danger', onclick: () => cancelMeetup('Chai plan cancelled.') }, m.state === 'chat' ? 'End' : 'Cancel')].filter(Boolean));
  }
  let barT = 0;
  function updateMeetup(dt) {
    const m = chat.meetup; if (!m) return;
    const me = G.me, peer = m.peer;
    if (!peer.online) { cancelMeetup(peer.name + ' went offline. Chai plan cancelled.'); return; }
    if (!m.peerAt) {
      G.followPath(peer, dt, 112);
      if (!peer.path.length) {
        if (Math.hypot(peer.x - m.seatPeer.x, peer.y - m.seatPeer.y) > 16) { peer.x += (m.seatPeer.x - peer.x) * Math.min(1, dt * 3); peer.y += (m.seatPeer.y - peer.y) * Math.min(1, dt * 3); peer.moving = true; }
        if (Math.hypot(peer.x - m.seatPeer.x, peer.y - m.seatPeer.y) < 16) { m.peerAt = true; m.peerAtT = G.t; peer.moving = false; peer.dir = 'left'; }
      }
    }
    if (!m.meAt && Math.hypot(me.x - m.seatMe.x, me.y - m.seatMe.y) < 18) { m.meAt = true; me.path = []; me.moving = false; me.dir = 'right'; G.marker = null; }
    if (m.meAt && Math.hypot(me.x - m.seatMe.x, me.y - m.seatMe.y) > 70) m.meAt = false; // wandered off
    if (m.state === 'walking' && m.meAt && m.peerAt) {
      m.state = 'chat'; m.arrived = G.t; steam.spot = m.spot; steam.y2 = m.spot.y + 14; steam.active = true; G.extraDyn.includes(steam) || G.extraDyn.push(steam);
      peer.dir = 'left'; me.dir = 'right';
      G.say(peer, pick(R, ['Ahh, perfect chai spot ☕', 'Chai ki khushboo 😍', 'Finally, chai time!']), 4.8);
      const sh = shared(peer);
      setTimeout(() => { if (chat.meetup === m) G.say(peer, sh.length ? ICE[pick(R, sh)] : pick(R, AV.LINES.greet), 5); }, 5200);
      setTimeout(() => { if (chat.meetup === m) G.say(peer, AV.LINES[pick(R, peer.interests)] ? pick(R, AV.LINES[pick(R, peer.interests)]) : 'So, what do you do?', 5); }, 11000);
      renderMeetBar(); renderDM();
    }
    if (m.state === 'chat' && G.t - m.arrived > 26) finishMeetup();
    if (m.state === 'walking' && m.peerAt && G.t - m.peerAtT > 110) cancelMeetup(peer.name + ' waited a while and left. Rain check?');
    barT += dt; if (barT > 0.5) { barT = 0; renderMeetBar(); }
  }
  function finishMeetup() {
    const m = chat.meetup, peer = m.peer;
    chat.connections++; updateConn();
    if (m.msg) m.msg.status = 'done';
    pushMsg(peer.id, { from: 'sys', text: '☕ Chai at ' + m.spot.name + ' with ' + peer.name + '. Added to your connections.' });
    peer.busy = false; peer.state = 'idle'; peer.wait = 3; peer.chatCool = 25; steam.active = false; chat.meetup = null;
    renderMeetBar();
    toast('🎉 Chai done! You and ' + peer.name + ' are now connected.');
  }

  /* ---------- incoming invites from the simulated people ---------- */
  let inviteT = 0, firstInvite = true;
  function maybeIncomingInvite() {
    if (chat.meetup || !G.me || G.me.ghost) return;
    const pending = [...chat.threads.values()].some((t) => t.msgs.some((m) => m.type === 'invite' && m.dir === 'in' && m.status === 'pending'));
    if (pending) return;
    let peer = null;
    const cand = [...G.people.values()].filter((p) => p.isBot && p.online && !p.busy && p.state !== 'chat');
    if (firstInvite) peer = cand.find((p) => p.name === 'Deep') || cand.find((p) => p.chai) || cand[0];
    else { cand.sort((a, b) => Math.hypot(a.x - G.me.x, a.y - G.me.y) - Math.hypot(b.x - G.me.x, b.y - G.me.y)); peer = cand.slice(0, 4)[Math.floor(R() * 4)]; }
    if (!peer) return;
    firstInvite = false;
    const spot = P.suggest(G.me, peer, 1)[0];
    G.say(peer, '☕?', 4);
    const m = pushMsg(peer.id, { from: peer.id, type: 'invite', dir: 'in', spot, status: 'pending' });
    setTimeout(() => { if (m.status === 'pending') { m.status = 'expired'; renderDM(); } }, 75000);
    if (peer.name === 'Deep') setTimeout(() => pushMsg(peer.id, { from: peer.id, text: 'Saw you walking by the river. Chai? ☕' }), 900);
  }

  function updateConn() { connChip.textContent = '☕ ' + chat.connections; connChip.hidden = false; }

  /* ---------- toolbar & mounting ---------- */
  const badge = h('b', { class: 'badge', hidden: true }, '0');
  const msgBtn = h('button', { class: 'tool', 'aria-label': 'Messages', title: 'Messages', onclick: () => { if (!dm.hidden) { closeDM(); return; } const unread = [...chat.threads.values()].filter((t) => t.unread).sort((a, b) => b.last - a.last)[0]; openDM(unread ? unread.id : chat.openThread); } }, '💬', badge);
  const toolbar = h('div', { class: 'toolbar' }, msgBtn);
  const connChip = h('div', { class: 'chip conn', hidden: true, title: 'People you have had chai with' }, '☕ 0');
  chat.toolbar = toolbar;
  ui.append(toolbar, dm, card, meetBar, chatBar, modal);
  document.querySelector('.hud-top').append(connChip);

  window.addEventListener('keydown', (e) => {
    if (G.state !== 'playing') return;
    const a = document.activeElement, typing = a && (a.tagName === 'INPUT' || a.tagName === 'TEXTAREA');
    if (e.key === 'Enter' && !typing) { e.preventDefault(); chatIn.focus(); }
    else if (e.key === 'Escape') { if (!modal.hidden) closeModal(); else if (!card.hidden) closeCard(); else if (!dm.hidden) closeDM(); if (typing) a.blur(); }
  });

  G.updaters.push({
    onStart() { inviteT = 14; firstInvite = true; },
    update(dt) {
      updateMeetup(dt);
      inviteT -= dt;
      if (inviteT <= 0) { inviteT = 75 + R() * 45; maybeIncomingInvite(); }
    },
  });
  AV.h = h; AV.avatarCanvas = avatarCanvas; AV.interestLabel = interestLabel; AV.sharedInterests = shared; chat.openCard = openCard;
  chat._debug = { maybeIncomingInvite, startMeetup, finishMeetup };
})();
