(() => {
  const cfg = window.RANKREADY, app = document.getElementById('app');
  const store = {
    get: (k, d) => { try { return JSON.parse(localStorage.getItem('rr-' + k)) ?? d; } catch { return d; } },
    set: (k, v) => localStorage.setItem('rr-' + k, JSON.stringify(v))
  };
  const IMPORTS = 'rankready-imports';
  const PIC = {
    menu: '<path d="M3 5h18M3 12h18M3 19h18" stroke-width="3.2"/>',
    back: '<path d="M15 4l-8 8 8 8"/>', close: '<path d="M5 5l14 14M19 5L5 19"/>',
    eye: '<path d="M2 12s3.6-6 10-6 10 6 10 6-3.6 6-10 6S2 12 2 12z"/><circle cx="12" cy="12" r="2.6"/>'
  };
  PIC.eyeOff = PIC.eye + '<path d="M5 20L19 4"/>';

  // Builds elements safely: card text is never treated as HTML.
  function el(tag, props = {}, ...kids) {
    const n = document.createElement(tag);
    for (const [k, v] of Object.entries(props)) {
      if (v === undefined || v === false) continue;
      if (k.startsWith('on')) n.addEventListener(k.slice(2), v);
      else if (k === 'class') n.className = v;
      else n.setAttribute(k, v === true ? '' : v);
    }
    n.append(...kids.flat(Infinity).filter(k => k != null && k !== false));
    return n;
  }
  function icon(name, size = 26) {
    const t = document.createElement('template');
    t.innerHTML = `<svg width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${PIC[name]}</svg>`;
    return t.content.firstChild;
  }
  const show = node => app.replaceChildren(node);
  const go = h => { if (location.hash === h) route(); else location.hash = h; };
  const shuffle = a => { a = [...a]; for (let i = a.length - 1; i > 0; i--) { const j = Math.random() * (i + 1) | 0; [a[i], a[j]] = [a[j], a[i]]; } return a; };

  // ---------- Decks ----------
  let cards = [], questions = [], problems = [], imports = [], loading = null;

  function toItems(file, rows) {
    const base = file.replace(/\.xlsx$/i, '').replace(/ ?\(\d+\)$/, '');
    const m = base.match(/^(?:[FQ]_)?(\d+)-(\d+[A-Za-z]?)_*(.*)$/i);
    const fileTitle = m ? m[3].replace(/_/g, ' ').trim() : '';
    let added = 0;
    for (const r of rows) {
      if (!r.question) continue;
      const section = r.section || '', proc = r['procedure number'] || r.procedure || '';
      const full = proc.match(/(\d+)-(\d+[A-Za-z]?)/) || section.match(/\b(\d{3})-(\d+[A-Za-z]?)\b/), secNo = (section.match(/\d{3}/) || [])[0] || (m && m[1]);
      let number = full ? full[0] : secNo && /^\d+[A-Za-z]?$/.test(proc) ? `${secNo}-${proc}` : m ? `${m[1]}-${m[2]}` : proc || 'Other';
      number = number.replace(/-(\d)(?!\d)/, '-0$1');   // 202-9 and 202-09 are the same procedure
      const item = {
        number, section: number.includes('-') ? number.split('-')[0] : secNo || 'Other', sectionName: /[A-Za-z]/.test(section) ? section.replace(/^[\s\d\W_]+/, '') : '',
        title: r['procedure name'] || r.title || r.name || (cfg.procedures || {})[number] || fileTitle, question: r.question
      };
      const options = ['a', 'b', 'c', 'd', 'e'].filter(k => r[k]).map(k => ({ key: k.toUpperCase(), text: r[k] }));
      if (options.length > 1) {
        const c = (r.correct || r['correct answer'] || r.answer || '').trim();
        const right = options.find(o => o.key === c.replace(/[^A-Za-z]/g, '').toUpperCase()) || options.find(o => o.text.toLowerCase() === c.toLowerCase());
        if (!right) { problems.push(`${file}: no valid Correct letter for “${r.question.slice(0, 50)}”`); continue; }
        questions.push({ ...item, options, correct: right.key, explanation: r.explanation || '' }); added++;
      } else if (r.answer) { cards.push({ ...item, answer: r.answer }); added++; }
    }
    if (!added) problems.push(`${file}: no cards or questions found. Check the column headings.`);
    return added;
  }

  async function loadDecks() {
    cards = []; questions = []; problems = []; imports = [];
    const sources = new Map();
    try {
      const res = await fetch('decks.txt');
      if (!res.ok) throw 0;
      for (const line of (await res.text()).split(/\r?\n/).map(s => s.trim()))
        if (line && !line.startsWith('#')) sources.set(line, () => fetch(encodeURIComponent(line)));
    } catch { problems.push('decks.txt could not be loaded.'); }
    if (window.caches) {
      const c = await caches.open(IMPORTS);
      for (const req of await c.keys()) {
        const name = decodeURIComponent(new URL(req.url).pathname.split('/').pop());
        if (!req.url.startsWith(new URL('import/', document.baseURI).href)) continue;
        imports.push(name); sources.set(name, () => c.match(req));
      }
    }
    const read = await Promise.all([...sources].map(async ([name, open]) => {
      try {
        const res = await open();
        if (!res.ok) throw new Error('file not found on the website');
        return [name, await readXlsx(await res.arrayBuffer())];
      } catch (e) { return [name, null, e.message]; }
    }));
    for (const [name, rows, err] of read) rows ? toItems(name, rows) : problems.push(`${name}: ${err}`);
    const order = (a, b) => a.number.localeCompare(b.number, undefined, { numeric: true });
    cards.sort(order); questions.sort(order);
  }
  const ready = () => loading ??= loadDecks();

  const everything = () => [...cards, ...questions];
  const inScope = (list, s) => list.filter(i => i.section === s || i.number === s);
  function scope() {
    const s = store.get('scope'), items = everything();
    return s && inScope(items, s).length ? s : items[0]?.section;
  }
  const sectionName = s => cfg.sections[s] || everything().find(i => i.section === s && i.sectionName)?.sectionName || '';
  const procTitle = n => everything().find(i => i.number === n && i.title)?.title || '';
  const isProc = s => everything().some(i => i.number === s && i.section !== s);
  const scopeText = s => !s ? 'No study material yet' : isProc(s) ? [procTitle(s) || sectionName(s.split('-')[0]), s].filter(Boolean).join('\n') : [sectionName(s), `${s} (All)`].filter(Boolean).join('\n');

  // Cards hidden because they are memorized. Saved on this device.
  const cardKey = c => `${c.number}|${c.question}`;
  const hiddenSet = () => new Set(store.get('hidden', []));
  const setHidden = (c, on) => { const h = hiddenSet(); on ? h.add(cardKey(c)) : h.delete(cardKey(c)); store.set('hidden', [...h]); };
  const hiddenIn = s => { const h = hiddenSet(); return inScope(cards, s).filter(c => h.has(cardKey(c))); };
  const unhideAll = s => { const back = new Set(hiddenIn(s).map(cardKey)); store.set('hidden', [...hiddenSet()].filter(k => !back.has(k))); };

  // ---------- Login ----------
  function login(mode = 'start', message = '', token) {
    const msg = el('p', { class: 'msg', role: 'alert', hidden: !message }, message);
    const say = t => { msg.textContent = t; msg.hidden = !t; };
    let body;
    if (mode === 'start') {
      body = el('div', { class: 'stack' }, msg,
        el('button', { class: 'pill white', onclick: () => login('in') }, 'Sign In'),
        el('button', { class: 'pill line', onclick: () => login('up') }, 'Sign Up'));
    } else {
      const label = { in: 'Sign In', up: 'Sign Up', reset: 'Send reset email', fresh: 'Save new password' }[mode];
      const email = mode !== 'fresh' && el('input', { type: 'email', autocomplete: 'email', required: true, autocapitalize: 'none' });
      const pass = mode !== 'reset' && el('input', { type: 'password', required: true, minlength: mode === 'in' ? undefined : 8,
        autocomplete: mode === 'in' ? 'current-password' : 'new-password' });
      const submit = el('button', { class: 'pill white', type: 'submit' }, label);
      body = el('form', { class: 'stack', onsubmit: async e => {
        e.preventDefault(); say(''); submit.disabled = true;
        const addr = email ? email.value.trim().toLowerCase() : '';
        try {
          if (mode === 'in') await Auth.signIn(addr, pass.value);
          if (mode === 'up' && !await Auth.signUp(addr, pass.value)) return login('in', 'Check your email for a confirmation link, then sign in.');
          if (mode === 'reset') { await Auth.sendReset(addr); return login('in', 'If that email has an account, a reset link is on its way.'); }
          if (mode === 'fresh') await Auth.newPassword(token, pass.value);
          go('#home');
        } catch (err) { say(err.message); submit.disabled = false; }
      } }, msg,
        email && el('label', {}, 'Email', email),
        pass && el('label', {}, mode === 'in' ? 'Password' : 'Password (8 characters or more)', pass),
        submit,
        el('div', {},
          mode === 'in' && Auth.online && el('button', { type: 'button', class: 'textbtn', onclick: () => login('reset') }, 'Forgot password'),
          el('button', { type: 'button', class: 'textbtn', onclick: () => login('start') }, 'Back')));
    }
    show(el('section', { class: 'login' }, el('div', { class: 'login-in' },
      el('h1', {}, 'RankReady'), el('p', { class: 'tag' }, 'Flashcards & Practice Questions'), body)));
    app.querySelector('input')?.focus();
  }

  // ---------- Home ----------
  function home() {
    const q = cfg.quotes[Math.floor(Date.now() / 864e5) % cfg.quotes.length] || '';
    const quote = el('p', {}, q.split('**').map((t, i) => i % 2 ? el('strong', {}, t) : t));
    const open = () => menu();
    show(el('section', { class: 'home' },
      el('div', { class: 'home-top' },
        el('button', { class: 'burger', 'aria-label': 'Menu', onclick: open }, icon('menu', 28)),
        el('h1', { class: 'scope' }, el('button', { onclick: open }, scopeText(scope()))),
        el('div', { class: 'quote' }, quote, el('cite', {}, '-Rank Ready'))),
      el('div', { class: 'home-bar' },
        el('button', { class: 'start', onclick: () => go('#cards') }, cfg.startButton || 'Flashcards'))));
  }

  function menu(note = '') {
    document.querySelector('dialog')?.remove();
    const now = scope(), items = everything();
    const dlg = el('dialog', { 'aria-label': 'Menu', onclick: e => { if (e.target === dlg) dlg.close(); }, onclose: () => dlg.remove() });
    const pick = s => { store.set('scope', s); dlg.close(); home(); };
    const count = s => { const c = inScope(cards, s).length, q = inScope(questions, s).length;
      return [c && `${c} card${c > 1 ? 's' : ''}`, q && `${q} question${q > 1 ? 's' : ''}`].filter(Boolean).join(', '); };
    const row = (s, label) => el('button', { class: 'row', 'aria-current': String(s === now), onclick: () => pick(s) }, label, el('small', {}, count(s)));
    const refresh = async text => { loading = null; await ready(); home(); menu(text); };
    const file = el('input', { type: 'file', accept: '.xlsx', multiple: true, hidden: true, onchange: async () => {
      const c = await caches.open(IMPORTS), bad = []; let good = 0;
      for (const f of file.files) {
        try { await readXlsx(await f.arrayBuffer()); await c.put('import/' + encodeURIComponent(f.name), new Response(f)); good++; }
        catch { bad.push(f.name); }
      }
      refresh([good && `Added ${good} file${good > 1 ? 's' : ''} to this device.`, bad.length && `Couldn’t read ${bad.join(', ')}.`].filter(Boolean).join(' '));
    } });
    dlg.append(el('div', { class: 'menu' },
      el('header', {}, el('h2', {}, 'Choose what to study'), el('button', { class: 'x', 'aria-label': 'Close menu', onclick: () => dlg.close() }, icon('close'))),
      note && el('p', { class: 'note', role: 'status' }, note),
      [...new Set(items.map(i => i.section))].map(s => {
        const here = now === s || (now || '').split('-')[0] === s;
        const procs = [...new Set(items.filter(i => i.section === s && i.number !== s).map(i => i.number))];
        return el('details', { class: 'sec', open: here },
          el('summary', {}, el('span', {}, `${s} ${sectionName(s)}`.trim()), el('small', {}, `${procs.length} procedure${procs.length === 1 ? '' : 's'}`)),
          row(s, `${s} (All)`), procs.map(n => row(n, `${n} ${procTitle(n)}`.trim())));
      }),
      el('h3', {}, 'Settings'),
      el('label', { class: 'row' }, 'Shuffle', el('input', { type: 'checkbox', checked: store.get('shuffle', false), onchange: e => store.set('shuffle', e.target.checked) })),
      now && hiddenIn(now).length > 0 && el('button', { class: 'row', onclick: () => { unhideAll(now); menu('Hidden cards are back in the deck.'); } },
        `Bring back hidden cards in ${now}`, el('small', {}, `${hiddenIn(now).length} hidden`)),
      el('button', { class: 'row', onclick: () => file.click() }, 'Add Excel files on this device'), file,
      imports.map(n => el('div', { class: 'row' }, el('span', { class: 'note' }, n), el('button', { class: 'textbtn', 'aria-label': `Remove ${n}`, onclick: async () => {
        await (await caches.open(IMPORTS)).delete('import/' + encodeURIComponent(n)); refresh(`Removed ${n}.`);
      } }, 'Remove'))),
      problems.map(p => el('p', { class: 'note bad' }, p)),
      !matchMedia('(display-mode: standalone)').matches && !navigator.standalone &&
        el('p', { class: 'note' }, 'To install on iPhone: open this site in Safari, tap Share, then Add to Home Screen.'),
      el('h3', {}, 'Account'), el('p', { class: 'note' }, Auth.user()?.email || ''),
      el('button', { class: 'row', onclick: () => { Auth.signOut(); dlg.close(); go('#'); } }, 'Sign out')));
    document.body.append(dlg); dlg.showModal();
  }

  // ---------- Shared study pieces ----------
  let keys = null;
  addEventListener('keydown', e => { if (keys && !document.querySelector('dialog')) keys(e); });
  const backBtn = () => el('button', { class: 'back', 'aria-label': 'Back to home', onclick: () => go('#home') }, icon('back'));
  const finish = (title, text, ...buttons) => { keys = null; show(el('section', { class: 'study' }, el('div', { class: 'bar' }, backBtn()),
    el('div', { class: 'done' }, el('h1', {}, title), el('p', {}, text), buttons, el('button', { class: 'solid dark', onclick: () => go('#home') }, 'Back to home')))); };

  // ---------- Flashcards ----------
  function flashcards(restart) {
    const s = scope(), mixed = store.get('shuffle', false), posKey = 'pos-' + s;
    const off = hiddenSet(), all = inScope(cards, s);
    let deck = all.filter(c => !off.has(cardKey(c))); if (mixed) deck = shuffle(deck);
    const allHidden = () => finish('Every card is hidden', 'You’ve hidden all the cards in this deck. Bring them back to review again.',
      el('button', { class: 'solid', onclick: () => { unhideAll(s); flashcards(true); } }, 'Bring back hidden cards'));
    if (!deck.length && all.length) return allHidden();
    if (!deck.length) return finish('No flashcards here yet', 'Pick another procedure from the menu, or add an Excel file of cards.');
    let i = mixed || restart ? 0 : Math.min(store.get(posKey, 0), deck.length - 1), answer = false, busy = false, undo = null;
    const card = el('div', { class: 'card' });
    show(el('section', { class: 'study' }, card));

    function draw() {
      const c = deck[i], text = answer ? c.answer : c.question;
      const lines = text.split('\n').length, size = text.length < 30 && lines < 3 ? 's' : text.length < 130 && lines < 5 ? 'm' : 'l';
      const face = el('div', { class: 'face', onclick: () => { if (!swiped) flip(); } }, el('div', { class: size + (lines > 2 ? ' list' : ''), 'aria-live': 'polite' }, text));
      let x = null, y, swiped = false;
      face.addEventListener('touchstart', e => { swiped = false; x = e.touches[0].clientX; y = e.touches[0].clientY; }, { passive: true });
      face.addEventListener('touchend', e => {
        const dx = e.changedTouches[0].clientX - x, dy = e.changedTouches[0].clientY - y;
        if (Math.abs(dx) > 60 && Math.abs(dx) > Math.abs(dy) * 1.5) { swiped = true; move(dx < 0 ? 1 : -1); }
      });
      card.replaceChildren(...[
        el('div', { class: 'bar' },
          el('div', { class: 'lead' }, backBtn(), answer && el('span', { 'aria-label': `Card ${i + 1} of ${deck.length}` }, String(i + 1))),
          el('div', { class: 'title' }, !answer && [el('div', {}, c.number), c.title && el('div', { class: 'name' }, c.title)]),
          el('button', { class: 'hide', 'aria-label': 'Hide this card', onclick: hide }, 'Hide', el('span', {}, icon('eyeOff', 24)))),
        undo && el('p', { class: 'undo', role: 'status' }, 'Card hidden.', el('button', { class: 'textbtn', onclick: () => {
          setHidden(undo.card, false); deck.splice(undo.at, 0, undo.card); i = undo.at; undo = null; answer = false; draw(); } }, 'Undo')),
        face,
        el('div', { class: 'foot' }, el('button', { onclick: flip }, 'Flip'),
          el('button', { class: 'next', disabled: i === 0, onclick: () => move(-1) }, 'previous'), el('button', { class: 'next', onclick: () => move(1) }, 'next'))].filter(Boolean));
    }
    function hide() {
      if (busy) return;
      undo = { card: deck[i], at: i }; setHidden(deck[i], true); deck.splice(i, 1); answer = false;
      if (!deck.length) return allHidden();
      if (i >= deck.length) i = deck.length - 1;
      if (!mixed) store.set(posKey, i);
      draw();
    }
    async function flip() {
      if (busy) return; busy = true;
      const calm = matchMedia('(prefers-reduced-motion: reduce)').matches, t = a => `perspective(1200px) rotateY(${a}deg)`;
      if (!calm) await card.animate([{ transform: t(0) }, { transform: t(90) }], { duration: 130, easing: 'ease-in' }).finished;
      answer = !answer; draw();
      if (!calm) card.animate([{ transform: t(-90) }, { transform: t(0) }], { duration: 130, easing: 'ease-out' });
      busy = false;
    }
    function move(d) {
      if (busy || i + d < 0) return;
      if (i + d >= deck.length) { if (!mixed) store.set(posKey, 0);
        return finish('Deck finished', `You went through ${deck.length} card${deck.length > 1 ? 's' : ''}.`, el('button', { class: 'solid', onclick: () => flashcards(true) }, 'Go again')); }
      i += d; answer = false; undo = null; if (!mixed) store.set(posKey, i); draw();
    }
    keys = e => { if (e.key === 'ArrowRight') move(1); else if (e.key === 'ArrowLeft') move(-1);
      else if (e.key === ' ' && e.target.tagName !== 'BUTTON') { e.preventDefault(); flip(); } };
    draw();
  }

  // ---------- Questions ----------
  function quiz(only) {
    let deck = only || inScope(questions, scope()); if (store.get('shuffle', false)) deck = shuffle(deck);
    if (!deck.length) return finish('No questions here yet', 'Pick another procedure from the menu, or add an Excel file of questions.');
    let i = 0; const missed = [];
    function draw(chosen) {
      const q = deck[i], next = el('button', { class: 'next', disabled: !chosen, onclick: () => {
        if (++i < deck.length) return draw();
        finish(`${deck.length - missed.length} of ${deck.length} correct`, missed.length ? 'Go over the ones you missed while they’re fresh.' : 'You got every question right.',
          missed.length > 0 && el('button', { class: 'solid', onclick: () => quiz(missed) }, `Review ${missed.length} missed`),
          el('button', { class: 'solid', onclick: () => quiz(only) }, 'Go again'));
      } }, i + 1 < deck.length ? 'next' : 'finish');
      show(el('section', { class: 'study' },
        el('div', { class: 'bar' }, backBtn(), el('div', { class: 'title' }, el('div', {}, q.number), q.title && el('div', { class: 'name' }, q.title)),
          el('div', { class: 'title' }, `${i + 1} of ${deck.length}`)),
        el('div', { class: 'quiz' }, el('div', {}, el('h1', {}, q.question),
          q.options.map(o => {
            const state = !chosen ? '' : o.key === q.correct ? ' right' : o.key === chosen ? ' wrong' : '';
            return el('button', { class: 'opt' + state, disabled: !!chosen, onclick: () => { if (o.key !== q.correct) missed.push(q); draw(o.key); } },
              el('b', {}, o.key + '.'), el('span', {}, o.text), state && el('em', {}, state === ' right' ? 'Correct' : 'Your answer'));
          }),
          chosen && q.explanation && el('p', { class: 'why', role: 'status' }, q.explanation))),
        el('div', { class: 'foot' }, el('span'), next)));
    }
    keys = null; draw();
  }

  // ---------- Start ----------
  async function route() {
    keys = null; document.querySelector('dialog')?.close();
    const h = location.hash;
    const link = new URLSearchParams(h.slice(1));
    if (link.get('access_token') || link.get('error_description')) {   // links from Supabase emails
      history.replaceState(null, '', location.pathname);
      return link.get('type') === 'recovery' ? login('fresh', '', link.get('access_token'))
        : login('in', link.get('error_description') || 'Email confirmed. Sign in to start.');
    }
    if (!Auth.user()) return login();
    if (!cards.length && !questions.length) show(el('div', { class: 'center' }, 'Loading your cards…'));
    await ready();
    if (location.hash !== h) return;
    if (h === '#cards') flashcards(); else if (h === '#questions') quiz(); else home();
  }
  addEventListener('hashchange', route);
  route();
  if ('serviceWorker' in navigator) navigator.serviceWorker.register('sw.js').catch(() => {});
})();
