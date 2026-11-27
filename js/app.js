/* ==========================================================================
   THE CINEMA OF US — application engine
   All personal content comes from content/config.js. You shouldn't need to
   edit this file to change words, photos, videos or music.
   ========================================================================== */
(() => {
  'use strict';

  const CFG = window.CINEMA_CONFIG;
  if (!CFG || typeof CFG !== 'object') {
    const box = document.createElement('div');
    box.className = 'cfg-error';
    box.innerHTML = '<div><h1>The projector needs a moment</h1><p>There is a config problem: <b>content/config.js</b> is missing or has a typo (often a missing comma or quote). Open it, check the last thing you changed, save and refresh.</p></div>';
    document.body.appendChild(box);
    const l = document.getElementById('loader'); if (l) l.remove();
    return;
  }

  /* ------------------------------------------------------------ helpers */
  const $ = (s, r = document) => r.querySelector(s);
  const wait = ms => new Promise(r => setTimeout(r, ms));
  const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
  const REDUCED = !!(window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches);
  const PARAMS = new URLSearchParams(location.search);
  const P = CFG.people || {};
  const OPT = Object.assign({ mediaHints: true, locale: 'en-GB' }, CFG.options || {});
  const NUM_WORDS = ['One', 'Two', 'Three', 'Four', 'Five', 'Six', 'Seven', 'Eight', 'Nine', 'Ten', 'Eleven', 'Twelve'];

  function screeningDate() {
    const t = CFG.ticket || {};
    if (t.date) return t.date;
    try { return new Date().toLocaleDateString(OPT.locale, { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' }); }
    catch (e) { return new Date().toDateString(); }
  }
  function tpl(s) {
    if (s == null) return '';
    return String(s).replace(/\{(\w+)\}/g, (m, k) => {
      if (k === 'her') return P.her || '';
      if (k === 'me') return P.me || '';
      if (k === 'date') return screeningDate();
      return m;
    });
  }
  function h(tag, cls, text) {
    const n = document.createElement(tag);
    if (cls) n.className = cls;
    if (text != null) n.textContent = tpl(text);
    return n;
  }
  function setText(sel, text) { const n = $(sel); if (n) n.textContent = tpl(text); }
  function setBtn(sel, text) { const n = $(sel); if (!n) return; const s = n.querySelector('span'); (s || n).textContent = tpl(text); }
  const store = {
    get(k, d) { try { const v = localStorage.getItem('cinema-of-us:' + k); return v == null ? d : JSON.parse(v); } catch (e) { return d; } },
    set(k, v) { try { localStorage.setItem('cinema-of-us:' + k, JSON.stringify(v)); } catch (e) { /* storage unavailable */ } }
  };
  function hash(str) {
    let x = 2166136261;
    for (const c of String(str)) { x ^= c.codePointAt(0); x = Math.imul(x, 16777619); }
    return x >>> 0;
  }
  function loadImage(src) {
    return new Promise((res, rej) => {
      if (!src) return rej(new Error('no src'));
      const img = new Image();
      img.decoding = 'async';
      img.onload = () => res(img);
      img.onerror = () => rej(new Error('missing ' + src));
      img.src = src;
    });
  }

  /* ------------------------------------------------------------ fullscreen */
  const FS = {
    el: document.documentElement,
    get supported() { return !!(this.el.requestFullscreen || this.el.webkitRequestFullscreen); },
    get active() { return !!(document.fullscreenElement || document.webkitFullscreenElement); },
    enter() {
      try {
        const p = this.el.requestFullscreen ? this.el.requestFullscreen({ navigationUI: 'hide' }) : this.el.webkitRequestFullscreen && this.el.webkitRequestFullscreen();
        if (p && p.then) p.then(() => { try { screen.orientation && screen.orientation.lock && screen.orientation.lock('landscape').catch(() => {}); } catch (e) {} }).catch(() => {});
      } catch (e) { /* not allowed */ }
    },
    exit() { try { (document.exitFullscreen || document.webkitExitFullscreen || (() => {})).call(document); } catch (e) {} },
    toggle() { this.active ? this.exit() : this.enter(); }
  };

  /* ==========================================================================
     SOUND — music (files or generated score), voiceovers, effects, ducking
     ========================================================================== */
  const Sound = (() => {
    const A = Object.assign({ musicVolume: 0.75, voiceVolume: 1, videoVolume: 1, duckTo: 0.28, synthFallback: true, sfx: true }, CFG.audio || {});
    let ctx = null, master = null, sfxBus = null, noiseBuf = null;
    let muted = !!store.get('muted', false);
    let volume = clamp(Number(store.get('volume', 0.85)), 0, 1);
    if (!isFinite(volume)) volume = 0.85;
    let duck = 1, duckTarget = 1;
    const duckers = new Set();
    const tracks = [];            // music tracks, last non-dying is current
    const media = new Map();      // element -> 'voice' | 'video'
    const listeners = new Set();

    function ensure() {
      if (!ctx) {
        const AC = window.AudioContext || window.webkitAudioContext;
        if (!AC) return null;
        try { ctx = new AC(); } catch (e) { return null; }
        master = ctx.createGain(); master.gain.value = muted ? 0 : volume; master.connect(ctx.destination);
        sfxBus = ctx.createGain(); sfxBus.gain.value = 0.55; sfxBus.connect(master);
      }
      if (ctx.state === 'suspended') ctx.resume().catch(() => {});
      return ctx;
    }
    const mtof = m => 440 * Math.pow(2, (m - 69) / 12);
    function noise() {
      if (!noiseBuf) {
        const len = ctx.sampleRate * 2;
        noiseBuf = ctx.createBuffer(1, len, ctx.sampleRate);
        const d = noiseBuf.getChannelData(0);
        for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;
      }
      return noiseBuf;
    }

    /* Generated score: warm chord pad (+ soft arpeggio for the film) */
    function Pad(mood) {
      const c = ensure(); if (!c) return null;
      const out = c.createGain(); out.gain.value = 0; out.connect(master);
      const lp = c.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = mood === 'score' ? 2300 : 1500; lp.Q.value = 0.4;
      const delay = c.createDelay(2); delay.delayTime.value = 0.43;
      const fb = c.createGain(); fb.gain.value = 0.36;
      const wet = c.createGain(); wet.gain.value = 0.34;
      lp.connect(out); lp.connect(delay); delay.connect(fb); fb.connect(delay); delay.connect(wet); wet.connect(out);
      const CHORDS = [[41, 53, 57, 60, 64], [40, 52, 55, 60, 67], [38, 50, 57, 60, 65], [46, 53, 57, 62, 65]];
      const len = mood === 'score' ? 4.2 : 6.5;
      let idx = 0, timer = null, next = c.currentTime + 0.06, stopped = false;
      function chord(t, notes) {
        notes.forEach((m, j) => {
          const o = c.createOscillator(); o.type = j === 0 ? 'sine' : 'triangle';
          o.frequency.value = mtof(m); o.detune.value = (Math.random() - 0.5) * 9;
          const g = c.createGain(); const peak = j === 0 ? 0.15 : 0.06;
          g.gain.setValueAtTime(0, t);
          g.gain.linearRampToValueAtTime(peak, t + len * 0.35);
          g.gain.setValueAtTime(peak, t + len * 0.75);
          g.gain.linearRampToValueAtTime(0, t + len * 1.25);
          o.connect(g); g.connect(lp); o.start(t); o.stop(t + len * 1.3);
        });
        if (mood === 'score') {
          const arp = [notes[2] + 12, notes[3] + 12, notes[4] + 12, notes[3] + 12];
          for (let k = 0; k < 8; k++) {
            const tt = t + k * (len / 8);
            const o = c.createOscillator(); o.type = 'sine'; o.frequency.value = mtof(arp[k % 4]);
            const g = c.createGain();
            g.gain.setValueAtTime(0, tt); g.gain.linearRampToValueAtTime(0.04, tt + 0.02); g.gain.exponentialRampToValueAtTime(0.0008, tt + 1.7);
            o.connect(g); g.connect(lp); o.start(tt); o.stop(tt + 1.8);
          }
        }
      }
      function schedule() { if (stopped) return; while (next < c.currentTime + 1.5) { chord(next, CHORDS[idx % CHORDS.length]); idx++; next += len; } }
      return {
        out,
        start() { schedule(); timer = setInterval(schedule, 400); },
        suspend() { clearInterval(timer); timer = null; },
        resume() { if (!timer && !stopped) { next = Math.max(next, c.currentTime + 0.06); schedule(); timer = setInterval(schedule, 400); } },
        stop() { stopped = true; clearInterval(timer); setTimeout(() => { try { out.disconnect(); } catch (e) {} }, 5000); }
      };
    }

    function current() { for (let i = tracks.length - 1; i >= 0; i--) if (!tracks[i].dying) return tracks[i]; return null; }
    function apply(tr) {
      let lvl = A.musicVolume * duck * tr.fade * (tr.name === 'lobby' ? (A.lobbyVolume ?? 1) : 1);
      // soften the loop point: fade out over the last 2.5 s and back in over the first 1.5 s
      if (tr.el && isFinite(tr.el.duration) && tr.el.duration > 10) {
        const t = tr.el.currentTime, d = tr.el.duration;
        lvl *= clamp(Math.min((d - t) / 2.5, tr.looped ? t / 1.5 : 1), 0, 1);
        if (t < 1 && tr.lastT > d - 3) tr.looped = true;
        tr.lastT = t;
      }
      if (tr.el) { tr.el.volume = clamp((muted ? 0 : volume) * lvl, 0, 1); tr.el.muted = muted; }
      if (tr.pad && ctx) tr.pad.out.gain.setTargetAtTime(lvl, ctx.currentTime, 0.05);
    }
    function dispose(tr) {
      if (tr.el) { try { tr.el.pause(); tr.el.removeAttribute('src'); tr.el.load(); } catch (e) {} tr.el = null; }
      if (tr.pad) { tr.pad.stop(); tr.pad = null; }
    }
    setInterval(() => {
      duck += (duckTarget - duck) * 0.15; if (Math.abs(duck - duckTarget) < 0.002) duck = duckTarget;
      for (let i = tracks.length - 1; i >= 0; i--) {
        const tr = tracks[i];
        if (tr.fade !== tr.target) {
          const step = 0.05 / Math.max(0.05, tr.time);
          tr.fade = tr.fade < tr.target ? Math.min(tr.target, tr.fade + step) : Math.max(tr.target, tr.fade - step);
        }
        if (tr.dying && tr.fade <= 0) { dispose(tr); tracks.splice(i, 1); continue; }
        apply(tr);
      }
    }, 50);

    function playMusic(name, { fadeIn = 2.5, restart = false } = {}) {
      const cur = current();
      if (cur && cur.name === name && !restart) {
        cur.target = 1; cur.time = fadeIn;
        if (cur.paused) resumeMusic();
        return cur;
      }
      stopMusic(1.8);
      const src = name === 'score' ? A.soundtrack : A.lobby;
      const tr = { name, fade: 0, target: 1, time: fadeIn, dying: false, paused: false, kind: 'none' };
      tracks.push(tr);
      const fallback = () => {
        if (tr.dying || tr.pad) return;
        if (tr.el) { try { tr.el.pause(); tr.el.removeAttribute('src'); } catch (e) {} tr.el = null; }
        if (A.synthFallback !== false) { tr.pad = Pad(name); if (tr.pad) { tr.kind = 'synth'; tr.pad.start(); if (tr.paused) tr.pad.suspend(); } }
        emit();
      };
      if (src) {
        const el = new Audio();
        el.loop = true; el.preload = 'auto'; el.volume = 0; el.src = src;
        el.addEventListener('error', fallback, { once: true });
        el.addEventListener('playing', () => { tr.kind = 'file'; emit(); });
        tr.el = el;
        const p = el.play();
        if (p && p.catch) p.catch(err => { if (err && err.name === 'NotAllowedError') tr.blocked = true; else if (err && err.name !== 'AbortError') fallback(); });
      } else fallback();
      return tr;
    }
    function stopMusic(time = 1.8) { tracks.forEach(t => { t.dying = true; t.target = 0; t.time = time; }); }
    function pauseMusic() { const c = current(); if (!c || c.paused) return; c.paused = true; if (c.el) c.el.pause(); if (c.pad) c.pad.suspend(); c.savedTarget = c.target; c.target = 0; c.time = 0.4; }
    function resumeMusic() { const c = current(); if (!c || !c.paused) return; c.paused = false; if (c.el) c.el.play().catch(() => {}); if (c.pad) c.pad.resume(); c.target = c.savedTarget ?? 1; c.time = 0.8; }
    function setMusicLevel(level, time = 2) { const c = current(); if (c) { c.target = clamp(level, 0, 1); c.time = time; } }

    function updateDuck() { duckTarget = duckers.size ? A.duckTo : 1; }
    function duckOn(x) { duckers.add(x); updateDuck(); }
    function duckOff(x) { duckers.delete(x); updateDuck(); }

    function mediaVolume(kind) { return clamp((muted ? 0 : volume) * (kind === 'voice' ? A.voiceVolume : A.videoVolume), 0, 1); }
    function registerMedia(el, kind) { media.set(el, kind); el.volume = mediaVolume(kind); el.muted = el.muted || muted; }
    function unregisterMedia(el) { media.delete(el); duckOff(el); }
    function voice(src) {
      if (!src) return null;
      const el = new Audio(); el.preload = 'auto'; el.src = src;
      registerMedia(el, 'voice');
      el.addEventListener('playing', () => duckOn(el));
      el.addEventListener('pause', () => duckOff(el));
      el.addEventListener('ended', () => unregisterMedia(el));
      el.addEventListener('error', () => unregisterMedia(el));
      el.play().catch(() => {});
      return el;
    }
    function fadeOutVoice(el, ms = 900) {
      if (!el) return;
      const start = el.volume, t0 = performance.now();
      const step = () => {
        const k = 1 - (performance.now() - t0) / ms;
        if (k <= 0) { try { el.pause(); el.removeAttribute('src'); el.load(); } catch (e) {} unregisterMedia(el); return; }
        el.volume = clamp(start * k, 0, 1); requestAnimationFrame(step);
      };
      step();
    }

    function setMuted(m) {
      muted = !!m; store.set('muted', muted);
      if (master && ctx) master.gain.setTargetAtTime(muted ? 0 : volume, ctx.currentTime, 0.05);
      media.forEach((kind, el) => {
        el.volume = mediaVolume(kind);
        // video clips without their own sound stay muted
        if (kind === 'voice' || el.dataset.sound === '1') el.muted = muted;
      });
      tracks.forEach(apply); emit();
    }
    function setVolume(v) {
      volume = clamp(+v, 0, 1); store.set('volume', volume);
      if (volume > 0 && muted) { setMuted(false); return; }
      if (master && ctx) master.gain.setTargetAtTime(muted ? 0 : volume, ctx.currentTime, 0.05);
      media.forEach((kind, el) => { el.volume = mediaVolume(kind); });
      tracks.forEach(apply); emit();
    }
    function emit() { listeners.forEach(fn => { try { fn({ muted, volume }); } catch (e) {} }); }

    /* effects */
    function burst(t, dur, freq, gain, q = 1, type = 'bandpass') {
      const s = ctx.createBufferSource(); s.buffer = noise();
      const f = ctx.createBiquadFilter(); f.type = type; f.frequency.value = freq; f.Q.value = q;
      const g = ctx.createGain(); g.gain.setValueAtTime(gain, t); g.gain.exponentialRampToValueAtTime(0.001, t + dur);
      s.connect(f); f.connect(g); g.connect(sfxBus); s.start(t, Math.random()); s.stop(t + dur + 0.03);
    }
    function tone(t, freq, dur, gain, type = 'sine') {
      const o = ctx.createOscillator(); o.type = type; o.frequency.value = freq;
      const g = ctx.createGain(); g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(gain, t + 0.01); g.gain.exponentialRampToValueAtTime(0.0008, t + dur);
      o.connect(g); g.connect(sfxBus); o.start(t); o.stop(t + dur + 0.05);
    }
    function sfx(type) {
      if (A.sfx === false || muted) return;
      const c = ensure(); if (!c) return;
      const t = c.currentTime + 0.01;
      switch (type) {
        case 'projector':
          for (let i = 0; i < 40; i++) burst(t + i / 24, 0.022, 1700 + Math.random() * 500, 0.3 * (1 - i / 44), 1.4);
          tone(t, 55, 1.8, 0.05, 'sawtooth');
          break;
        case 'click': burst(t, 0.03, 2200, 0.45, 1.2); break;
        case 'pop': tone(t, 1000, 0.09, 0.22); break;
        case 'whoosh': {
          const s = c.createBufferSource(); s.buffer = noise();
          const f = c.createBiquadFilter(); f.type = 'bandpass'; f.Q.value = 0.8;
          f.frequency.setValueAtTime(260, t); f.frequency.exponentialRampToValueAtTime(2200, t + 1.6);
          const g = c.createGain(); g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(0.22, t + 0.7); g.gain.linearRampToValueAtTime(0, t + 2.6);
          s.connect(f); f.connect(g); g.connect(sfxBus); s.start(t); s.stop(t + 2.7);
          break;
        }
        case 'tear':
          for (let i = 0; i < 16; i++) burst(t + i * 0.022 + Math.random() * 0.01, 0.03, 2800 + Math.random() * 3200, 0.38, 2);
          burst(t + 0.38, 0.12, 1800, 0.25, 0.7);
          break;
        case 'chime':
          [84, 88, 91, 96].forEach((m, k) => tone(t + k * 0.11, mtof(m), 2.2, 0.045));
          break;
      }
    }

    // Retry anything the browser blocked until the first tap or key press
    const unlockAll = () => {
      ensure();
      tracks.forEach(tr => { if (tr.blocked && tr.el && !tr.paused) { tr.blocked = false; tr.el.play().catch(() => {}); } });
    };
    document.addEventListener('pointerdown', unlockAll, true);
    document.addEventListener('keydown', unlockAll, true);

    return {
      unlock: unlockAll, playMusic, stopMusic, pauseMusic, resumeMusic, setMusicLevel,
      voice, fadeOutVoice, registerMedia, unregisterMedia, duckOn, duckOff, sfx,
      setMuted, setVolume, toggleMute() { setMuted(!muted); },
      get muted() { return muted; }, get volume() { return volume; },
      get musicKind() { const c = current(); return c ? c.kind : 'none'; },
      get debug() { return { duck: +duck.toFixed(2), duckers: duckers.size, ctx: ctx && ctx.state, tracks: tracks.map(t => ({ name: t.name, kind: t.kind, fade: +t.fade.toFixed(2), dying: t.dying, paused: t.paused, volume: t.el ? +t.el.volume.toFixed(2) : null })) }; },
      onChange(fn) { listeners.add(fn); fn({ muted, volume }); }
    };
  })();

  /* sound controls (global dock + trailer bar) */
  function bindSoundUI() {
    const dock = $('#soundDock'), toggle = $('#soundToggle'), gVol = $('#globalVol');
    const tMute = $('#tMute'), tVol = $('#tVol');
    toggle.addEventListener('click', () => { Sound.unlock(); Sound.toggleMute(); });
    tMute.addEventListener('click', () => { Sound.unlock(); Sound.toggleMute(); });
    [gVol, tVol].forEach(v => v.addEventListener('input', () => Sound.setVolume(v.value)));
    Sound.onChange(({ muted, volume }) => {
      [dock, tMute].forEach(n => n.classList.toggle('is-muted', muted));
      toggle.setAttribute('aria-label', muted ? 'Turn sound on' : 'Mute sound');
      tMute.setAttribute('aria-label', muted ? 'Turn sound on' : 'Mute');
      [gVol, tVol].forEach(v => { v.value = muted ? 0 : volume; v.style.setProperty('--v', (muted ? 0 : volume * 100) + '%'); });
    });
  }

  /* ==========================================================================
     SCENES
     ========================================================================== */
  const SCENES = ['premiere', 'ticket', 'room', 'trailer', 'credits', 'finale'];
  const Scenes = {
    current: null, busy: false, hooks: {},
    on(name, enter, leave) { this.hooks[name] = { enter, leave }; },
    async go(name, { fade = 900, hold = 140 } = {}) {
      if (this.busy || !SCENES.includes(name)) return false;
      this.busy = true;
      const overlay = $('#fade');
      if (this.current) { overlay.style.transitionDuration = fade + 'ms'; overlay.classList.add('on'); await wait(fade); }
      const prev = this.current;
      if (prev) {
        const hk = this.hooks[prev];
        try { hk && hk.leave && hk.leave(); } catch (e) { console.error(e); }
        $('#scene-' + prev).classList.remove('active');
      }
      $('#scene-' + name).classList.add('active');
      this.current = name; document.body.dataset.scene = name;
      const hk = this.hooks[name];
      try { hk && hk.enter && hk.enter(); } catch (e) { console.error(e); }
      await wait(hold);
      overlay.classList.remove('on');
      this.busy = false;
      return true;
    }
  };

  /* drifting gold dust */
  function Dust(canvas, { density = 1 } = {}) {
    const g = canvas.getContext('2d');
    let w = 0, ht = 0, parts = [], raf = null, last = 0;
    const spawn = any => ({
      x: Math.random() * w, y: any ? Math.random() * ht : ht + 8,
      r: Math.random() < 0.08 ? Math.random() * 3 + 2.4 : Math.random() * 1.5 + 0.3,
      vx: (Math.random() - 0.5) * 0.12, vy: -(Math.random() * 0.17 + 0.035),
      a: Math.random() * 0.5 + 0.15, p: Math.random() * 6.28, s: Math.random() * 0.02 + 0.004
    });
    function resize() {
      const dpr = Math.min(2, window.devicePixelRatio || 1);
      w = canvas.clientWidth; ht = canvas.clientHeight;
      canvas.width = Math.max(1, w * dpr); canvas.height = Math.max(1, ht * dpr);
      g.setTransform(dpr, 0, 0, dpr, 0, 0);
      const n = Math.round(clamp(w * ht / 9000, 26, 170) * density * (REDUCED ? 0.3 : 1));
      parts = Array.from({ length: n }, () => spawn(true));
    }
    function frame(t) {
      const dt = Math.min(50, t - (last || t)); last = t;
      g.clearRect(0, 0, w, ht);
      for (const q of parts) {
        if (!REDUCED) { q.x += q.vx * dt * 0.06; q.y += q.vy * dt * 0.06; }
        q.p += q.s * dt * 0.06;
        if (q.y < -10 || q.x < -10 || q.x > w + 10) Object.assign(q, spawn(false));
        const a = q.a * (0.55 + 0.45 * Math.sin(q.p));
        if (q.r > 2) {
          const rg = g.createRadialGradient(q.x, q.y, 0, q.x, q.y, q.r * 2);
          rg.addColorStop(0, `rgba(243,223,174,${(a * 0.35).toFixed(3)})`); rg.addColorStop(1, 'rgba(243,223,174,0)');
          g.fillStyle = rg; g.beginPath(); g.arc(q.x, q.y, q.r * 2, 0, 6.283); g.fill();
        } else {
          g.fillStyle = `rgba(243,223,174,${a.toFixed(3)})`; g.beginPath(); g.arc(q.x, q.y, q.r, 0, 6.283); g.fill();
        }
      }
      raf = requestAnimationFrame(frame);
    }
    return {
      start() { if (raf) return; resize(); last = 0; raf = requestAnimationFrame(frame); window.addEventListener('resize', resize); },
      stop() { cancelAnimationFrame(raf); raf = null; window.removeEventListener('resize', resize); }
    };
  }

  /* split a title into animated letters (words kept together) */
  function splitTitle(node, text, base = 0.4, step = 0.065) {
    node.textContent = ''; node.setAttribute('aria-label', text);
    let i = 0;
    const words = text.split(' ');
    words.forEach((word, wi) => {
      const w = document.createElement('span'); w.className = 'word'; w.setAttribute('aria-hidden', 'true');
      for (const c of word) {
        const s = document.createElement('span'); s.className = 'ch'; s.textContent = c;
        s.style.setProperty('--d', (base + i++ * step).toFixed(2) + 's');
        w.appendChild(s);
      }
      node.appendChild(w);
      if (wi < words.length - 1) { node.appendChild(document.createTextNode(' ')); i++; }
    });
  }

  /* missing-media placeholder */
  const ICON_PHOTO = '<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="3" y="5" width="18" height="14" rx="1.5"/><circle cx="12" cy="12" r="3.4"/><path d="M8 5l1.4-2h5.2L16 5"/></svg>';
  const ICON_VIDEO = '<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="3" y="6" width="13" height="12" rx="1.5"/><path d="M16 10l5-3v10l-5-3z"/></svg>';
  function placeholder(src, kind, seedExtra = '') {
    const seed = hash((src || '') + '|' + seedExtra);
    const ph = h('div', 'ph');
    const pct = (n, lo, span) => (lo + ((seed >>> n) % span)) + '%';
    ph.style.setProperty('--x1', pct(0, 12, 40)); ph.style.setProperty('--y1', pct(5, 18, 50));
    ph.style.setProperty('--x2', pct(9, 50, 40)); ph.style.setProperty('--y2', pct(13, 40, 45));
    ph.style.setProperty('--x3', pct(17, 30, 40)); ph.style.setProperty('--y3', pct(21, 10, 30));
    ph.style.setProperty('--tone', ['#5a1222', '#45122e', '#4a2614', '#331830', '#5e1a1f'][seed % 5]);
    if (OPT.mediaHints) {
      const f = h('div', 'ph-frame');
      f.innerHTML = kind === 'video' ? ICON_VIDEO : ICON_PHOTO;
      f.appendChild(h('span', 'ph-kind', kind === 'video' ? 'Your video here' : 'Your photograph here'));
      f.appendChild(h('span', 'ph-hint', src ? src : 'Add a file path in content/config.js'));
      ph.appendChild(f);
    }
    return ph;
  }

  /* ==========================================================================
     SCENE 1 — THE PREMIERE
     ========================================================================== */
  function initPremiere() {
    const c = CFG.premiere || {};
    const acc = CFG.access || {};
    setText('#premEyebrow', c.eyebrow ?? (CFG.site || {}).tagline);
    splitTitle($('#premTitle'), tpl(c.title || 'The Cinema of Us'));
    setText('#premSub', c.subtitle || 'A Private Screening');
    setText('#premExcl', c.exclusive || 'Exclusively for');
    setText('#premName', c.guest || '{her}');
    setBtn('#enterBtn', c.button || 'Enter the Cinema');
    setText('#premNote', c.note || '');
    document.title = tpl((CFG.site || {}).title || 'The Cinema of Us');

    const code = String(acc.passcode || '').trim();
    const norm = s => String(s).toLowerCase().replace(/\s+/g, '');
    if (code) {
      $('#passWrap').hidden = false;
      setText('#passPrompt', acc.prompt || 'Present your invitation code');
      setText('#passHint', acc.hint || '');
    }
    const dust = Dust($('#premDust'));
    Scenes.on('premiere', () => dust.start(), () => dust.stop());

    let entering = false;
    $('#premForm').addEventListener('submit', e => {
      e.preventDefault();
      if (entering) return;
      Sound.unlock();
      if (code) {
        const input = $('#passInput');
        if (norm(input.value) !== norm(code)) {
          setText('#passErr', acc.error || 'That code is not on the guest list.');
          const w = $('#passWrap'); w.classList.remove('shake'); void w.offsetWidth; w.classList.add('shake');
          Sound.sfx('click');
          return;
        }
      }
      entering = true;
      Sound.sfx('projector');
      Sound.playMusic('lobby', { fadeIn: 3 });
      Scenes.go('ticket', { fade: 1200 }).then(() => { entering = false; });
    });
  }

  /* ==========================================================================
     SCENE 2 — THE PERSONAL TICKET
     ========================================================================== */
  function ticketNumber() {
    const t = CFG.ticket || {};
    if (t.ticketNumber && t.ticketNumber !== 'auto') return tpl(t.ticketNumber);
    const n = hash((P.her || '') + '|' + (P.me || '') + '|' + screeningDate());
    return 'SOU-' + String(n % 1000000).padStart(6, '0');
  }
  function drawBarcode(svg, text) {
    let bits = '101';
    for (const c of text) bits += c.charCodeAt(0).toString(2).padStart(8, '0');
    bits += '101';
    let x = 0, rects = '';
    for (const b of bits) {
      const w = b === '1' ? 2 : 1;
      rects += `<rect x="${x}" y="0" width="${w}" height="40" fill="currentColor"/>`;
      x += w + 1;
    }
    svg.setAttribute('viewBox', `0 0 ${x} 40`);
    svg.innerHTML = rects;
  }
  function initTicket() {
    const t = CFG.ticket || {};
    setText('#tkBrand', t.brand || 'The Cinema of Us');
    setText('#tkAdmit', t.admit || 'Admit One');
    setText('#tkPresents', t.presents || 'A private screening of');
    setText('#tkFilm', t.film || 'The Story of Us');
    setText('#tkGuestLabel', t.guestLabel || 'Guest of honour');
    setText('#tkGuest', t.guest || '{her}');
    setText('#tkDate', screeningDate());
    setText('#tkTime', t.time || '');
    setText('#tkScreen', t.screen || '');
    setText('#tkLocation', t.location || '');
    setText('#tkMessage', t.message || '');
    setText('#tkCert', t.certificate || '');
    setText('#tkStubAdmit', t.admit || 'Admit One');
    setText('#tkStubName', t.guest || '{her}');
    setText('#tkRow', t.row || '');
    setText('#tkSeat', t.seat || '');
    const no = ticketNumber();
    setText('#tkNo', 'No. ' + no);
    drawBarcode($('#tkBarcode'), no);
    setBtn('#claimBtn', t.button || 'Claim Your Seat');

    const scene = $('#scene-ticket'), tk = $('#ticket');
    scene.addEventListener('pointermove', e => {
      if (e.pointerType !== 'mouse' || REDUCED || tk.classList.contains('torn')) return;
      const r = tk.getBoundingClientRect();
      const x = clamp((e.clientX - r.left) / r.width - 0.5, -0.7, 0.7), y = clamp((e.clientY - r.top) / r.height - 0.5, -0.7, 0.7);
      tk.style.setProperty('--ry', (x * 10).toFixed(2) + 'deg');
      tk.style.setProperty('--rx', (-y * 8).toFixed(2) + 'deg');
    });
    scene.addEventListener('pointerleave', () => { tk.style.setProperty('--ry', '0deg'); tk.style.setProperty('--rx', '0deg'); });

    let chimeTimer = null, claiming = false;
    Scenes.on('ticket', () => {
      tk.classList.remove('torn'); claiming = false; $('#claimBtn').disabled = false;
      scene.scrollTop = 0;
      chimeTimer = setTimeout(() => Sound.sfx('chime'), 900);
    }, () => clearTimeout(chimeTimer));

    $('#claimBtn').addEventListener('click', async () => {
      if (claiming) return;
      claiming = true; $('#claimBtn').disabled = true;
      Sound.unlock(); Sound.sfx('tear');
      tk.style.setProperty('--ry', '0deg'); tk.style.setProperty('--rx', '0deg');
      tk.classList.add('torn');
      await wait(1250);
      await Scenes.go('room', { fade: 1100 });
    });
  }

  /* ==========================================================================
     SCENE 3 — THE CINEMA ROOM
     ========================================================================== */
  function initRoom() {
    const c = CFG.room || {};
    const room = $('#room');
    setText('#rmWaiting', c.waiting || 'Please take your seat');
    setText('#rmEyebrow', c.eyebrow || "Tonight's Feature Presentation");
    setText('#rmTitle', c.title || 'The Story of Us');
    setText('#rmDesc', c.description || '');
    setBtn('#playBtn', c.button || 'Play Film');

    // seats: back row → front row
    const seats = $('#seats');
    [{ n: 11, k: 0.78 }, { n: 11, k: 1 }, { n: 13, k: 1.3 }].forEach((r, ri) => {
      const row = h('div', 'seat-row'); row.style.setProperty('--k', r.k);
      for (let i = 0; i < r.n; i++) {
        const s = h('span', 'seat');
        if (ri === 1 && i === Math.floor(r.n / 2)) {
          s.classList.add('reserved');
          s.appendChild(h('span', 'seat-tag', c.reservedLabel || 'Reserved · {her}'));
        }
        row.appendChild(s);
      }
      seats.appendChild(row);
    });

    const dust = Dust($('#roomDust'), { density: 0.7 });
    const timers = [];
    let starting = false;
    const later = (ms, fn) => timers.push(setTimeout(fn, ms));
    const phase = p => { room.dataset.phase = p; };

    Scenes.on('room', () => {
      starting = false;
      room.className = 'room'; room.style.removeProperty('--zs'); room.style.transformOrigin = '';
      phase('wait');
      dust.start();
      Sound.playMusic('lobby', { fadeIn: 3 });
      later(900, () => { room.classList.add('open'); Sound.sfx('whoosh'); });
      later(2600, () => { room.classList.add('lit'); phase('feature'); });
    }, () => { timers.splice(0).forEach(clearTimeout); dust.stop(); });

    async function countdown(from) {
      const num = $('#leaderNum'), sweep = $('#leaderSweep');
      for (let i = from; i >= 1; i--) {
        num.textContent = i;
        Sound.sfx('click');
        if (i === 2) Sound.sfx('pop');
        if (sweep.animate) sweep.animate([{ strokeDashoffset: 301.6 }, { strokeDashoffset: 0 }], { duration: 1000, easing: 'linear' });
        await wait(1000);
      }
    }

    $('#playBtn').addEventListener('click', async () => {
      if (starting) return;
      starting = true;
      Sound.unlock();
      if ((CFG.trailer || {}).autoFullscreen !== false && FS.supported && !FS.active) FS.enter();
      Sound.stopMusic(2.2);
      room.classList.add('projecting');
      phase('countdown');
      Sound.sfx('projector');
      await countdown(clamp(parseInt(c.countdownFrom, 10) || 5, 3, 9));
      // fly into the screen
      const sr = $('#screen').getBoundingClientRect(), rr = room.getBoundingClientRect();
      room.style.transformOrigin = `${sr.left + sr.width / 2 - rr.left}px ${sr.top + sr.height / 2 - rr.top}px`;
      room.style.setProperty('--zs', Math.max(rr.width / sr.width, rr.height / sr.height) * 1.15);
      room.classList.add('flash', 'zoom');
      Sound.playMusic('score', { fadeIn: 3.5, restart: true });
      await wait(1100);
      await Scenes.go('trailer', { fade: 500, hold: 60 });
    });
  }

  /* ==========================================================================
     SCENE 4 — THE TRAILER
     ========================================================================== */
  const Trailer = (() => {
    const T = Object.assign({ defaultShotDuration: 5.5, defaultCardDuration: 4.5, chapterCardDuration: 5.2, crossfade: 1.3, blackDuration: 1.4, letterbox: true }, CFG.trailer || {});
    const scene = $('#scene-trailer'), stage = $('#stage'), ui = $('#tUi');
    const MOTION_CYCLE = ['zoom-in', 'pan-left', 'zoom-out', 'pan-right', 'pan-up'];
    const MOTIONS = {
      'zoom-in':   [{ transform: 'scale(1.02) translate(0,0)' }, { transform: 'scale(1.15) translate(-1%,-1%)' }],
      'zoom-out':  [{ transform: 'scale(1.17) translate(1%,0)' }, { transform: 'scale(1.03) translate(0,0)' }],
      'pan-left':  [{ transform: 'scale(1.13) translate(3%,0)' }, { transform: 'scale(1.13) translate(-3%,0)' }],
      'pan-right': [{ transform: 'scale(1.13) translate(-3%,0)' }, { transform: 'scale(1.13) translate(3%,0)' }],
      'pan-up':    [{ transform: 'scale(1.15) translate(0,3%)' }, { transform: 'scale(1.15) translate(0,-3%)' }],
      'still':     [{ transform: 'scale(1.03)' }, { transform: 'scale(1.05)' }]
    };
    let segs = [], chapters = [], starts = [], total = 0;
    let idx = -1, t = 0, playing = false, waitingLoad = false, waitingVideo = false, cur = null, token = 0;
    let raf = null, last = 0, voiceEl = null, voiceChapter = -99, idleTimer = null, finished = false, bufTimer = null, lastUiUpdate = 0;

    function build() {
      segs = []; chapters = [];
      const push = s => { segs.push(s); return s; };
      (T.intro || []).forEach(s => push(Object.assign({}, s, { kind: s.type || 'card', chapter: -1 })));
      (T.chapters || []).forEach((ch, ci) => {
        if (segs.length) push({ kind: 'black', duration: T.blackDuration, chapter: ci });
        chapters.push({ index: segs.length, ch, ci });
        push({ kind: 'chapter', ch, ci, duration: ch.cardDuration ?? T.chapterCardDuration, chapter: ci });
        (ch.shots || []).forEach(s => push(Object.assign({}, s, { kind: s.type || 'photo', chapter: ci, motionAuto: MOTION_CYCLE[segs.length % MOTION_CYCLE.length] })));
      });
      if ((T.outro || []).length) {
        push({ kind: 'black', duration: T.blackDuration, chapter: -2 });
        T.outro.forEach(s => push(Object.assign({}, s, { kind: s.type || 'card', chapter: -2 })));
      }
      segs.forEach(s => {
        if (s.kind === 'video' && s.duration == null) s.autoDuration = true;
        if (s.duration == null) s.duration = s.kind === 'video' ? 8 : (s.kind === 'card' || s.kind === 'title') ? T.defaultCardDuration : T.defaultShotDuration;
        s.duration = Math.max(1, Number(s.duration) || T.defaultShotDuration);
      });
      recalc(); buildMarks();
    }
    function recalc() { starts = []; total = 0; segs.forEach(s => { starts.push(total); total += s.duration; }); }
    function buildMarks() {
      const marks = $('#tMarks'); marks.innerHTML = '';
      chapters.forEach(c => {
        const b = document.createElement('button');
        b.type = 'button'; b.className = 't-mark';
        b.dataset.title = tpl(c.ch.title); b.setAttribute('aria-label', 'Jump to ' + tpl(c.ch.title));
        b.addEventListener('click', e => { e.stopPropagation(); show(c.index); poke(); });
        marks.appendChild(b); c.mark = b;
      });
      positionMarks();
    }
    function positionMarks() { chapters.forEach(c => { if (c.mark) c.mark.style.left = (total ? starts[c.index] / total * 100 : 0) + '%'; }); }

    /* ---- media builders */
    function mediaImage(container, src, s, seedExtra) {
      const kb = h('div', 'kb'); container.appendChild(kb);
      if (!src) { kb.appendChild(placeholder('', 'photo', seedExtra)); return Promise.resolve(kb); }
      return loadImage(src).then(img => {
        const viewport = innerWidth / Math.max(1, innerHeight);
        const ratio = img.naturalWidth / Math.max(1, img.naturalHeight);
        const fit = s.fit || 'auto';
        const contain = fit === 'contain' || (fit === 'auto' && container.classList.contains('media') && (viewport / ratio > 1.55 || ratio / viewport > 1.9));
        img.className = 'main'; img.alt = tpl(s.caption || ''); img.style.objectPosition = s.focus || 'center';
        if (contain) {
          container.classList.add('contain');
          const bd = new Image(); bd.className = 'backdrop'; bd.alt = ''; bd.src = src; kb.appendChild(bd);
        }
        kb.appendChild(img);
        return kb;
      }, () => { kb.appendChild(placeholder(src, 'photo', seedExtra)); return kb; });
    }

    function render(s, i) {
      const node = h('div', 'seg seg-' + s.kind);
      node.style.setProperty('--fade', (s.fade ?? (s.kind === 'black' ? 1.1 : T.crossfade)) + 's');
      const r = {
        node, anims: [], media: [], ready: Promise.resolve(), start() {},
        destroy() {
          r.anims.forEach(a => { try { a.cancel(); } catch (e) {} });
          r.media.forEach(m => { try { m.pause(); Sound.unregisterMedia(m); m.removeAttribute('src'); m.load(); } catch (e) {} });
          node.remove();
        }
      };
      const anim = (el, kf, opts) => {
        if (!el || !el.animate) return null;
        const a = el.animate(kf, Object.assign({ fill: 'both', easing: 'cubic-bezier(.22,.61,.36,1)' }, opts));
        if (!playing) a.pause();
        r.anims.push(a); return a;
      };
      const motion = (el, d) => {
        if (!el) return;
        const m = REDUCED ? 'still' : (s.motion || s.motionAuto);
        anim(el, MOTIONS[m] || MOTIONS['zoom-in'], { duration: d + T.crossfade * 1000 + 400, easing: 'cubic-bezier(.45,.05,.55,.95)' });
      };
      let cap = null;
      if (s.caption) { cap = h('p', 'cap', s.caption); }
      const capAnim = d => {
        if (!cap) return;
        const a = Math.min(0.2, 700 / d), b = Math.min(0.4, 1900 / d), c = Math.max(b + 0.01, (d - 900) / d);
        anim(cap, [
          { opacity: 0, transform: 'translate(-50%,12px)', offset: 0 },
          { opacity: 0, transform: 'translate(-50%,12px)', offset: a },
          { opacity: 1, transform: 'translate(-50%,0)', offset: b },
          { opacity: 1, transform: 'translate(-50%,0)', offset: c },
          { opacity: 0, transform: 'translate(-50%,-6px)', offset: 1 }
        ], { duration: d, easing: 'ease-in-out' });
      };
      const grade = () => node.appendChild(h('div', 'grade'));

      if (s.kind === 'chapter') {
        const ch = s.ch, box = h('div', 'ch-box');
        const num = h('div', 'ch-num', ch.label || ('Chapter ' + (NUM_WORDS[s.ci] || s.ci + 1)));
        const rule = h('div', 'ch-rule'), title = h('h2', 'ch-title', ch.title), sub = h('p', 'ch-sub', ch.subtitle || '');
        box.append(num, rule, title, sub); node.appendChild(box);
        r.start = d => {
          anim(num, [{ opacity: 0, letterSpacing: '.95em' }, { opacity: 1, letterSpacing: '.6em' }], { duration: 1800, delay: 300 });
          anim(rule, [{ transform: 'scaleX(0)' }, { transform: 'scaleX(1)' }], { duration: 1500, delay: 700 });
          anim(title, [{ opacity: 0, transform: 'scale(1.07)', filter: 'blur(12px)' }, { opacity: 1, transform: 'scale(1)', filter: 'blur(0px)' }], { duration: 2300, delay: 900 });
          anim(sub, [{ opacity: 0, transform: 'translateY(10px)' }, { opacity: 1, transform: 'none' }], { duration: 1700, delay: 1900 });
          anim(box, [{ transform: 'scale(1)' }, { transform: 'scale(1.04)' }], { duration: d + 1500, easing: 'linear' });
        };
      } else if (s.kind === 'card' || s.kind === 'title') {
        const style = s.style || (s.kind === 'title' ? 'title' : 'quote');
        const box = h('div', 'card-box card-' + style);
        const parts = (s.lines || [s.text || '']).map(l => { const n = h('p', 'card-line', l); box.appendChild(n); return n; });
        if (s.subline) { const n = h('p', 'card-sub', s.subline); box.appendChild(n); parts.push(n); }
        node.appendChild(box);
        r.start = d => {
          const gap = Math.max(300, Math.min(950, (d - 2200) / Math.max(1, parts.length)));
          parts.forEach((n, k) => anim(n, [{ opacity: 0, transform: 'translateY(14px)', filter: 'blur(8px)' }, { opacity: 1, transform: 'none', filter: 'blur(0px)' }], { duration: style === 'title' ? 2600 : 1600, delay: 350 + k * gap }));
          anim(box, [{ transform: 'scale(1)' }, { transform: 'scale(1.045)' }], { duration: d + 1500, easing: 'linear' });
        };
      } else if (s.kind === 'photo') {
        const m = h('div', 'media'); node.appendChild(m); grade(); if (cap) node.appendChild(cap);
        let kb = null;
        r.ready = mediaImage(m, s.src, s, 'c' + s.chapter + '-' + i).then(k => { kb = k; });
        r.start = d => { motion(kb, d); capAnim(d); };
      } else if (s.kind === 'pair') {
        const grid = h('div', 'pair'); node.appendChild(grid); grade(); if (cap) node.appendChild(cap);
        const srcs = (s.srcs && s.srcs.length) ? s.srcs.slice(0, 3) : ['', ''];
        grid.style.setProperty('--n', srcs.length);
        const cells = [];
        r.ready = Promise.all(srcs.map((src, k) => {
          const cell = h('div', 'pair-cell'); grid.appendChild(cell);
          return mediaImage(cell, src, Object.assign({}, s, { fit: 'cover' }), 'p' + i + '-' + k).then(kb => cells.push({ cell, kb, k }));
        }));
        r.start = d => {
          cells.sort((a, b) => a.k - b.k).forEach(({ cell, kb, k }) => {
            anim(cell, [{ opacity: 0, transform: 'translateY(22px)' }, { opacity: 1, transform: 'none' }], { duration: 1400, delay: 200 + k * 500 });
            anim(kb, MOTIONS[k % 2 ? 'zoom-out' : 'zoom-in'], { duration: d + 1800, easing: 'linear' });
          });
          capAnim(d);
        };
      } else if (s.kind === 'video') {
        const m = h('div', 'media'); node.appendChild(m); grade(); if (cap) node.appendChild(cap);
        const kb = h('div', 'kb'); m.appendChild(kb);
        let v = null;
        if (!s.src) kb.appendChild(placeholder('', 'video', 'v' + i));
        else {
          v = document.createElement('video');
          v.className = 'main'; v.playsInline = true; v.setAttribute('playsinline', ''); v.setAttribute('webkit-playsinline', '');
          v.preload = 'auto'; v.muted = !s.sound; v.dataset.sound = s.sound ? '1' : '0';
          if (s.poster) v.poster = s.poster;
          v.style.objectPosition = s.focus || 'center';
          if (s.fit === 'contain') m.classList.add('contain');
          kb.appendChild(v); r.media.push(v);
          if (s.sound) Sound.registerMedia(v, 'video');
          r.ready = new Promise(res => {
            let done = false, metaTimer = null;
            const finish = () => { if (done) return; done = true; clearTimeout(metaTimer); res(); };
            const ok = () => {
              const st = +s.start || 0;
              if (st) { try { v.currentTime = st; } catch (e) {} }
              if (s.autoDuration && isFinite(v.duration) && v.duration > 0) { s.duration = clamp(v.duration - st, 2, T.maxVideoDuration ?? 15); recalc(); positionMarks(); }
              finish();
            };
            v.addEventListener('loadeddata', ok, { once: true });
            v.addEventListener('loadedmetadata', () => { metaTimer = setTimeout(ok, 1500); }, { once: true });
            v.addEventListener('error', () => {
              if (done) return;
              Sound.unregisterMedia(v); v.remove(); r.media = []; v = null;
              kb.appendChild(placeholder(s.src, 'video', 'v' + i)); finish();
            }, { once: true });
            v.src = s.src;
          });
        }
        r.start = d => {
          if (v) {
            v.addEventListener('waiting', () => setVideoWaiting(true));
            v.addEventListener('playing', () => setVideoWaiting(false));
            v.addEventListener('ended', () => setVideoWaiting(false));
            if (s.sound) { v.addEventListener('playing', () => Sound.duckOn(v)); v.addEventListener('pause', () => Sound.duckOff(v)); v.addEventListener('ended', () => Sound.duckOff(v)); }
            if (playing) v.play().catch(() => { v.muted = true; v.play().catch(() => {}); });
          }
          anim(kb, [{ transform: 'scale(1.02)' }, { transform: 'scale(1.07)' }], { duration: d + T.crossfade * 1000, easing: 'linear' });
          capAnim(d);
        };
      }
      return r;
    }

    function pauseSeg(r) { r.anims.forEach(a => { try { a.pause(); } catch (e) {} }); r.media.forEach(m => { try { m.pause(); } catch (e) {} }); }
    function resumeSeg(r) {
      r.anims.forEach(a => { try { if (a.playState !== 'finished') a.play(); } catch (e) {} });
      r.media.forEach(m => { if (!m.ended) m.play().catch(() => { m.muted = true; m.play().catch(() => {}); }); });
    }

    function setBuffering() {
      clearTimeout(bufTimer);
      const on = waitingLoad || waitingVideo;
      if (on) bufTimer = setTimeout(() => $('#buffering').classList.add('on'), 700);
      else $('#buffering').classList.remove('on');
    }
    function setVideoWaiting(v) { waitingVideo = v; setBuffering(); }

    function preloadAhead(i) {
      for (let k = i + 1; k <= i + 3 && k < segs.length; k++) {
        const s = segs[k];
        const list = s.kind === 'photo' ? [s.src] : s.kind === 'pair' ? (s.srcs || []) : [];
        list.forEach(src => { if (src) { const im = new Image(); im.decoding = 'async'; im.src = src; } });
      }
    }

    async function show(i) {
      if (i < 0) i = 0;
      if (i >= segs.length) return finish();
      const my = ++token;
      const s = segs[i];
      idx = i; t = 0;
      waitingLoad = true; waitingVideo = false; setBuffering();
      const r = render(s, i);
      stage.appendChild(r.node);
      await Promise.race([r.ready, wait(T.loadTimeout ?? 7000)]);
      if (my !== token) { r.destroy(); return; }
      waitingLoad = false; setBuffering();
      const prev = cur; cur = r;
      void r.node.offsetWidth;
      r.node.classList.add('in');
      r.start(s.duration * 1000);
      if (!playing) pauseSeg(r);
      if (prev) {
        prev.node.classList.remove('in'); prev.node.classList.add('out');
        const fadeMs = (parseFloat(r.node.style.getPropertyValue('--fade')) || 1.2) * 1000;
        setTimeout(() => prev.destroy(), fadeMs + 500);
      }
      onSegment(s);
      preloadAhead(i);
      updateUI(true);
    }

    function onSegment(s) {
      const ci = s.chapter;
      const ch = ci >= 0 ? (T.chapters || [])[ci] : null;
      $('#tChapter').textContent = ch && s.kind !== 'black' ? `Chapter ${NUM_WORDS[ci] || ci + 1} · ${tpl(ch.title)}` : (ci === -2 ? tpl((CFG.room || {}).title || 'The Story of Us') : '');
      if (s.kind === 'chapter' && s.ch.voiceover) startVoice(s.ch.voiceover, ci);
      else if (s.kind === 'black' && voiceEl) stopVoice();
      if (s.voiceover) startVoice(s.voiceover, ci);
    }
    function startVoice(src, ci) {
      stopVoice();
      voiceEl = Sound.voice(src); voiceChapter = ci;
      if (voiceEl && !playing) voiceEl.pause();
    }
    function stopVoice() { if (voiceEl) { Sound.fadeOutVoice(voiceEl); voiceEl = null; voiceChapter = -99; } }

    // Wall-clock timeline: driven by animation frames, with a timer as backup
    // so the film keeps time even when the browser throttles frames.
    let backup = null;
    function tick() {
      const now = performance.now();
      const dt = Math.min(0.5, Math.max(0, (now - last) / 1000)); last = now;
      if (playing && !waitingLoad && !waitingVideo && cur && segs[idx]) {
        t += dt;
        if (t >= segs[idx].duration) { t = segs[idx].duration; next(); }
        if (now - lastUiUpdate > 120) updateUI();
      }
    }
    function loop() { tick(); raf = requestAnimationFrame(loop); }

    function fmt(sec) { sec = Math.max(0, Math.round(sec)); return Math.floor(sec / 60) + ':' + String(sec % 60).padStart(2, '0'); }
    function updateUI() {
      lastUiUpdate = performance.now();
      const el = idx >= 0 ? starts[idx] + Math.min(t, segs[idx] ? segs[idx].duration : 0) : 0;
      const pct = total ? el / total * 100 : 0;
      $('#tFill').style.width = pct + '%';
      $('#tProgress').setAttribute('aria-valuenow', Math.round(pct));
      $('#tTime').textContent = fmt(el) + ' / ' + fmt(total);
      chapters.forEach(c => c.mark && c.mark.classList.toggle('passed', idx >= c.index));
    }

    function setPlaying(p) {
      playing = p;
      scene.classList.toggle('paused', !p);
      $('#tPlay').setAttribute('aria-label', p ? 'Pause' : 'Play');
      if (cur) (p ? resumeSeg : pauseSeg)(cur);
      if (voiceEl) { if (p) voiceEl.play().catch(() => {}); else voiceEl.pause(); }
      if (p) Sound.resumeMusic(); else Sound.pauseMusic();
      poke();
    }
    const toggle = () => { Sound.unlock(); setPlaying(!playing); };
    function next() { if (idx + 1 >= segs.length) finish(); else show(idx + 1); }
    function prev() {
      if (t > 2.5) return show(idx);
      let k = idx - 1;
      while (k > 0 && segs[k].kind === 'black') k--;
      show(Math.max(0, k));
    }
    function seekTo(fraction) {
      const target = clamp(fraction, 0, 1) * total;
      let k = 0;
      for (let j = 0; j < segs.length; j++) if (starts[j] <= target) k = j;
      while (k > 0 && segs[k].kind === 'black') k--;
      show(k);
    }
    function finish() {
      if (finished) return;
      finished = true; playing = false; token++;
      stopVoice();
      Scenes.go('credits', { fade: 1800 });
    }

    function poke() {
      ui.classList.remove('hidden'); scene.classList.remove('idle');
      clearTimeout(idleTimer);
      idleTimer = setTimeout(() => { if (playing) { ui.classList.add('hidden'); scene.classList.add('idle'); } }, 2800);
    }
    function letterbox() {
      const w = scene.clientWidth || innerWidth, hh = scene.clientHeight || innerHeight;
      const lb = T.letterbox && w / hh > 1.25 ? Math.max(0, Math.round((hh - w / 2.39) / 2)) : 0;
      scene.style.setProperty('--lb', Math.min(lb, hh * 0.16) + 'px');
    }
    function rotateHint() {
      const hint = $('#rotateHint');
      if (innerWidth < 700 && innerHeight > innerWidth * 1.15) {
        hint.classList.add('on'); setTimeout(() => hint.classList.remove('on'), 4200);
      }
    }
    function updateFsIcon() { $('#tFs').classList.toggle('is-fs', FS.active); $('#tFs').setAttribute('aria-label', FS.active ? 'Exit full screen' : 'Full screen'); }

    function bind() {
      $('#tPlay').addEventListener('click', e => { e.stopPropagation(); toggle(); });
      $('#centerPlay').addEventListener('click', e => { e.stopPropagation(); toggle(); });
      $('#tNext').addEventListener('click', e => { e.stopPropagation(); next(); poke(); });
      $('#tPrev').addEventListener('click', e => { e.stopPropagation(); prev(); poke(); });
      $('#tExit').addEventListener('click', e => { e.stopPropagation(); if (FS.active) FS.exit(); Scenes.go('room', { fade: 1000 }); });
      if (!FS.supported) $('#tFs').hidden = true;
      $('#tFs').addEventListener('click', e => { e.stopPropagation(); FS.toggle(); });
      document.addEventListener('fullscreenchange', () => { updateFsIcon(); letterbox(); });
      document.addEventListener('webkitfullscreenchange', () => { updateFsIcon(); letterbox(); });
      const prog = $('#tProgress');
      prog.addEventListener('click', e => { e.stopPropagation(); const r = prog.getBoundingClientRect(); seekTo((e.clientX - r.left) / r.width); poke(); });
      prog.addEventListener('keydown', e => {
        if (e.key === 'ArrowRight') { e.preventDefault(); e.stopPropagation(); next(); }
        if (e.key === 'ArrowLeft') { e.preventDefault(); e.stopPropagation(); prev(); }
      });
      $('.t-bottom').addEventListener('click', e => e.stopPropagation());
      $('.t-top').addEventListener('click', e => e.stopPropagation());
      scene.addEventListener('pointermove', e => { if (e.pointerType === 'mouse') poke(); });
      scene.addEventListener('click', e => {
        if (Scenes.current !== 'trailer') return;
        if (e.pointerType === 'mouse' || e.pointerType === '' || e.pointerType === undefined) { if (e.detail === 1) toggle(); return; }
        // touch: first tap reveals controls, a tap while visible hides them
        if (ui.classList.contains('hidden')) poke();
        else { ui.classList.add('hidden'); clearTimeout(idleTimer); }
      });
      scene.addEventListener('dblclick', () => FS.toggle());
      document.addEventListener('keydown', e => {
        if (Scenes.current !== 'trailer') return;
        const k = e.key.toLowerCase();
        if (k === ' ' || k === 'k') { e.preventDefault(); toggle(); }
        else if (k === 'arrowright') { next(); poke(); }
        else if (k === 'arrowleft') { prev(); poke(); }
        else if (k === 'f') FS.toggle();
        else if (k === 'm') Sound.toggleMute();
        else poke();
      });
      document.addEventListener('visibilitychange', () => { if (document.hidden && Scenes.current === 'trailer' && playing) setPlaying(false); });
      window.addEventListener('resize', letterbox);
    }

    function enter() {
      build();
      finished = false; stage.innerHTML = ''; cur = null; token++;
      letterbox(); updateFsIcon();
      setPlaying(true);
      Sound.playMusic('score', { fadeIn: 3 });
      last = performance.now(); cancelAnimationFrame(raf); raf = requestAnimationFrame(loop);
      clearInterval(backup); backup = setInterval(tick, 250);
      if (!segs.length) { finish(); return; }
      const ch = parseInt(PARAMS.get('chapter'), 10);
      show(ch && chapters[ch - 1] ? chapters[ch - 1].index : 0);
      rotateHint();
    }
    function leave() {
      cancelAnimationFrame(raf); raf = null; clearInterval(backup); backup = null; token++;
      playing = false; waitingLoad = waitingVideo = false; setBuffering();
      clearTimeout(idleTimer);
      stopVoice();
      if (cur) { cur.destroy(); cur = null; }
      stage.innerHTML = '';
      scene.classList.remove('paused', 'idle');
    }

    return {
      init() { bind(); Scenes.on('trailer', enter, leave); },
      // exposed for testing in the browser console
      get state() { return { index: idx, time: t, playing, total, segments: segs.length, kind: segs[idx] && segs[idx].kind, chapter: segs[idx] && segs[idx].chapter }; },
      show, next, prev, toggle, segments: () => segs
    };
  })();

  /* ==========================================================================
     SCENE 5 — END CREDITS
     ========================================================================== */
  function initCredits() {
    const C = Object.assign({ speed: 48, holdFinal: 4500 }, CFG.credits || {});
    const scene = $('#scene-credits'), roll = $('#creditsRoll');
    let rollAnim = null, timers = [], done = false;

    function build() {
      roll.innerHTML = '';
      if (C.title) roll.appendChild(h('div', 'c-title', C.title));
      if (C.subtitle) roll.appendChild(h('div', 'c-sub', C.subtitle));
      const stills = (C.stills || []).filter(Boolean);
      (C.blocks || []).forEach((b, k) => {
        const blk = h('div', 'c-block');
        if (b.role) blk.appendChild(h('div', 'c-role', b.role));
        (b.names || []).forEach(n => blk.appendChild(h('div', 'c-name', n)));
        if (b.line) blk.appendChild(h('div', 'c-line', b.line));
        const si = k % 2 === 1 ? (k - 1) / 2 : -1;
        if (si >= 0 && stills[si]) {
          loadImage(stills[si]).then(img => { img.className = 'c-still ' + (si % 2 ? 'r' : 'l'); img.alt = ''; blk.appendChild(img); }, () => {});
        }
        roll.appendChild(blk);
      });
      const hero = h('div', 'c-hero', C.finalLine ?? 'The story is far from over.');
      roll.appendChild(hero);
      return hero;
    }
    function toFinale() { if (done) return; done = true; Scenes.go('finale', { fade: 2000 }); }

    Scenes.on('credits', () => {
      done = false;
      Sound.playMusic('score', { fadeIn: 2 });
      const hero = build();
      roll.style.transform = `translateY(${scene.clientHeight}px)`;
      const run = () => {
        const vh = scene.clientHeight;
        const endY = vh / 2 - (hero.offsetTop + Math.min(hero.offsetHeight, hero.scrollHeight) / 2) + (parseFloat(getComputedStyle(hero).paddingBottom) || 0) / 2;
        const dist = vh - endY;
        const dur = Math.max(8000, dist / Math.max(10, C.speed) * 1000);
        rollAnim = roll.animate([{ transform: `translateY(${vh}px)` }, { transform: `translateY(${endY}px)` }], { duration: REDUCED ? dur / 2 : dur, easing: 'linear', fill: 'forwards' });
        rollAnim.onfinish = () => {
          hero.classList.add('glow');
          timers.push(setTimeout(toFinale, C.holdFinal));
        };
      };
      (document.fonts && document.fonts.ready ? document.fonts.ready : Promise.resolve()).then(() => timers.push(setTimeout(run, 60)));
    }, () => {
      if (rollAnim) { rollAnim.cancel(); rollAnim = null; }
      timers.splice(0).forEach(clearTimeout);
    });
    $('#creditsSkip').addEventListener('click', toFinale);
  }

  /* ==========================================================================
     SCENE 6 — FINAL SCREEN
     ========================================================================== */
  function initFinale() {
    const F = CFG.finale || {};
    const photo = $('#finPhoto');
    const quote = tpl(F.quote || 'Thank you for being my favourite story.');
    const q = $('#finQuote'); q.textContent = ''; q.setAttribute('aria-label', quote);
    quote.split(' ').forEach((w, k, arr) => {
      const s = h('span', 'w'); s.textContent = w; s.setAttribute('aria-hidden', 'true');
      s.style.setProperty('--d', (1.4 + k * 0.22).toFixed(2) + 's');
      q.appendChild(s); if (k < arr.length - 1) q.appendChild(document.createTextNode(' '));
    });
    const after = 1.4 + quote.split(' ').length * 0.22;
    const sig = $('#finSig'); sig.textContent = tpl(F.signature || ''); sig.style.setProperty('--d', (after + 0.6).toFixed(2) + 's');
    $('#finActions').style.setProperty('--d', (after + 1.4).toFixed(2) + 's');
    setBtn('#finReplay', F.replay || 'Watch the Film Again');
    $('#finRestart').textContent = tpl(F.restart || 'Return to the Premiere');

    let built = false;
    function buildPhoto() {
      if (built) return; built = true;
      const kb = h('div', 'kb'); photo.appendChild(kb);
      if (!F.photo) { kb.appendChild(placeholder('', 'photo', 'finale')); return; }
      loadImage(F.photo).then(img => { img.alt = ''; img.style.objectPosition = F.focus || 'center'; kb.appendChild(img); },
        () => kb.appendChild(placeholder(F.photo, 'photo', 'finale')));
    }
    buildPhoto();
    Scenes.on('finale', () => {
      Sound.playMusic('score', { fadeIn: 2 });
      Sound.setMusicLevel(0.6, 4);
      const kb = photo.querySelector('.kb');
      if (kb) { kb.style.animation = 'none'; void kb.offsetWidth; kb.style.animation = ''; }
    });
    $('#finReplay').addEventListener('click', () => {
      Sound.unlock();
      if ((CFG.trailer || {}).autoFullscreen !== false && FS.supported && !FS.active) FS.enter();
      Sound.playMusic('score', { fadeIn: 3, restart: true });
      Scenes.go('trailer', { fade: 1400 });
    });
    $('#finRestart').addEventListener('click', () => {
      Sound.stopMusic(2.5);
      if (FS.active) FS.exit();
      Scenes.go('premiere', { fade: 1600 });
    });
  }

  /* ==========================================================================
     BOOT
     ========================================================================== */
  async function boot() {
    bindSoundUI();
    initPremiere(); initTicket(); initRoom(); Trailer.init(); initCredits(); initFinale();

    // preload the first few photos so the film starts smoothly
    const urls = [];
    (CFG.trailer && CFG.trailer.chapters || []).forEach(ch => (ch.shots || []).forEach(s => {
      if (s.type === 'photo' || s.type == null) s.src && urls.push(s.src);
      if (s.type === 'pair') (s.srcs || []).forEach(x => x && urls.push(x));
    }));
    const pre = urls.slice(0, 4);
    if (CFG.finale && CFG.finale.photo) pre.push(CFG.finale.photo);
    let done = 0; const totalItems = pre.length + 1;
    const bar = $('#loaderBar'), pct = $('#loaderPct');
    const bump = () => { done++; bar.style.transform = `scaleX(${done / totalItems})`; pct.textContent = Math.round(done / totalItems * 100) + '%'; };
    const fonts = (document.fonts && document.fonts.ready ? document.fonts.ready : Promise.resolve()).then(bump, bump);
    const imgs = pre.map(u => loadImage(u).then(bump, bump));
    await Promise.race([Promise.all([fonts, ...imgs, wait(1500)]), wait(7000)]);

    const loader = $('#loader');
    loader.classList.add('done'); setTimeout(() => loader.remove(), 1300);
    const start = PARAMS.get('scene');
    await Scenes.go(SCENES.includes(start) ? start : 'premiere');
  }

  window.Cinema = { Scenes, Sound, Trailer, config: CFG };
  boot();
})();
