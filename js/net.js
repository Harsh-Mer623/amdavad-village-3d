/* Amdavad Village — LocalNet: the simulated "other people".

   TRANSPORT CONTRACT (what a Supabase Realtime version must provide later; game code only talks to AV.net):
     AV.net.init()                       prepare (landing screen already shows people)
     AV.net.on(event, fn)                events: 'join' {peer}, 'leave' {peer}, 'chat' {peer,text}, 'dm' {peer,text}, 'invite' {peer,place}
     AV.net.peers                        Map id -> entity {id,name,look,interests,bio,x,y,dir,moving,phase,status}
     AV.net.sendNearby(text)             public bubble chat, delivered to peers within CHAT_RADIUS
     AV.net.sendDM(peerId, text)         private message
     AV.net.sendInvite(peerId, place)    chai invite -> eventually 'invite-reply'
   Locally, bots implement the other end. With Supabase: presence = join/leave, broadcast = position + chat. */
(function () {
  'use strict';
  const AV = window.AV, G = AV.game, world = AV.world, { rng, pick } = AV;
  const R = rng(6122026);

  const CHAT_RADIUS = 280;

  const PROFILES = [
    { name: 'Deep', look: { skin: 2, outfit: 1, hair: 0, style: 'short' }, interests: ['ai', 'food', 'startups'], favs: ['riverfront', 'manek'], bio: 'Chai first, standups later.', chai: true },
    { name: 'Meera', look: { skin: 1, outfit: 5, hair: 1, style: 'long' }, interests: ['design', 'photo', 'travel'], favs: ['atal', 'sidi'], bio: 'Chasing golden hour on every bridge.' },
    { name: 'Kabir', look: { skin: 3, outfit: 3, hair: 0, style: 'cap' }, interests: ['cricket', 'fitness'], favs: ['kankaria', 'vastrapur'], bio: 'Ask me about last night\'s match.' },
    { name: 'Isha', look: { skin: 2, outfit: 7, hair: 1, style: 'bun' }, interests: ['startups', 'finance', 'books'], favs: ['lawgarden', 'riverfront'], bio: 'Building a B2B thing. Need honest feedback.' },
    { name: 'Rohan', look: { skin: 1, outfit: 4, hair: 2, style: 'short' }, interests: ['gaming', 'ai'], favs: ['science', 'lawgarden'], bio: 'Retro games and large language models.' },
    { name: 'Anaya', look: { skin: 3, outfit: 0, hair: 0, style: 'long' }, interests: ['music', 'food'], favs: ['manek', 'lawgarden'], bio: 'Garba in the evening, jalebi after.' },
    { name: 'Vihaan', look: { skin: 2, outfit: 2, hair: 3, style: 'pagdi' }, interests: ['photo', 'travel'], favs: ['sidi', 'atal'], bio: 'Collecting old-city doorways.' },
    { name: 'Naina', look: { skin: 0, outfit: 6, hair: 1, style: 'bun' }, interests: ['books', 'design'], favs: ['ashram', 'riverfront'], bio: 'Reading by the river. Say hi anyway.' },
    { name: 'Jay', look: { skin: 3, outfit: 3, hair: 0, style: 'topi' }, interests: ['cricket', 'food'], favs: ['lawgarden', 'manek'], bio: 'Fafda-jalebi on Sundays, non-negotiable.' },
    { name: 'Tara', look: { skin: 4, outfit: 1, hair: 0, style: 'short' }, interests: ['fitness', 'travel'], favs: ['vastrapur', 'kankaria'], bio: '5k every morning, chai every evening.' },
    { name: 'Dev', look: { skin: 2, outfit: 7, hair: 2, style: 'cap' }, interests: ['ai', 'startups'], favs: ['riverfront', 'science'], bio: 'Shipping agents. Let\'s pair-build.', chai: true },
    { name: 'Zoya', look: { skin: 1, outfit: 4, hair: 3, style: 'long' }, interests: ['music', 'design'], favs: ['kankaria', 'atal'], bio: 'Looking for a jam partner.' },
    { name: 'Arjun', look: { skin: 3, outfit: 5, hair: 1, style: 'short' }, interests: ['finance', 'cricket'], favs: ['atal', 'lawgarden'], bio: 'Numbers by day, nets by evening.' },
    { name: 'Sana', look: { skin: 2, outfit: 0, hair: 0, style: 'bun' }, interests: ['food', 'photo'], favs: ['manek', 'sidi'], bio: 'Eating my way through the old city.' },
  ];

  const LINES = {
    greet: ['Kem cho! 👋', 'Namaste!', 'Hello hello!', 'Arre, new face! 😄', 'Majama? 😊', 'Hey! Nice walk, no?'],
    reply: ['Majama! All good 🙂', 'Haan haan, all good!', 'Hello! Where are you headed?', 'Sab badhiya!', 'Haha, hi hi!'],
    chai: ['Chai time? ☕', 'Cutting chai, anyone?', 'Need a chai break, honestly.'],
    ai: ['Anyone tried Claude Code today? 🤖', 'Building an agent this weekend…', 'Prompts are the new SQL, I swear.'],
    startups: ['Looking for a co-founder who likes chai ☕', 'Pitch day soon. Nervous!', 'Shipping beats planning.'],
    design: ['This skyline palette is gorgeous 🎨', 'Old-city signboard typography is unreal.'],
    cricket: ['Did you catch the match? 🏏', 'That last over was unreal.'],
    food: ['Pav bhaji after dark, nothing beats it 🍛', 'Dhokla or khandvi? Choose wisely.'],
    music: ['Garba playlist loading… 🎵', 'Anyone up for a jam?'],
    photo: ['Golden hour on the bridge is unreal 📷', 'Shot some kites today!'],
    fitness: ['5k along the river done 💪', 'Morning walks hit different.'],
    books: ['Reading something by the river 📚', 'Any good book recs?'],
    travel: ['Next stop: Adalaj stepwell ✈️', 'Kutch trip plan, anyone?'],
    gaming: ['Anyone up for a quick match? 🎮', 'Retro games beat everything.'],
    finance: ['SIP gang, anyone? 📈', 'Markets are wild today.'],
    place: {
      lawgarden: 'The evening khau gali here is the best!', kankaria: 'Ferris wheel at night though! 🎡', riverfront: 'That riverfront breeze 🌊',
      atal: 'Kites everywhere 🪁', manek: 'The jalebi smell is dangerous 😋', sidi: 'That jali is a masterpiece.', science: 'The dome is so cool!',
      ashram: 'So peaceful here.', vastrapur: 'Ducks! 🦆', gate: 'Gandhinagar is just up the road.',
    },
  };
  AV.LINES = LINES;

  const listeners = {};
  const net = (AV.net = {
    bots: [], peers: G.people, CHAT_RADIUS,
    on(ev, fn) { (listeners[ev] = listeners[ev] || []).push(fn); },
    emit(ev, data) { (listeners[ev] || []).forEach((f) => f(data)); },
  });

  const lmById = (id) => world.lm.find((l) => l.id === id);
  const nearestLm = (x, y) => { let b = null, bd = 1e9; for (const l of world.lm) { const d = Math.hypot(l.x - x, l.y - y); if (d < bd) { bd = d; b = l; } } return { lm: b, d: bd }; };
  net.nearestLm = nearestLm;

  G.say = function (e, text, dur) { e.bubble = { text, born: G.t, until: G.t + (dur || 4.6) }; };

  function pointNear(lm, rad) {
    for (let i = 0; i < 12; i++) {
      const a = R() * 6.2832, r = 8 + R() * rad, x = lm.sp.x + Math.cos(a) * r, y = lm.sp.y + Math.sin(a) * r;
      if (world.canStand(x, y, 7)) return { x, y };
    }
    return { x: lm.sp.x, y: lm.sp.y };
  }

  function lineFor(b) {
    const r = R();
    const near = nearestLm(b.x, b.y);
    if (r < 0.2 && near.d < 260 && LINES.place[near.lm.id]) return LINES.place[near.lm.id];
    if (r < 0.32 && b.chai) return pick(R, LINES.chai);
    const topic = pick(R, b.interests);
    return pick(R, LINES[topic] || LINES.greet);
  }

  function makeBot(p, i) {
    const lm = lmById(p.favs[0]);
    const pt = pointNear(lm, 70);
    const b = G.makeEntity({
      id: 'bot_' + p.name.toLowerCase(), name: p.name, look: p.look, interests: p.interests, bio: p.bio, favs: p.favs, chai: !!p.chai,
      x: pt.x, y: pt.y, speed: 88 + R() * 36, state: 'idle', wait: 1 + R() * 6, script: null, partner: null, chatCool: R() * 20, busy: false, isBot: true,
    });
    return b;
  }

  const pathQueue = [];
  function chooseDest(b) {
    const r = R();
    let lm;
    if (r < 0.6) lm = lmById(pick(R, b.favs));
    else lm = pick(R, world.lm.filter((l) => l.id !== 'gate' || R() < 0.2));
    return pointNear(lm, 80);
  }

  function statusOf(b) {
    if (b.state === 'meet') return 'Off for chai ☕';
    if (b.state === 'chat' && b.partner) return 'Chatting with ' + b.partner.name;
    const n = nearestLm(b.x, b.y);
    if (b.state === 'walk' && b.destLm) return 'Heading to ' + b.destLm.name;
    return (n.d < 300 ? 'Hanging out at ' + n.lm.name : 'Wandering around Ahmedabad');
  }
  net.statusOf = statusOf;

  function setOnline(b, on) {
    if (on) { G.people.set(b.id, b); b.hidden = false; b.online = true; }
    else { G.people.delete(b.id); b.online = false; b.bubble = null; }
  }

  function startChat(a, b) {
    const t = G.t;
    a.state = b.state = 'chat'; a.partner = b; b.partner = a; a.path = []; b.path = []; a.moving = b.moving = false;
    a.dir = b.x < a.x ? 'left' : 'right'; b.dir = a.x < b.x ? 'left' : 'right';
    if (Math.abs(a.y - b.y) > Math.abs(a.x - b.x) * 1.6) { a.dir = b.y < a.y ? 'up' : 'down'; b.dir = a.y < b.y ? 'up' : 'down'; }
    a.script = [{ at: t + 0.3, text: pick(R, LINES.greet) }, { at: t + 4.6, text: lineFor(a) }];
    b.script = [{ at: t + 2.4, text: pick(R, LINES.reply) }, { at: t + 6.8, text: lineFor(b) }];
    a.wait = b.wait = 10.5;
  }

  function updateBot(b, dt, env) {
    if (b.bubble && G.t > b.bubble.until) b.bubble = null;
    if (b.busy) return;
    b.chatCool -= dt;
    if (b.script) {
      while (b.script.length && G.t >= b.script[0].at) G.say(b, b.script.shift().text, 4.2);
      if (!b.script.length) b.script = null;
    }
    if (b.state === 'chat') {
      b.wait -= dt;
      if (b.wait <= 0 || !b.partner || !b.partner.online) { b.state = 'idle'; b.partner = null; b.wait = 1 + R() * 3; b.chatCool = 25 + R() * 30; }
      return;
    }
    if (b.state === 'idle') {
      b.moving = false;
      b.wait -= dt;
      if (b.wait <= 0) { b.state = 'wait-path'; b.dest = chooseDest(b); b.destLm = nearestLm(b.dest.x, b.dest.y).lm; pathQueue.push(b); }
      else if (R() < dt * 0.04) G.say(b, lineFor(b), 4.4);
    } else if (b.state === 'walk') {
      if (!G.followPath(b, dt, b.speed)) {
        b.state = 'idle'; b.wait = 3 + R() * 9; b.moving = false;
        if (R() < 0.45) G.say(b, lineFor(b), 4.4);
      }
    }
  }

  let pairT = 0, presT = 30 + R() * 25;
  function updatePairs(dt) {
    pairT += dt;
    if (pairT < 0.6) return;
    pairT = 0;
    const ps = [...G.people.values()].filter((p) => p.isBot && !p.busy && p.state !== 'chat' && p.state !== 'wait-path' && p.chatCool <= 0);
    for (let i = 0; i < ps.length; i++) for (let j = i + 1; j < ps.length; j++) {
      const a = ps[i], b = ps[j];
      if (Math.hypot(a.x - b.x, a.y - b.y) < 62 && R() < 0.35) { startChat(a, b); a.chatCool = b.chatCool = 30; return; }
    }
  }

  function updatePresence(dt) {
    presT -= dt;
    if (presT > 0) return;
    presT = 35 + R() * 40;
    const on = net.bots.filter((b) => b.online && !b.busy), off = net.bots.filter((b) => !b.online && !b.blocked);
    if ((on.length > 10 && R() < 0.55) || !off.length) {
      if (!on.length) return;
      const b = pick(R, on);
      setOnline(b, false);
      net.emit('leave', { peer: b });
    } else {
      const b = pick(R, off), lm = lmById(pick(R, b.favs)), pt = pointNear(lm, 60);
      b.x = pt.x; b.y = pt.y; b.state = 'idle'; b.wait = 2; b.path = []; b.partner = null; b.script = null;
      setOnline(b, true);
      net.emit('join', { peer: b, where: lm });
    }
  }

  net._tickPresence = () => { presT = 0; updatePresence(0.01); }; // demo/test hook: force one join/leave

  net.init = function () {
    net.bots = PROFILES.map(makeBot);
    net.bots.forEach((b, i) => setOnline(b, i < 11));
    // Deep must be online for the headline demo moment.
    const deep = net.bots[0]; if (!deep.online) setOnline(deep, true);
  };

  function update(dt, env) {
    // one path request per frame keeps A* cost smooth
    const nb = pathQueue.shift();
    if (nb && nb.online) {
      const p = world.findPath(nb.x, nb.y, nb.dest.x, nb.dest.y);
      if (p && p.length) { nb.path = p; nb.state = 'walk'; } else { nb.state = 'idle'; nb.wait = 2 + R() * 3; }
    }
    for (const b of G.people.values()) if (b.isBot) updateBot(b, dt, env);
    updatePairs(dt);
    updatePresence(dt);
  }
  G.updaters.push({ update, updateIdle: update });
})();
