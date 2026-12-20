// caloricmaster.com: the three pieces the visitor operates. Nothing here runs on a timer or on scroll; every motion
// answers a click, moves transform and opacity only, and is skipped under reduced motion (site.css drops the
// transitions; this file drops the scripted rolls and flips). The phones are drawn pictures (role="img"): the
// buttons beside them are the real controls, and each demo says its result in a status line for a screen reader.
const reduced = () => matchMedia('(prefers-reduced-motion: reduce)').matches;
const fmt = n => n.toLocaleString('en-GB');
const OUT = 'cubic-bezier(0.23, 1, 0.32, 1)';
const moves = el => !!el.animate && !reduced();
// under reduced motion a changed figure fades in where it stands, in place of rolling or flipping
const fade = el => { if (el.animate && reduced()) el.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 240, easing: 'ease' }); };

// today's date on the two CaloricMaster screens (the written date stands without script)
try {
  const d = new Date().toLocaleDateString('en-GB', { weekday: 'long', day: 'numeric', month: 'long' }).replace(',', '');
  document.querySelectorAll('[data-today]').forEach(el => { el.textContent = d; });
  // the week chart ends on today, so its letters follow the date above it
  const bars = document.querySelectorAll('.cm-week > span');
  bars.forEach((el, i) => { const t = new Date(); t.setDate(t.getDate() - (bars.length - 1 - i)); el.lastChild.textContent = 'SMTWTFS'[t.getDay()]; });
} catch { /* the written date stays */ }

// a two-way control built as the kit's tabs (system.js selects, motion.js slides the pill): tell `on` which is chosen
function twoWay(list, on) {
  if (!list) return;
  const read = () => { const t = list.querySelector('[role="tab"][aria-selected="true"]'); if (t) on(t); };
  new MutationObserver(read).observe(list, { subtree: true, attributes: true, attributeFilter: ['aria-selected'] });
}

// the nav marks the section on screen
{
  const links = new Map([...document.querySelectorAll('.nav__links a[href^="#"]')].map(a => [a.getAttribute('href').slice(1), a]));
  if (links.size && 'IntersectionObserver' in window) {
    // the section crossing the middle of the screen (CaloricMaster's features count as CaloricMaster); the hero clears the mark
    // (kept as a set, not taken from the last event: a frame that changes height while it loads reports several at once)
    const parts = [...document.querySelectorAll('main > section, body > footer')], seen = new Set();
    const io = new IntersectionObserver(es => {
      for (const e of es) if (e.isIntersecting) seen.add(e.target); else seen.delete(e.target);
      const top = parts.find(s => seen.has(s)), on = !top ? '' : top.id === 'features' ? 'caloricmaster' : top.id;
      links.forEach((a, id) => { if (id === on) a.setAttribute('aria-current', 'true'); else a.removeAttribute('aria-current'); });
    }, { rootMargin: '-45% 0px -50% 0px' });
    parts.forEach(s => io.observe(s));
  }
}

/* ---------------------------------------------------------------- 1. the phones as 3D objects
   Each phone is a body with a thickness and a screen whose parts stand off the glass; at rest it faces the
   visitor square on (site.css). A drag turns it
   and a mouse pointer makes it lean; in the hero a turn past the phone's edge shows the other app on its back. */
const mouse = matchMedia('(hover: hover) and (pointer: fine)');
const narrow = matchMedia('(max-width: 639px)');     // a phone: the stylesheet sizes the drawn phones
const between = matchMedia('(min-width: 640px) and (max-width: 1023px)');   // the sections grow to hold a whole phone
const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));
// a number that eases to its target by the clock, and can be taken hold of mid-way
function follow(apply, tau = 150) {
  let cur = 0, tgt = 0, raf = 0, last = 0;
  const tick = t => {
    const dt = last ? Math.min(64, t - last) : 16; last = t;
    cur += (tgt - cur) * (1 - Math.exp(-dt / tau));
    if (Math.abs(tgt - cur) < 0.03) cur = tgt;
    apply();
    raf = cur === tgt ? 0 : requestAnimationFrame(tick);
  };
  return {
    to(v) { tgt = v; if (!raf && cur !== tgt) { last = 0; raf = requestAnimationFrame(tick); } },
    jump(v) { cur = tgt = v; if (raf) { cancelAnimationFrame(raf); raf = 0; } apply(); },
    get now() { return cur; },
  };
}
// a phone's body: slices between its two faces, so it has a rounded thickness seen from any side
function slab(host, back) {
  for (let z = -25; z <= -1; z += 2) {
    const s = document.createElement('span');
    s.className = z === -25 && back ? 'slab slab--back' : 'slab'; s.setAttribute('aria-hidden', 'true'); s.style.transform = `translateZ(${z}px)`;
    host.prepend(s);
  }
  for (const k of ['a', 'b']) { const key = document.createElement('span'); key.className = `side-key side-key--${k}`; key.setAttribute('aria-hidden', 'true'); host.prepend(key); }
}
// a sideways drag turns an object: `on` gets the drag in degrees. An up-and-down touch still scrolls the page.
function dragTurn(el, start, on, end, tap) {
  let x0 = null, id = 0, far = 0, hit = null;
  el.addEventListener('pointerdown', e => { if (e.button) return; x0 = e.clientX; id = e.pointerId; far = 0; hit = e.target; try { el.setPointerCapture(id); } catch { /* no capture: the moves over the phone still count */ } el.classList.add('is-held'); start(); });
  el.addEventListener('pointermove', e => { if (x0 !== null && e.pointerId === id) { far = Math.max(far, Math.abs(e.clientX - x0)); on((e.clientX - x0) * 0.55); } });
  const up = e => { if (x0 === null || e.pointerId !== id) return; x0 = null; el.classList.remove('is-held'); end(); if (tap && far < 6 && e.type === 'pointerup' && hit instanceof Element) tap(hit); };
  el.addEventListener('pointerup', up); el.addEventListener('pointercancel', up);
}
// with a mouse an object leans towards the pointer over its frame, and eases back when the pointer leaves
function lean(frame, x, y) {
  if (!mouse.matches || reduced()) return;
  frame.addEventListener('pointermove', e => { const r = frame.getBoundingClientRect(); x.to((e.clientX - r.left) / r.width * 2 - 1); y.to((e.clientY - r.top) / r.height * 2 - 1); });
  frame.addEventListener('pointerleave', () => { x.to(0); y.to(0); });
}
// a phone is drawn whole, as large as its frame allows: a short screen gets a smaller phone, not a cut one.
// Between a phone and a desktop the frame grows with the phone, so the frame's width sets it instead,
// leaving its padding of red on either side.
function fitTo(frame, target, extra) {
  const size = () => {
    if (narrow.matches) { target.style.zoom = ''; return; }
    const cs = getComputedStyle(frame);
    if (between.matches) { target.style.zoom = clamp((frame.clientWidth - parseFloat(cs.paddingLeft) - parseFloat(cs.paddingRight)) / 280, 0.5, 1).toFixed(3); return; }
    target.style.zoom = clamp((frame.clientHeight - parseFloat(cs.paddingTop) - parseFloat(cs.paddingBottom) - extra()) / 570, 0.5, 1).toFixed(3);
  };
  if ('ResizeObserver' in window) new ResizeObserver(size).observe(frame);
  narrow.addEventListener('change', size); between.addEventListener('change', size); size();
}

{
  // the hero's phone: CaloricMaster on its front, WorkoutMaster on its back
  const flip = document.querySelector('[data-flip]');
  if (flip) {
    const faces = { front: flip.querySelector('.flip__face--front'), back: flip.querySelector('.flip__face--back') };
    const body = flip.querySelector('.flip__body'), scene = flip.querySelector('.flip__scene'), tabs = flip.querySelector('.flip__tabs'), tilt = flip.querySelector('.flip__tilt');
    const REST = 0, rest = k => REST - 180 * k, sideOf = k => (Math.abs(k) % 2 ? 'back' : 'front');
    let k = 0, held = 0;                                           // k half-turns from the start
    slab(body);
    const spin = follow(() => {
      const a = spin.now;
      body.style.transform = `rotateY(${a.toFixed(2)}deg)`;
      const face = Math.cos(a * Math.PI / 180) >= 0 ? 'front' : 'back';   // the face towards the visitor
      if (flip.dataset.face !== face) flip.dataset.face = face;
    }, 190);
    spin.jump(rest(0));
    const settle = glide => {
      const side = sideOf(k);
      flip.dataset.side = side;
      for (const [n, el] of Object.entries(faces)) if (el) el.setAttribute('aria-hidden', String(n !== side));
      const tab = tabs.querySelector(`[data-flip-to="${side}"]`);
      if (tab && tab.getAttribute('aria-selected') !== 'true') tab.click();   // a drag past the edge moves the control too
      if (glide || !reduced()) spin.to(rest(k)); else spin.jump(rest(k));     // reduced motion: site.css fades the new face in
    };
    twoWay(tabs, tab => {
      const side = tab.dataset.flipTo === 'back' ? 'back' : 'front';
      if (sideOf(k) === side) return;
      k += 1; settle(false);
    });
    dragTurn(scene, () => { held = spin.now; }, d => spin.jump(held + d), () => { k = Math.round((REST - spin.now) / 180); settle(true); });
    fitTo(flip, scene, () => tabs.offsetHeight + 20 + 30);         // the gap, the shadow under the phone
    if (tilt) {
      const put = () => { tilt.style.transform = `rotateX(${(-ly.now * 7).toFixed(2)}deg) rotateY(${(lx.now * 12).toFixed(2)}deg)`; };
      const lx = follow(put), ly = follow(put);
      lean(flip, lx, ly);
    }
  }

  // the two demo phones: square on in their frames, one seen from the left and one from the right
  document.querySelectorAll('.demo__frame > .device').forEach((dev, i) => {
    const frame = dev.parentElement, box = document.createElement('div'), obj = document.createElement('div');
    box.className = i % 2 ? 'd3 d3--r' : 'd3'; obj.className = 'd3__obj';
    dev.before(box); box.append(obj); obj.append(dev); slab(obj, true);
    let held = 0;
    const put = () => { obj.style.transform = `rotateX(${(-ly.now * 5).toFixed(2)}deg) rotateY(${(lx.now * 9 + turn.now).toFixed(2)}deg)`; };
    const lx = follow(put), ly = follow(put), turn = follow(put, 220);
    put();
    // the controls drawn on the phone work the real buttons beside it
    const demo = frame.closest('[data-demo]'); let nth = 0;
    const tap = t => {
      const key = t.closest('[data-set-key]')?.dataset.setKey, foods = demo.querySelectorAll('[data-food]');
      const btn = key ? demo.querySelector(key === 'go' ? '[data-set-finish]' : `[data-set-step="${key}"]`) : t.closest('.cm-tabs__add') && foods.length ? foods[nth++ % foods.length] : null;
      if (btn && !btn.disabled) btn.click();
    };
    dragTurn(box, () => { held = turn.now; }, d => turn.jump(clamp(held + d, -60, 60)), () => turn.to(0), tap);
    lean(frame, lx, ly);
    fitTo(frame, box, () => 28);
  });
}

/* ---------------------------------------------------------------- 2. CaloricMaster: log a day */
{
  const root = document.querySelector('[data-demo="day"]');
  if (root) {
    const FOODS = {
      oats:    { name: 'Oats with banana',     kcal: 410, p: 14, c: 68, f: 9 },
      yoghurt: { name: 'Greek yoghurt',        kcal: 150, p: 20, c: 8,  f: 4 },
      chicken: { name: 'Chicken and rice',     kcal: 540, p: 45, c: 62, f: 12 },
      apple:   { name: 'Apple',                kcal: 95,  p: 0,  c: 25, f: 0 },
      salmon:  { name: 'Salmon and potatoes',  kcal: 510, p: 38, c: 40, f: 22 },
      eggs:    { name: 'Eggs on toast',        kcal: 310, p: 18, c: 28, f: 14 },
    };
    const TARGET = { kcal: 2300, p: 150, c: 250, f: 70 };
    const START = ['oats', 'yoghurt'];
    const MAX = 12;                                               // the diary holds twelve entries in the demo; the list shows the newest four
    const $ = s => root.querySelector(s);
    const kcalEl = $('[data-day-kcal]'), leftEl = $('[data-day-left]'), countEl = $('[data-day-count]'), logEl = $('[data-day-log]'), sayEl = $('[data-day-say]');
    let log = [...START], shown = 0;

    // the kcal figure rolls: a cell a character, and a digit that changes slides out as the new one slides in
    // (up when the total grows, down on a reset). At rest each cell holds its one character.
    const roll = document.createElement('span');
    roll.className = 'roll';
    kcalEl.textContent = ''; kcalEl.append(roll);
    function setKcal(n, animate) {
      const chars = [...fmt(n)], dir = n >= shown ? 1 : -1; shown = n;
      while (roll.children.length > chars.length) roll.firstElementChild.remove();
      while (roll.children.length < chars.length) { const d = document.createElement('span'); d.className = 'roll__d'; d.append(document.createElement('span')); roll.prepend(d); }
      chars.forEach((ch, i) => {
        const d = roll.children[i], cur = d.firstElementChild, turn = d.turn = (d.turn || 0) + 1;
        while (d.children.length > 1) d.lastElementChild.remove();
        cur.getAnimations?.().forEach(a => a.cancel());
        if (cur.textContent === ch) return;
        if (!animate || !moves(cur) || !/\d/.test(ch) || !/\d/.test(cur.textContent)) { cur.textContent = ch; if (animate) fade(cur); return; }
        const nxt = document.createElement('span'); nxt.textContent = ch; d.append(nxt);
        const t = { duration: 520, easing: OUT, delay: (chars.length - 1 - i) * 40, fill: 'both' };
        cur.animate([{ transform: 'translateY(0)' }, { transform: `translateY(${-100 * dir}%)` }], t);
        nxt.animate([{ transform: `translateY(${100 * dir}%)` }, { transform: 'translateY(0)' }], t).finished
          .then(() => { if (d.turn !== turn) return; cur.getAnimations().forEach(a => a.cancel()); cur.textContent = ch; nxt.remove(); })
          .catch(() => { /* cancelled by a newer value, which has set the cell */ });
      });
    }

    function bar(key, value) {
      const el = $(`[data-day-bar="${key}"]`); if (!el) return;
      const ratio = value / TARGET[key];
      el.style.setProperty('--f', Math.min(1, ratio / 1.25).toFixed(3));           // the track is 125% of the target, as in the app
      el.style.setProperty('--o', ratio > 1 ? Math.min(1, (ratio - 1) / 0.25).toFixed(3) : '0');
    }
    const rest = (value, target, unit) => value > target ? `${fmt(value - target)} ${unit} over` : `${fmt(target - value)} ${unit} left`;

    function render(added) {
      const sum = log.reduce((a, id) => { const x = FOODS[id]; a.kcal += x.kcal; a.p += x.p; a.c += x.c; a.f += x.f; return a; }, { kcal: 0, p: 0, c: 0, f: 0 });
      setKcal(sum.kcal, added !== null);
      leftEl.textContent = sum.kcal > TARGET.kcal ? `${fmt(sum.kcal - TARGET.kcal)} over` : rest(sum.kcal, TARGET.kcal, 'kcal');
      leftEl.classList.toggle('is-over', sum.kcal > TARGET.kcal);
      bar('kcal', sum.kcal);
      for (const k of ['p', 'c', 'f']) {
        $(`[data-day-amt="${k}"]`).textContent = `${sum[k]} / ${TARGET[k]} g`;
        const r = $(`[data-day-rest="${k}"]`); r.textContent = rest(sum[k], TARGET[k], 'g'); r.classList.toggle('is-over', sum[k] > TARGET[k]);
        bar(k, sum[k]);
      }
      countEl.textContent = `${log.length} ${log.length === 1 ? 'entry' : 'entries'}`;
      logEl.textContent = '';
      [...log].reverse().slice(0, 4).forEach((id, i) => {            // newest first, the four the screen has room for
        const x = FOODS[id], li = document.createElement('li');
        li.innerHTML = `<span>${x.name}</span><b>${x.kcal} kcal</b><small>P ${x.p} · C ${x.c} · F ${x.f}</small>`;
        if (added && i === 0) li.className = 'is-new';
        logEl.append(li);
      });
      root.querySelectorAll('[data-food]').forEach(b => { b.disabled = log.length >= MAX; });
      const note = $('[data-day-note]'); if (note) note.hidden = log.length < MAX;
      if (added !== null && sayEl) sayEl.textContent = `${added ? FOODS[added].name + ' logged. ' : 'The day is reset. '}${fmt(sum.kcal)} of ${fmt(TARGET.kcal)} kcal, ${rest(sum.kcal, TARGET.kcal, 'kcal')}. ${log.length} entries.`;
    }
    root.addEventListener('click', e => {
      const food = e.target.closest('[data-food]');
      if (food && FOODS[food.dataset.food] && log.length < MAX) { log.push(food.dataset.food); render(food.dataset.food); return; }
      if (e.target.closest('[data-day-reset]')) { log = [...START]; render(''); }
    });
    render(null);
  }
}

/* ---------------------------------------------------------------- 3. WorkoutMaster: log a set */
{
  const root = document.querySelector('[data-demo="set"]');
  if (root) {
    // each piece of equipment keeps its own unit and its own real step; nothing is ever converted
    const EQ = {
      barbell: { name: 'Bench Press', plan: 'Barbell · 3 sets of 6 to 8 · rest 150 s', unit: 'kg', step: 2.5, min: 20, max: 200, load: 62.5, reps: 8, done: [{ load: 60, reps: 8 }], next: ['Lat Pulldown', '100 lb'] },
      cable:   { name: 'Cable Row',   plan: 'Cable stack · 3 sets of 8 to 10 · rest 120 s', unit: 'lb', step: 5, min: 10, max: 300, load: 120, reps: 10, done: [{ load: 115, reps: 10 }], next: ['Overhead Press', '35 kg'] },
    };
    const SETS = 3, REST = 5;                                      // the rest is cut to five seconds for the demo
    const fresh = () => JSON.parse(JSON.stringify(EQ));
    let state = fresh(), cur = 'barbell', timer = 0, arcAnim = null;
    const $ = s => root.querySelector(s);
    const flap = $('[data-set-load]'), sayEl = $('[data-set-say]'), unitEl = $('[data-set-unit]'), hint = $('[data-set-hint]');
    const doneEl = $('[data-set-done]'), labEl = $('[data-set-lab]'), goEl = $('[data-set-key="go"]'), finish = $('[data-set-finish]');
    const restEl = $('[data-set-rest]'), timeEl = $('[data-set-time]'), restLab = $('[data-set-restlab]'), restSub = $('[data-set-restsub]'), skip = $('[data-set-skip]');
    const arc = restEl.querySelector('.wm-ring__arc');
    const show = n => String(Number.isInteger(n) ? n : n.toFixed(1));
    const say = text => { if (sayEl) sayEl.textContent = text; };
    // the drawn control on the phone answers the real button beside it: a short press
    const press = key => { const el = $(`[data-set-key="${key}"]`); if (el && moves(el)) el.animate([{ transform: 'scale(.9)' }, { transform: 'scale(1)' }], { duration: 260, easing: OUT }); };

    // the load readout: five flaps, right-aligned; a flap whose character changes flips over (rotateX)
    const cells = Array.from({ length: 5 }, () => { const c = document.createElement('span'); c.className = 'wm-flap__c is-off'; flap.append(c); return c; });
    function setLoad(n, animate) {
      const text = show(n).padStart(5, ' ');
      [...text].forEach((ch, i) => {
        const c = cells[i]; if (c.dataset.ch === ch) return;
        const apply = () => { c.dataset.ch = ch; c.textContent = ch === ' ' ? '' : ch; c.className = 'wm-flap__c' + (ch === ' ' ? ' is-off' : ch === '.' ? ' is-dot' : ''); };
        if (!animate || !moves(c) || c.dataset.ch === undefined || c.dataset.ch === ' ' || ch === ' ' || ch === '.' || c.dataset.ch === '.') { apply(); if (animate) fade(c); return; }
        c.getAnimations().forEach(a => a.cancel());
        c.animate([{ transform: 'rotateX(0)' }, { transform: 'rotateX(-90deg)' }], { duration: 110, easing: 'cubic-bezier(0.55, 0, 1, 0.45)' }).finished
          .then(() => { apply(); c.animate([{ transform: 'rotateX(90deg)' }, { transform: 'rotateX(0)' }], { duration: 200, easing: OUT }); })
          .catch(() => apply());
      });
    }

    function stopRest(label, sub) {
      clearInterval(timer); timer = 0;
      if (arcAnim) { arcAnim.cancel(); arcAnim = null; }
      restEl.dataset.state = 'idle'; timeEl.textContent = `0:0${REST}`;
      restLab.textContent = label || 'Rest timer'; restSub.textContent = sub || 'Five seconds in this demo';
      skip.hidden = true;
    }
    function startRest() {
      stopRest('Rest', 'Alerts with the phone locked');
      restEl.dataset.state = 'run'; skip.hidden = false; skip.textContent = 'Skip the rest';
      let left = REST;
      if (moves(arc)) arcAnim = arc.animate([{ strokeDashoffset: 0 }, { strokeDashoffset: 100 }], { duration: REST * 1000, easing: 'linear', fill: 'both' });
      timer = setInterval(() => {
        left -= 1; timeEl.textContent = `0:0${Math.max(0, left)}`;
        if (left > 0) return;
        clearInterval(timer); timer = 0;
        if (arcAnim) { arcAnim.cancel(); arcAnim = null; }
        restEl.dataset.state = 'over';                                // site.css pulses the ring three times, then it rests
        const all = state[cur].done.length >= SETS;
        restLab.textContent = 'Rest over';
        restSub.textContent = all ? 'All sets done' : `Ready for set ${state[cur].done.length + 1}`;
        skip.textContent = 'Clear the timer';
        say(`Rest over. ${restSub.textContent}.`);
      }, 1000);
    }

    function render(added) {
      const e = state[cur], all = e.done.length >= SETS;
      $('[data-set-name]').textContent = e.name; $('[data-set-plan]').textContent = e.plan;
      $('[data-set-nextname]').textContent = e.next[0]; $('[data-set-nextload]').textContent = e.next[1];
      unitEl.textContent = e.unit; hint.textContent = `Steps of ${show(e.step)} ${e.unit}`;
      labEl.textContent = all ? `All ${SETS} sets done` : `Load, set ${e.done.length + 1}`;
      if (goEl) goEl.textContent = all ? 'Start again' : 'Finish set';
      doneEl.textContent = '';
      e.done.forEach((s, i) => {
        const li = document.createElement('li');
        li.innerHTML = `<span>${i + 1}</span><b>${show(s.load)} ${e.unit} × ${s.reps}</b><i></i>`;
        if (added && i === e.done.length - 1) li.className = 'is-new';
        doneEl.append(li);
      });
      finish.textContent = all ? 'Start the sets again' : 'Finish set';
      root.querySelectorAll('[data-set-step]').forEach(b => { b.textContent = `${b.dataset.setStep === '1' ? 'Raise' : 'Lower'} by ${show(e.step)} ${e.unit}`; });
      limits();
    }
    // a step button is off when the sets are done or the next step would leave the equipment's range
    function limits() {
      const e = state[cur], all = e.done.length >= SETS;
      root.querySelectorAll('[data-set-step]').forEach(b => { const next = e.load + Number(b.dataset.setStep) * e.step; b.disabled = all || next < e.min || next > e.max; });
    }

    root.addEventListener('click', ev => {
      const e = state[cur];
      const step = ev.target.closest('[data-set-step]');
      if (step) {
        const next = Math.round((e.load + Number(step.dataset.setStep) * e.step) * 10) / 10;
        if (next < e.min || next > e.max) return;
        e.load = next; press(step.dataset.setStep); setLoad(e.load, true); limits(); say(`Load ${show(e.load)} ${e.unit}.`); return;
      }
      if (ev.target.closest('[data-set-finish]')) {
        if (e.done.length >= SETS) { state[cur] = fresh()[cur]; stopRest(); render(false); setLoad(state[cur].load, true); say(`Sets cleared. Load ${show(state[cur].load)} ${state[cur].unit}.`); return; }
        e.done.push({ load: e.load, reps: e.reps }); press('go'); render(true); startRest();
        say(`Set ${e.done.length} logged: ${show(e.load)} ${e.unit} for ${e.reps}. Rest started.`); return;
      }
      if (ev.target.closest('[data-set-skip]')) { stopRest(); say('Rest timer cleared.'); finish.focus({ preventScroll: true }); }
    });
    twoWay(root.querySelector('[role="tablist"]'), tab => {
      const eq = tab.dataset.eq; if (!EQ[eq] || eq === cur) return;
      cur = eq; stopRest(); render(false); setLoad(state[cur].load, true);
      say(`${state[cur].name}, ${show(state[cur].load)} ${state[cur].unit}.`);
    });
    render(false); setLoad(state[cur].load, false);
  }
}
