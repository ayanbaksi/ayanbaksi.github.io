import * as S from './shapes.js';
import { strum, level as audioLevel } from './audio.js';

const $ = (s, el = document) => el.querySelector(s);
const $$ = (s, el = document) => [...el.querySelectorAll(s)];
const FONT = '"Anybody Variable", sans-serif';

let toastTimer = 0;
export function toast(msg) {
  const t = $('.toast');
  t.textContent = msg;
  t.classList.add('is-on');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => t.classList.remove('is-on'), 2000);
}

export function setupInteractions({ world, N, small, reduced, scrollToId }) {
  const fine = matchMedia('(pointer: fine)').matches;
  const state = { mode: 'IDLE', modeUntil: 0 };
  const setMode = (m, ms = 0) => { state.mode = m; state.modeUntil = ms ? performance.now() + ms : 0; };

  // ---------- hover shapes ----------
  const cache = new Map();
  const width = small ? 3.6 : 5.2;
  const make = (key) => {
    if (cache.has(key)) return cache.get(key);
    let pts;
    if (key.startsWith('word:')) pts = S.word(N, key.slice(5).toUpperCase(), FONT, width);
    else if (key === 'detection') pts = S.detection(N);
    else if (key === 'player') pts = S.player(N);
    else if (key === 'galaxy') pts = S.galaxy(N);
    if (small && pts && !key.startsWith('word:')) for (let i = 0; i < pts.length; i++) pts[i] *= 0.72;
    cache.set(key, pts);
    return pts;
  };
  $$('.skills dd span').forEach((el) => { el.dataset.morph = `word:${el.textContent}`; el.tabIndex = 0; });

  let leaveTimer = 0, activeEl = null, touchTimer = 0;
  const show = (el) => {
    if (!world) return;
    clearTimeout(leaveTimer);
    if (activeEl === el) return;
    activeEl && activeEl.classList.remove('is-morph');
    activeEl = el;
    el.classList.add('is-morph');
    world.showAlt(make(el.dataset.morph));
    setMode('HOVER');
  };
  const hide = (el) => {
    clearTimeout(leaveTimer);
    leaveTimer = setTimeout(() => {
      if (activeEl !== el) return;
      el.classList.remove('is-morph');
      activeEl = null;
      world && world.showAlt(null);
      setMode('IDLE');
    }, 140);
  };
  const bind = (el) => {
    if (el.dataset.morphBound) return;
    el.dataset.morphBound = '1';
    el.addEventListener('pointerenter', (e) => { if (e.pointerType !== 'touch') show(el); });
    el.addEventListener('pointerleave', (e) => { if (e.pointerType !== 'touch') hide(el); });
    el.addEventListener('focus', () => show(el));
    el.addEventListener('blur', () => hide(el));
    el.addEventListener('click', (e) => {
      if (!(e.pointerType === 'touch' || !fine)) return;
      show(el);
      clearTimeout(touchTimer);
      touchTimer = setTimeout(() => hide(el), 3200);
    });
  };
  $$('[data-morph]').forEach(bind);
  // warm the cache in idle time so the first hover is instant
  const warm = [...new Set($$('[data-morph]').map((el) => el.dataset.morph))];
  const idle = window.requestIdleCallback || ((f) => setTimeout(f, 60));
  const step = () => { const k = warm.shift(); if (!k) return; make(k); idle(step); };
  idle(step);

  // ---------- hold, release, drag ----------
  const blocked = (t) => t.closest('a, button, input, .panel, .card, .cmdk, .pad, .bar, .rail, .contact-inner');
  let down = null, holdTimer = 0, holding = false;
  addEventListener('pointerdown', (e) => {
    if (!world || reduced || e.button > 0 || blocked(e.target)) return;
    down = { x: e.clientX, y: e.clientY, lastX: e.clientX, t: performance.now(), drag: false, type: e.pointerType };
    holdTimer = setTimeout(() => {
      if (!down || down.drag) return;
      holding = true;
      document.body.classList.add('is-holding');
      world.hold(true, e.clientX, e.clientY);
      setMode('HOLD');
    }, e.pointerType === 'touch' ? 320 : 160);
  });
  addEventListener('pointermove', (e) => {
    if (!down) return;
    if (holding) { world.hold(true, e.clientX, e.clientY); return; }
    const dx = e.clientX - down.lastX;
    if (!down.drag && Math.hypot(e.clientX - down.x, e.clientY - down.y) > 8) {
      down.drag = down.type !== 'touch';
      clearTimeout(holdTimer);
      if (down.type === 'touch') down = null;
      else setMode('SPIN', 900);
    }
    if (down && down.drag) { world.spinBy(dx * 0.012); down.lastX = e.clientX; }
  }, { passive: true });
  const end = (e, cancelled) => {
    clearTimeout(holdTimer);
    if (holding) {
      holding = false;
      document.body.classList.remove('is-holding');
      world.hold(false, e.clientX, e.clientY);
      setMode('BURST', 1200);
    } else if (down && !down.drag && !cancelled && performance.now() - down.t < 300) {
      world.shock(e.clientX, e.clientY);
      setMode('BURST', 1000);
    }
    down = null;
  };
  addEventListener('pointerup', (e) => end(e, false));
  addEventListener('pointercancel', (e) => end(e, true));
  addEventListener('contextmenu', (e) => { if (holding) e.preventDefault(); });

  // ---------- chord pad ----------
  let audioRaf = 0;
  const pump = () => {
    const l = audioLevel();
    world && world.audio(l);
    if (l > 0.01) audioRaf = requestAnimationFrame(pump);
    else { audioRaf = 0; if (state.mode === 'AUDIO') setMode('IDLE'); }
  };
  const play = (name, btn) => {
    if (!strum(name)) { toast('Sound is not available in this browser'); return; }
    setMode('AUDIO');
    if (btn) {
      btn.classList.remove('is-hit');
      void btn.offsetWidth;
      btn.classList.add('is-hit');
      setTimeout(() => btn.classList.remove('is-hit'), 300);
    }
    world && world.audio(1);
    if (!audioRaf) audioRaf = requestAnimationFrame(pump);
  };
  const padButtons = $$('.pad button');
  padButtons.forEach((b) => b.addEventListener('click', () => play(b.dataset.chord, b)));
  addEventListener('keydown', (e) => {
    if (e.target.closest('input, textarea') || e.metaKey || e.ctrlKey || e.altKey) return;
    const i = ['1', '2', '3', '4'].indexOf(e.key);
    if (i < 0) return;
    const sec = $('#music').getBoundingClientRect();
    if (sec.top < innerHeight && sec.bottom > 0) play(padButtons[i].dataset.chord, padButtons[i]);
  });

  // ---------- counters ----------
  const counterIO = new IntersectionObserver((entries) => entries.forEach((en) => {
    if (!en.isIntersecting) return;
    counterIO.unobserve(en.target);
    const el = en.target;
    const to = +el.dataset.count;
    const pre = el.dataset.prefix || '', suf = el.dataset.suffix || '';
    if (reduced) { el.textContent = pre + to + suf; return; }
    const t0 = performance.now();
    const tick = (now) => {
      const k = Math.min(1, (now - t0) / 1400);
      el.textContent = pre + Math.round(to * (1 - Math.pow(1 - k, 3))) + suf;
      if (k < 1) requestAnimationFrame(tick);
    };
    requestAnimationFrame(tick);
  }), { threshold: 0.6 });
  $$('[data-count]').forEach((el) => counterIO.observe(el));

  // ---------- panel tilt and glare ----------
  if (fine && !reduced) {
    $$('.panel').forEach((p) => {
      const g = document.createElement('i');
      g.className = 'glare';
      p.prepend(g);
      p.addEventListener('pointermove', (e) => {
        const r = p.getBoundingClientRect();
        const x = (e.clientX - r.left) / r.width, y = (e.clientY - r.top) / r.height;
        p.style.setProperty('--ry', `${(x - 0.5) * 5}deg`);
        p.style.setProperty('--rx', `${(0.5 - y) * 4}deg`);
        p.style.setProperty('--gx', `${x * 100}%`);
        p.style.setProperty('--gy', `${y * 100}%`);
      });
      p.addEventListener('pointerleave', () => { p.style.setProperty('--rx', '0deg'); p.style.setProperty('--ry', '0deg'); });
    });
  }

  // ---------- copy email ----------
  $$('[data-copy]').forEach((b) => b.addEventListener('click', async () => {
    try { await navigator.clipboard.writeText(b.dataset.copy); toast('Email copied'); }
    catch (e) { toast(b.dataset.copy); }
  }));

  // ---------- telemetry ----------
  const tele = { fps: $('[data-fps]'), pts: $('[data-pts]'), morph: $('[data-morph-pct]'), mode: $('[data-mode]') };
  tele.pts.textContent = N.toLocaleString('en-US');
  setInterval(() => {
    if (!world) return;
    const s = world.stats();
    if (state.modeUntil && performance.now() > state.modeUntil) setMode(activeEl ? 'HOVER' : 'IDLE');
    tele.fps.textContent = String(s.fps).padStart(2, '0');
    tele.morph.textContent = `${String(Math.round((s.alt > 0.02 ? s.alt : s.morph) * 100)).padStart(3, '0')}%`;
    tele.mode.textContent = state.mode;
  }, 250);

  // ---------- command palette ----------
  const dlg = $('#cmdk'), input = $('input', dlg), list = $('.cmdk-list', dlg);
  const go = (id) => () => scrollToId(id);
  const commands = [
    { k: 'about', d: 'Who I am', run: go('about') },
    { k: 'journey', d: 'From college to today', run: go('journey') },
    { k: 'projects', d: 'Things I built', run: go('projects') },
    { k: 'code', d: 'Live from GitHub', run: go('code') },
    { k: 'stack', d: 'Tools I use', run: go('skills') },
    { k: 'music', d: 'The chord pad', run: go('music') },
    { k: 'contact', d: 'Get in touch', run: go('contact') },
    { k: 'email', d: 'Copy my email address', run: () => $('[data-copy]').click() },
    { k: 'github', d: 'Open my GitHub', run: () => window.open('https://github.com/ayanbaksi', '_blank', 'noopener') },
    { k: 'linkedin', d: 'Open my LinkedIn', run: () => window.open('https://www.linkedin.com/in/ayan-baksi-318a14298/', '_blank', 'noopener') },
    { k: 'burst', d: 'Blow the particle field apart', run: () => { world && world.shock(innerWidth * 0.7, innerHeight / 2); setMode('BURST', 1200); } },
    { k: 'strum', d: 'Play an E minor chord', run: () => play('Em') },
    { k: 'top', d: 'Back to the start', run: () => scrollTo({ top: 0, behavior: reduced ? 'auto' : 'smooth' }) },
    ...$$('.card').filter((c) => $('.card-links a', c)).map((c) => { const a = $('.card-links a', c); return { k: $('h3', c).textContent.toLowerCase(), d: `Open the ${$('.card-meta', c).textContent.toLowerCase()} app`, run: () => window.open(a.href, '_blank', 'noopener') }; }),
    { k: 'terminal', d: 'Switch to a shell (try help)', keep: true, run: () => termOn() },
  ];
  let filtered = commands, sel = 0, lastFocus = null;
  const render = () => {
    const q = input.value.trim().toLowerCase();
    filtered = commands.filter((c) => !q || c.k.includes(q) || c.d.toLowerCase().includes(q));
    sel = Math.min(sel, Math.max(0, filtered.length - 1));
    list.innerHTML = '';
    filtered.forEach((c, i) => {
      const li = document.createElement('li');
      li.setAttribute('role', 'option');
      li.setAttribute('aria-selected', String(i === sel));
      li.innerHTML = `<b>${c.k}</b><span></span>`;
      li.querySelector('span').textContent = c.d;
      li.addEventListener('pointerdown', (e) => { e.preventDefault(); run(i); });
      list.append(li);
    });
    if (!filtered.length) list.innerHTML = '<li aria-disabled="true"><span>No command matches</span></li>';
  };
  const open = (asTerm) => {
    lastFocus = document.activeElement; dlg.hidden = false; input.value = ''; sel = 0;
    if (asTerm === true) termOn(); else { termOff(); render(); }
    input.focus();
  };
  const close = () => { dlg.hidden = true; lastFocus && lastFocus.focus && lastFocus.focus(); };

  // ---------- terminal mode ----------
  const box = $('.cmdk-box', dlg), out = $('.term-out', dlg), prompt = $('.cmdk-prompt', dlg), foot = $('.cmdk-foot', dlg);
  const PS = 'ayan@portfolio:~$';
  const defaultPh = input.placeholder, defaultFoot = foot.innerHTML;
  let term = false;
  const hist = [];
  let hi = 0;
  const print = (text, cls = '') => {
    const line = document.createElement('div');
    if (cls) line.className = cls;
    line.textContent = text;
    out.append(line);
    out.scrollTop = out.scrollHeight;
  };
  const termOn = () => {
    term = true;
    box.classList.add('is-term');
    prompt.textContent = PS;
    input.placeholder = 'Type help and press Enter';
    input.setAttribute('aria-label', 'Terminal command');
    foot.innerHTML = '<span>help for commands</span><span>↑ for history</span><span>exit to leave</span>';
    if (!out.childElementCount) {
      print('portfolio-sh 1.0, a tiny shell for this site.', 'dim');
      print('Type help to see what it can do.', 'dim');
    }
    input.value = '';
    input.focus();
  };
  const termOff = () => {
    term = false;
    box.classList.remove('is-term');
    prompt.textContent = 'ab://';
    input.placeholder = defaultPh;
    input.setAttribute('aria-label', 'Command');
    foot.innerHTML = defaultFoot;
  };
  const text = (sel) => ($(sel)?.textContent || '').replace(/\s+/g, ' ').trim();
  const SECTIONS = ['about', 'journey', 'projects', 'code', 'skills', 'music', 'contact'];
  const alias = { stack: 'skills', work: 'journey', home: 'top', '~': 'top', '..': 'top' };
  const exec = (raw) => {
    const line = raw.trim();
    print(`${PS} ${line}`, 'cmd');
    if (!line) return;
    hist.push(line); hi = hist.length;
    const [cmd, ...args] = line.split(/\s+/);
    const arg = (args[0] || '').toLowerCase();
    const leave = (fn) => setTimeout(() => { close(); fn(); }, 450);
    switch (cmd.toLowerCase()) {
      case 'help':
        [
          'whoami          who is this',
          'ls              list sections',
          'cd <section>    go to a section',
          'cat <file>      about, journey, stack, contact',
          'open <site>     github, linkedin',
          'email           copy my email address',
          'neofetch        system info, sort of',
          'burst, strum    make some noise',
          'date, clear, exit',
        ].forEach((l) => print(l));
        break;
      case 'whoami':
        print('Ayan Baksi. SDE II at Tese, Bangalore.');
        print('Full-stack: Next.js, Node.js and MongoDB, with Kubernetes underneath.');
        break;
      case 'ls':
        print(SECTIONS.map((x) => (x === 'skills' ? 'stack' : x)).join('   '));
        break;
      case 'cd': {
        const id = alias[arg] || arg;
        if (!id) { print('Usage: cd <section>. Try ls.', 'dim'); break; }
        if (id !== 'top' && !SECTIONS.includes(id)) { print(`cd: no such section: ${arg}`, 'err'); break; }
        print(`Going to ${id === 'skills' ? 'stack' : id}…`, 'dim');
        leave(() => (id === 'top' ? scrollTo({ top: 0, behavior: reduced ? 'auto' : 'smooth' }) : scrollToId(id)));
        break;
      }
      case 'cat':
        if (arg === 'about') { print(text('#about .lede')); print(text('#about .lede + p')); }
        else if (arg === 'journey' || arg === 'work') $$('#journey .stop').forEach((st) => print(`${st.querySelector('.when').textContent.padEnd(30)} ${st.querySelector('h3').childNodes[0].textContent.trim()}`));
        else if (arg === 'stack' || arg === 'skills') $$('.skills > div').forEach((d) => print(`${d.querySelector('dt').textContent.padEnd(16)} ${$$('dd span', d).map((x) => x.textContent).join(', ')}`));
        else if (arg === 'contact') { print('email     ayanbaksi2002@gmail.com'); print('github    github.com/ayanbaksi'); print('linkedin  linkedin.com/in/ayan-baksi-318a14298'); }
        else print(arg ? `cat: ${arg}: no such file` : 'Usage: cat <file>. Files: about, journey, stack, contact', arg ? 'err' : 'dim');
        break;
      case 'open':
        if (arg === 'github') { print('Opening GitHub…', 'dim'); window.open('https://github.com/ayanbaksi', '_blank', 'noopener'); }
        else if (arg === 'linkedin') { print('Opening LinkedIn…', 'dim'); window.open('https://www.linkedin.com/in/ayan-baksi-318a14298/', '_blank', 'noopener'); }
        else print('Usage: open github or open linkedin', 'dim');
        break;
      case 'email':
        $('[data-copy]').click();
        print('Copied ayanbaksi2002@gmail.com', 'dim');
        break;
      case 'neofetch': {
        const art = ['    _   ___  ', '   /_\\ | _ ) ', '  / _ \\| _ \\ ', ' /_/ \\_\\___/ '];
        const info = [
          'ayan@portfolio',
          `engine     three.js, ${N.toLocaleString('en-US')} particles`,
          `shapes     ${$$('[data-shape]').length} sections, each its own form`,
          'host       GitHub Pages',
          'location   Bangalore, India',
        ];
        info.forEach((l, i) => print(`${(art[i] || '             ')}  ${l}`, i === 0 ? 'hot' : ''));
        break;
      }
      case 'date':
        print(new Date().toLocaleString('en-IN', { timeZone: 'Asia/Kolkata', dateStyle: 'full', timeStyle: 'short' }) + ' in Bangalore');
        break;
      case 'burst':
        print('Boom.', 'dim');
        leave(() => { world && world.shock(innerWidth * 0.7, innerHeight / 2); setMode('BURST', 1200); });
        break;
      case 'strum':
        play('Em');
        print('E minor, open position.', 'dim');
        break;
      case 'clear':
        out.innerHTML = '';
        break;
      case 'exit':
      case 'q':
        out.innerHTML = '';
        termOff(); render();
        break;
      case 'sudo':
        if (args.join(' ').toLowerCase().startsWith('hire')) {
          print('[sudo] permission granted. Opening contact…', 'hot');
          leave(() => scrollToId('contact'));
        } else print('Nice try.', 'dim');
        break;
      default:
        print(`command not found: ${cmd}. Type help.`, 'err');
    }
  };
  const run = (i) => { const c = filtered[i]; if (!c) return; if (!c.keep) close(); c.run(); };
  $('.cmd-open').addEventListener('click', () => open());
  dlg.addEventListener('pointerdown', (e) => { if (e.target === dlg) close(); });
  input.addEventListener('input', () => { if (term) return; sel = 0; render(); });
  input.addEventListener('keydown', (e) => {
    if (term) {
      if (e.key === 'Enter') { exec(input.value); input.value = ''; e.preventDefault(); }
      else if (e.key === 'ArrowUp') { if (hi > 0) input.value = hist[--hi]; e.preventDefault(); }
      else if (e.key === 'ArrowDown') { hi = Math.min(hist.length, hi + 1); input.value = hist[hi] || ''; e.preventDefault(); }
      else if (e.key === 'Escape') close();
      else if (e.key === 'Tab') {
        e.preventDefault();
        const words = ['help', 'whoami', 'ls', 'cd', 'cat', 'open', 'email', 'neofetch', 'burst', 'strum', 'date', 'clear', 'exit', ...SECTIONS, 'stack', 'github', 'linkedin'];
        const parts = input.value.split(' '), last = parts.pop();
        const m = last && words.find((w) => w.startsWith(last.toLowerCase()));
        if (m) { parts.push(m); input.value = parts.join(' ') + (parts.length === 1 ? ' ' : ''); }
      }
      return;
    }
    if (e.key === 'ArrowDown') { sel = (sel + 1) % Math.max(1, filtered.length); render(); e.preventDefault(); }
    else if (e.key === 'ArrowUp') { sel = (sel - 1 + filtered.length) % Math.max(1, filtered.length); render(); e.preventDefault(); }
    else if (e.key === 'Enter') { run(sel); e.preventDefault(); }
    else if (e.key === 'Escape') close();
    else if (e.key === 'Tab') e.preventDefault();
  });
  addEventListener('keydown', (e) => {
    if ((e.key === 'k' && (e.metaKey || e.ctrlKey)) || (e.key === '/' && !e.target.closest('input, textarea'))) {
      e.preventDefault();
      dlg.hidden ? open() : close();
    } else if (e.key === '`' && !e.target.closest('input, textarea')) {
      e.preventDefault();
      dlg.hidden ? open(true) : close();
    }
  });
  return { bind };
}
