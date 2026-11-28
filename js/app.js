/* 猫猫夜灯 · 一间不打烊的小房间
   所有声音由 Web Audio 现场合成，所有记录只留在本机。 */
(() => {
  "use strict";

  const $ = (sel, root = document) => root.querySelector(sel);
  const $$ = (sel, root = document) => Array.from(root.querySelectorAll(sel));
  const STORE_KEY = "cat-nightlight-v1";
  const APP_VERSION = "20261129-6";
  const APP_VERSION_LABEL = "v6";
  const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

  const SKINS = [
    { id: "orange", name: "橘子", img: "assets/cats/skin-orange.png", dot: "#eaa25c" },
    { id: "calico", name: "三花", img: "assets/cats/skin-calico.png", thumb: "assets/cats/action-face.png", dot: "#e39a56" },
    { id: "tabby", name: "狸花", img: "assets/cats/skin-tabby.png", dot: "#b99b79" },
    { id: "cow", name: "奶牛", img: "assets/cats/skin-cow.png", dot: "#f7efdf" },
    { id: "sesame", name: "芝麻", img: "assets/cats/skin-sesame.png", dot: "#46405b" },
    { id: "white", name: "白猫", img: "assets/cats/skin-white.png", dot: "#fbf6ea" },
    { id: "blue", name: "蓝猫", img: "assets/cats/skin-blue.png", dot: "#8f92aa" },
    { id: "silver", name: "银渐层", img: "assets/cats/skin-silver.png", dot: "#d9d9d3" },
    { id: "ragdoll", name: "布偶", img: "assets/cats/skin-ragdoll.png", dot: "#8b6d5e" }
  ];

  const CALICO_ACTIONS = ["face", "groom", "wave", "belly", "cheer", "look", "fish", "ball"];
  const preloaded = new Set();

  function preloadImage(src) {
    if (!src || preloaded.has(src)) return;
    preloaded.add(src);
    const img = new Image();
    img.decoding = "async";
    img.src = src;
  }

  function preloadAllCatImages() {
    SKINS.forEach((skin) => preloadImage(skin.img));
    CALICO_ACTIONS.forEach((name) => preloadImage(`assets/cats/action-${name}.png`));
  }

  const state = {
    skin: "orange",
    petCount: 0,
    muted: false,
    lampOn: true,
    note: "",
    bubbleTotal: 0,
    leafTotal: 0,
    noticeSeen: false,
    theme: "night",
    ambientOn: true
  };

  function loadState() {
    try {
      const raw = localStorage.getItem(STORE_KEY);
      if (!raw) return;
      const saved = JSON.parse(raw);
      if (saved && typeof saved === "object") Object.assign(state, saved);
      if (!SKINS.some((s) => s.id === state.skin)) state.skin = "orange";
      state.petCount = Math.max(0, Number(state.petCount) || 0);
      state.bubbleTotal = Math.max(0, Number(state.bubbleTotal) || 0);
      state.leafTotal = Math.max(0, Number(state.leafTotal) || 0);
      state.muted = Boolean(state.muted);
      state.lampOn = state.lampOn !== false;
      state.note = typeof state.note === "string" ? state.note : "";
      state.noticeSeen = Boolean(state.noticeSeen);
      state.theme = state.theme === "day" ? "day" : "night";
      state.ambientOn = state.ambientOn !== false;
    } catch (err) {
      /* 隐私模式下 localStorage 可能不可用，就当作第一次来。 */
    }
  }

  function saveState() {
    try {
      localStorage.setItem(STORE_KEY, JSON.stringify(state));
    } catch (err) {
      /* 存不下也没关系，这一晚还是可以待着。 */
    }
  }

  let saveTimer = null;
  function queueSave() {
    window.clearTimeout(saveTimer);
    saveTimer = window.setTimeout(saveState, 220);
  }

  loadState();

  /* ───────────────────────── 声音 ───────────────────────── */

  const Sound = (() => {
    let ctx = null;
    let master = null;
    let unlocked = false;
    let muted = state.muted;
    let rain = null;
    let purr = null;
    let crunchBuffers = null;

    function ensure() {
      if (!ctx) {
        const AudioCtor = window.AudioContext || window.webkitAudioContext;
        if (!AudioCtor) return null;
        ctx = new AudioCtor();
        master = ctx.createGain();
        master.gain.value = muted ? 0 : 0.55;
        master.connect(ctx.destination);
      }
      if (ctx.state === "suspended") {
        ctx.resume().catch(() => {});
      }
      return ctx;
    }

    function noiseBuffer(seconds) {
      const length = Math.max(1, Math.floor(ctx.sampleRate * seconds));
      const buffer = ctx.createBuffer(1, length, ctx.sampleRate);
      const data = buffer.getChannelData(0);
      for (let i = 0; i < length; i += 1) data[i] = Math.random() * 2 - 1;
      return buffer;
    }

    function unlock() {
      if (unlocked) return;
      unlocked = true;
      ensure();
    }

    function startRain() {
      if (!ensure() || muted || rain) return;
      const src = ctx.createBufferSource();
      src.buffer = noiseBuffer(3);
      src.loop = true;

      const hp = ctx.createBiquadFilter();
      hp.type = "highpass";
      hp.frequency.value = 340;

      const lp = ctx.createBiquadFilter();
      lp.type = "lowpass";
      lp.frequency.value = 1500;
      lp.Q.value = 0.3;

      const gain = ctx.createGain();
      gain.gain.value = 0.0001;

      src.connect(hp).connect(lp).connect(gain).connect(master);
      src.start();
      gain.gain.exponentialRampToValueAtTime(0.038, ctx.currentTime + 1.4);
      rain = { src, gain };
    }

    function stopRain() {
      if (!rain || !ctx) return;
      const { src, gain } = rain;
      rain = null;
      gain.gain.cancelScheduledValues(ctx.currentTime);
      gain.gain.setValueAtTime(Math.max(0.0001, gain.gain.value), ctx.currentTime);
      gain.gain.exponentialRampToValueAtTime(0.0001, ctx.currentTime + 0.45);
      window.setTimeout(() => {
        try { src.stop(); } catch (err) {}
      }, 520);
    }

    function setMuted(next) {
      muted = next;
      if (master && ctx) {
        master.gain.cancelScheduledValues(ctx.currentTime);
        master.gain.setTargetAtTime(muted ? 0 : 0.55, ctx.currentTime, 0.03);
      }
    }

    function startPurr() {
      if (muted || !unlocked || purr) return;
      if (!ensure()) return;

      const src = ctx.createBufferSource();
      src.buffer = noiseBuffer(2);
      src.loop = true;

      const lp = ctx.createBiquadFilter();
      lp.type = "lowpass";
      lp.frequency.value = 240;

      const bp = ctx.createBiquadFilter();
      bp.type = "bandpass";
      bp.frequency.value = 105;
      bp.Q.value = 1.1;

      const mod = ctx.createGain();
      mod.gain.value = 0.04;

      const lfo = ctx.createOscillator();
      lfo.type = "sine";
      lfo.frequency.value = 24;
      const lfoGain = ctx.createGain();
      lfoGain.gain.value = 0.028;
      lfo.connect(lfoGain).connect(mod.gain);

      const env = ctx.createGain();
      env.gain.value = 0.0001;

      src.connect(lp).connect(bp).connect(mod).connect(env).connect(master);
      const now = ctx.currentTime;
      env.gain.linearRampToValueAtTime(0.9, now + 0.24);
      lfo.start();
      src.start();
      purr = { src, lfo, env };
    }

    function stopPurr() {
      if (!purr || !ctx) return;
      const { src, lfo, env } = purr;
      purr = null;
      const now = ctx.currentTime;
      env.gain.cancelScheduledValues(now);
      env.gain.setValueAtTime(Math.max(0.0001, env.gain.value), now);
      env.gain.exponentialRampToValueAtTime(0.0001, now + 0.3);
      window.setTimeout(() => {
        try { src.stop(); lfo.stop(); } catch (err) {}
      }, 360);
    }

    function pop() {
      if (muted) return;
      if (!ensure()) return;
      const t = ctx.currentTime;
      const pitch = 0.82 + Math.random() * 0.42;

      const osc = ctx.createOscillator();
      osc.type = "sine";
      osc.frequency.setValueAtTime(440 * pitch, t);
      osc.frequency.exponentialRampToValueAtTime(130 * pitch, t + 0.085);

      const gain = ctx.createGain();
      gain.gain.setValueAtTime(0.0001, t);
      gain.gain.exponentialRampToValueAtTime(0.11, t + 0.006);
      gain.gain.exponentialRampToValueAtTime(0.0001, t + 0.095);
      osc.connect(gain).connect(master);
      osc.start(t);
      osc.stop(t + 0.11);

      const click = ctx.createBufferSource();
      click.buffer = noiseBuffer(0.02);
      const clickFilter = ctx.createBiquadFilter();
      clickFilter.type = "highpass";
      clickFilter.frequency.value = 1800;
      const clickGain = ctx.createGain();
      clickGain.gain.value = 0.035;
      click.connect(clickFilter).connect(clickGain).connect(master);
      click.start(t);
    }

    function makeCrunchBuffers() {
      if (!ctx) return [];
      return Array.from({ length: 4 }, () => {
        const seconds = 0.18;
        const length = Math.floor(ctx.sampleRate * seconds);
        const buffer = ctx.createBuffer(1, length, ctx.sampleRate);
        const data = buffer.getChannelData(0);
        let amp = 1;
        for (let i = 0; i < length; i += 1) {
          const p = i / length;
          amp = Math.max(0.08, amp * 0.9975);
          if (Math.random() < 0.035) amp = 0.7 + Math.random() * 0.3;
          data[i] = (Math.random() * 2 - 1) * amp * Math.pow(1 - p, 1.6);
        }
        return buffer;
      });
    }

    function crunch() {
      if (muted) return;
      if (!ensure()) return;
      if (!crunchBuffers) crunchBuffers = makeCrunchBuffers();
      const t = ctx.currentTime;
      const src = ctx.createBufferSource();
      src.buffer = crunchBuffers[Math.floor(Math.random() * crunchBuffers.length)];
      src.playbackRate.value = 0.85 + Math.random() * 0.3;

      const bp = ctx.createBiquadFilter();
      bp.type = "bandpass";
      bp.frequency.value = 900 + Math.random() * 900;
      bp.Q.value = 0.55;

      const lp = ctx.createBiquadFilter();
      lp.type = "lowpass";
      lp.frequency.value = 3000;

      const gain = ctx.createGain();
      gain.gain.value = 0.09 + Math.random() * 0.04;

      src.connect(bp).connect(lp).connect(gain).connect(master);
      src.start(t);
    }

    function squish() {
      if (muted) return;
      if (!ensure()) return;
      const t = ctx.currentTime;
      const osc = ctx.createOscillator();
      osc.type = "sine";
      osc.frequency.setValueAtTime(180, t);
      osc.frequency.exponentialRampToValueAtTime(85, t + 0.12);
      const gain = ctx.createGain();
      gain.gain.setValueAtTime(0.0001, t);
      gain.gain.exponentialRampToValueAtTime(0.055, t + 0.01);
      gain.gain.exponentialRampToValueAtTime(0.0001, t + 0.16);
      osc.connect(gain).connect(master);
      osc.start(t);
      osc.stop(t + 0.18);
    }

    function whoosh() {
      if (muted) return;
      if (!ensure()) return;
      const t = ctx.currentTime;
      const src = ctx.createBufferSource();
      src.buffer = noiseBuffer(0.36);
      const bp = ctx.createBiquadFilter();
      bp.type = "bandpass";
      bp.frequency.setValueAtTime(600, t);
      bp.frequency.exponentialRampToValueAtTime(2200, t + 0.28);
      bp.Q.value = 0.7;
      const gain = ctx.createGain();
      gain.gain.setValueAtTime(0.0001, t);
      gain.gain.exponentialRampToValueAtTime(0.04, t + 0.04);
      gain.gain.exponentialRampToValueAtTime(0.0001, t + 0.34);
      src.connect(bp).connect(gain).connect(master);
      src.start(t);
    }

    function click() {
      if (muted) return;
      if (!ensure()) return;
      const t = ctx.currentTime;
      const osc = ctx.createOscillator();
      osc.type = "triangle";
      osc.frequency.setValueAtTime(900, t);
      osc.frequency.exponentialRampToValueAtTime(520, t + 0.05);
      const gain = ctx.createGain();
      gain.gain.setValueAtTime(0.035, t);
      gain.gain.exponentialRampToValueAtTime(0.0001, t + 0.06);
      osc.connect(gain).connect(master);
      osc.start(t);
      osc.stop(t + 0.07);
    }

    function chirp() {
      if (muted) return;
      if (!ensure()) return;
      const t = ctx.currentTime;
      const osc = ctx.createOscillator();
      osc.type = "triangle";
      osc.frequency.setValueAtTime(520, t);
      osc.frequency.exponentialRampToValueAtTime(860, t + 0.07);
      osc.frequency.exponentialRampToValueAtTime(610, t + 0.16);
      const gain = ctx.createGain();
      gain.gain.setValueAtTime(0.0001, t);
      gain.gain.exponentialRampToValueAtTime(0.055, t + 0.02);
      gain.gain.exponentialRampToValueAtTime(0.0001, t + 0.2);
      osc.connect(gain).connect(master);
      osc.start(t);
      osc.stop(t + 0.22);
    }

    function chime() {
      if (muted) return;
      if (!ensure()) return;
      const t = ctx.currentTime;
      [659.25, 880, 1046.5].forEach((freq, i) => {
        const osc = ctx.createOscillator();
        osc.type = "sine";
        osc.frequency.value = freq;
        const gain = ctx.createGain();
        gain.gain.setValueAtTime(0.0001, t + i * 0.07);
        gain.gain.exponentialRampToValueAtTime(0.035, t + i * 0.07 + 0.02);
        gain.gain.exponentialRampToValueAtTime(0.0001, t + i * 0.07 + 0.7);
        osc.connect(gain).connect(master);
        osc.start(t + i * 0.07);
        osc.stop(t + i * 0.07 + 0.75);
      });
    }

    document.addEventListener("pointerdown", unlock, { once: true, passive: true });

    document.addEventListener("visibilitychange", () => {
      if (!ctx) return;
      if (document.hidden) {
        stopPurr();
        if (ctx.state === "running") ctx.suspend().catch(() => {});
      } else if (!muted) {
        ctx.resume().catch(() => {});
      }
    });

    return { startPurr, stopPurr, pop, crunch, squish, whoosh, click, chirp, chime, setMuted, unlock };
  })();

  /* ───────────────────────── 小工具 ───────────────────────── */

  function pick(arr) {
    return arr[Math.floor(Math.random() * arr.length)];
  }

  function buzz(ms = 8) {
    if (navigator.userActivation && !navigator.userActivation.hasBeenActive) return;
    if (navigator.vibrate) {
      try { navigator.vibrate(ms); } catch (err) {}
    }
  }

  const toastEl = $("#toast");
  let toastTimer = null;
  function showToast(text, ms = 2400) {
    if (!toastEl) return;
    toastEl.textContent = text;
    toastEl.classList.add("is-on");
    window.clearTimeout(toastTimer);
    toastTimer = window.setTimeout(() => toastEl.classList.remove("is-on"), ms);
  }

  /* ───────────────────────── 日期 ───────────────────────── */

  const now = new Date();
  const weekdays = ["周日", "周一", "周二", "周三", "周四", "周五", "周六"];
  const todayEl = $("#today");
  if (todayEl) {
    todayEl.textContent = `${now.getMonth() + 1}月${now.getDate()}日 · ${weekdays[now.getDay()]}`;
  }
  const letterDateEl = $("#letterDate");
  if (letterDateEl) {
    const monthNames = ["一", "二", "三", "四", "五", "六", "七", "八", "九", "十", "十一", "十二"];
    letterDateEl.textContent = `${monthNames[now.getMonth()]}月，某个${now.getHours() >= 18 || now.getHours() < 5 ? "晚上" : "下午"}`;
  }

  /* ───────────────────────── 页面切换 ───────────────────────── */

  const pages = $$(".page");
  const tabs = $$(".tab");
  const validPages = new Set(["home", "play", "letter"]);

  function pageFromHash() {
    const name = window.location.hash.replace("#", "");
    return validPages.has(name) ? name : "home";
  }

  function setPage(name, push = true) {
    if (!validPages.has(name)) name = "home";
    pages.forEach((page) => {
      const active = page.dataset.page === name;
      page.hidden = !active;
      page.classList.toggle("is-active", active);
    });
    tabs.forEach((tab) => {
      const active = tab.dataset.tab === name;
      tab.classList.toggle("is-active", active);
      if (active) tab.setAttribute("aria-current", "page");
      else tab.removeAttribute("aria-current");
    });
    document.body.dataset.page = name;
    if (push && window.location.hash !== `#${name}`) {
      history.pushState({ page: name }, "", `#${name}`);
    }
    window.scrollTo({ top: 0, behavior: reduceMotion ? "auto" : "smooth" });
    if (name === "play") updateStats();
  }

  tabs.forEach((tab) => {
    tab.addEventListener("click", () => {
      Sound.unlock();
      setPage(tab.dataset.tab);
    });
  });

  const brand = $(".brand");
  if (brand) {
    brand.addEventListener("click", (event) => {
      event.preventDefault();
      setPage("home");
    });
  }

  window.addEventListener("popstate", () => setPage(pageFromHash(), false));
  setPage(pageFromHash(), false);

  /* ───────────────────────── 声音按钮 ───────────────────────── */

  const soundBtn = $("#soundBtn");
  function syncSoundBtn() {
    if (!soundBtn) return;
    soundBtn.classList.toggle("is-muted", state.muted);
    soundBtn.setAttribute("aria-pressed", String(!state.muted));
    soundBtn.setAttribute("aria-label", state.muted ? "打开声音" : "关闭声音");
  }
  syncSoundBtn();

  if (soundBtn) {
    soundBtn.addEventListener("click", () => {
      state.muted = !state.muted;
      Sound.unlock();
      Sound.setMuted(state.muted);
      if (state.muted) {
        stopAmbient();
        if (musicPlaying) {
          if (musicAudio) musicAudio.pause();
          musicPlaying = false;
          syncGramophone();
        }
      } else if (state.ambientOn) {
        startAmbient();
      }
      saveState();
      syncSoundBtn();
      showToast(state.muted ? "安静模式。猫猫还在。" : "声音开了。猫猫在呢。", 1800);
      if (!state.muted) Sound.click();
    });
  }

  /* ───────────────────── 白天 / 夜晚 / 留声机 ───────────────────── */

  const ambientBtn = $("#ambientBtn");
  const themeBtn = $("#themeBtn");
  const gramophone = $("#gramophone");
  const ambientAudio = $("#ambientAudio");
  const dayAudio = $("#dayAudio");
  const musicAudio = $("#musicAudio");
  const wallNoteText = $(".wall-note__text");
  const homeEyebrowText = $("#homeEyebrowText");
  const homeTitle = $("#homeTitle");
  const gramophoneHint = $(".gramophone__hint");

  let musicPlaying = false;
  let audioStarted = false;

  function bgmForTheme() {
    return state.theme === "day" ? dayAudio : ambientAudio;
  }

  function otherBgm() {
    return state.theme === "day" ? ambientAudio : dayAudio;
  }

  function ambientVolume() {
    return state.theme === "day" ? 0.24 : 0.3;
  }

  function fadeTo(audio, target, ms = 260, pauseAtEnd = false) {
    if (!audio) return;
    window.clearInterval(audio._fadeTimer);
    const from = audio.volume;
    const started = performance.now();
    audio._fadeTimer = window.setInterval(() => {
      const p = Math.min(1, (performance.now() - started) / ms);
      audio.volume = from + (target - from) * p;
      if (p >= 1) {
        window.clearInterval(audio._fadeTimer);
        audio._fadeTimer = null;
        if (pauseAtEnd) audio.pause();
      }
    }, 25);
  }

  function startTrack(track) {
    if (!track) return;
    track.volume = 0;
    track.play()
      .then(() => fadeTo(track, ambientVolume(), 360))
      .catch(() => {});
  }

  function stopTrack(track) {
    if (!track) return;
    fadeTo(track, 0, 200, true);
  }

  function startAmbient() {
    if (!state.ambientOn || state.muted || musicPlaying) return;
    const current = bgmForTheme();
    const previous = otherBgm();
    stopTrack(previous);
    if (!current) return;
    if (current.paused) startTrack(current);
    else fadeTo(current, ambientVolume(), 300);
  }

  function stopAmbient(immediate = false) {
    if (immediate) {
      [ambientAudio, dayAudio].forEach((audio) => {
        if (!audio) return;
        window.clearInterval(audio._fadeTimer);
        audio._fadeTimer = null;
        audio.volume = 0;
        audio.pause();
      });
      return;
    }
    stopTrack(ambientAudio);
    stopTrack(dayAudio);
  }

  function switchBgm() {
    if (!state.ambientOn || state.muted || musicPlaying) return;
    stopTrack(otherBgm());
    const current = bgmForTheme();
    if (!current) return;
    if (current.paused) startTrack(current);
    else fadeTo(current, ambientVolume(), 300);
  }

  function syncAmbientBtn() {
    if (!ambientBtn) return;
    ambientBtn.classList.toggle("is-off", !state.ambientOn);
    ambientBtn.setAttribute("aria-pressed", String(state.ambientOn));
    ambientBtn.setAttribute("aria-label", state.ambientOn ? "关掉环境声" : "打开环境声");
  }

  function syncThemeBtn() {
    if (!themeBtn) return;
    themeBtn.setAttribute("aria-pressed", String(state.theme === "day"));
    themeBtn.setAttribute("aria-label", state.theme === "day" ? "切换到夜晚" : "切换到白天");
  }

  function applyTheme(theme, announce = false) {
    state.theme = theme === "day" ? "day" : "night";
    document.body.dataset.theme = state.theme;
    if (wallNoteText) {
      wallNoteText.innerHTML = state.theme === "day" ? "今天<br>也慢慢来" : "今晚<br>也慢慢来";
    }
    if (homeEyebrowText) {
      homeEyebrowText.textContent = state.theme === "day" ? "猫猫在窗边" : "猫猫值夜班";
    }
    if (homeTitle) {
      homeTitle.innerHTML = state.theme === "day"
        ? "今天不用<br>做什么大事。"
        : "今晚不用<br>做什么大事。";
    }
    syncThemeBtn();
    switchBgm();
    saveState();
    if (announce) {
      Sound.click();
      showToast(state.theme === "day" ? "白天了。换一首轻的。" : "夜晚了。雨声回来了。", 1800);
    }
  }

  function syncGramophone() {
    if (!gramophone) return;
    gramophone.classList.toggle("is-playing", musicPlaying);
    gramophone.setAttribute("aria-pressed", String(musicPlaying));
    gramophone.setAttribute("aria-label", musicPlaying ? "留声机：停下音乐" : "留声机：放一张唱片");
    if (gramophoneHint) gramophoneHint.textContent = musicPlaying ? "再点一下停" : "点我放歌";
  }

  function startMusic() {
    if (!musicAudio) return;
    if (state.muted) {
      showToast("声音关着，先点右上角的小喇叭。", 2000);
      return;
    }
    if (musicPlaying) {
      musicAudio.pause();
      musicPlaying = false;
      syncGramophone();
      startAmbient();
      return;
    }
    if (musicAudio.ended || (musicAudio.duration && musicAudio.currentTime > musicAudio.duration - 0.2)) {
      musicAudio.currentTime = 0;
    }
    stopAmbient(true);
    musicAudio.volume = 0.55;
    musicPlaying = true;
    syncGramophone();
    musicAudio.play().catch(() => {
      musicPlaying = false;
      syncGramophone();
      startAmbient();
      showToast("留声机还没转起来，再点一次。", 2200);
    });
  }

  if (ambientBtn) {
    ambientBtn.addEventListener("click", () => {
      state.ambientOn = !state.ambientOn;
      saveState();
      syncAmbientBtn();
      if (state.ambientOn) {
        startAmbient();
        showToast("环境声开了。", 1500);
      } else {
        stopAmbient();
        showToast("环境声关掉了。", 1500);
      }
    });
  }

  if (themeBtn) {
    themeBtn.addEventListener("click", () => {
      applyTheme(state.theme === "day" ? "night" : "day", true);
    });
  }

  if (gramophone) {
    gramophone.addEventListener("click", startMusic);
  }

  if (musicAudio) {
    musicAudio.addEventListener("ended", () => {
      musicPlaying = false;
      syncGramophone();
      startAmbient();
    });
    musicAudio.addEventListener("error", () => {
      musicPlaying = false;
      syncGramophone();
      startAmbient();
    });
  }

  function onFirstGesture() {
    if (audioStarted) return;
    if (navigator.userActivation && !navigator.userActivation.hasBeenActive) return;
    audioStarted = true;
    if (state.ambientOn && !state.muted) startAmbient();
  }
  document.addEventListener("click", onFirstGesture);

  document.addEventListener("visibilitychange", () => {
    if (document.hidden) {
      stopAmbient();
      if (musicAudio && musicPlaying) musicAudio.pause();
    } else if (!state.muted) {
      if (musicPlaying && musicAudio) {
        musicAudio.play().catch(() => {});
      } else if (state.ambientOn) {
        startAmbient();
      }
    }
  });

  applyTheme(state.theme);
  syncAmbientBtn();
  syncGramophone();

  /* ───────────────────────── 猫猫 ───────────────────────── */

  const room = $("#room");
  const catEl = $("#cat");
  const catBase = $("#catBase");
  const catAction = $("#catAction");
  const speech = $("#speech");
  const speechText = $("#speechText");
  const heartsEl = $("#hearts");
  const petCountEl = $("#petCount");
  const skinDot = $("#skinDot");
  const lamp = $("#lamp");

  const speechLines = {
    idle: ["你来了。", "手放上来试试。", "猫猫在呢。"],
    pet: [
      "呼噜——",
      "尾巴借你。",
      "再摸一下。",
      "我不问，你也别急着说。",
      "今天也辛苦了。",
      "慢慢来，我等你。",
      "手是凉的吧？放我头上。",
      "窗外在下雨，这里不会。",
      "你不需要一直有用。",
      "猫猫批准你发一会儿呆。",
      "要是想哭，也没关系。",
      "尾巴给你，随便捏。",
      "我在呢。"
    ],
    long: ["呼噜呼噜……", "好舒服。", "你手好暖。"],
    short: ["喵。", "嗯。", "在。"]
  };

  let speechTimer = null;
  function showSpeech(text, hold = 5200) {
    if (!speech || !speechText) return;
    window.clearTimeout(speechTimer);
    speechText.textContent = text;
    speech.classList.remove("is-pop");
    void speech.offsetWidth;
    speech.classList.add("is-pop");
    speechTimer = window.setTimeout(() => {
      speechText.textContent = pick(speechLines.idle);
      speech.classList.remove("is-pop");
      void speech.offsetWidth;
      speech.classList.add("is-pop");
    }, hold);
  }

  let actionTimer = null;
  let actionToken = 0;
  let bellyUntil = 0;

  function clearAction() {
    actionToken += 1;
    window.clearTimeout(actionTimer);
    actionTimer = null;
    if (catAction) catAction.classList.remove("is-on");
    catEl.classList.remove("has-action");
  }

  function setAction(name, duration = 0) {
    if (!catAction || state.skin !== "calico") return false;
    const src = `assets/cats/action-${name}.png`;
    const token = ++actionToken;
    preloadImage(src);
    const show = () => {
      if (token !== actionToken) return;
      catAction.classList.add("is-on");
      catEl.classList.add("has-action");
    };
    if (catAction.getAttribute("src") !== src) {
      catAction.classList.remove("is-on");
      catEl.classList.remove("has-action");
      catAction.src = src;
      if (catAction.complete && catAction.naturalWidth) show();
      else catAction.addEventListener("load", show, { once: true });
    } else {
      show();
    }
    window.clearTimeout(actionTimer);
    if (duration > 0) {
      actionTimer = window.setTimeout(() => {
        if (performance.now() >= bellyUntil) clearAction();
      }, duration);
    }
    return true;
  }

  function applySkin(id, announce = false) {
    const skin = SKINS.find((s) => s.id === id) || SKINS[0];
    state.skin = skin.id;
    window.clearTimeout(actionTimer);
    window.clearTimeout(poseTimer);
    actionTimer = null;
    bellyUntil = 0;
    actionToken += 1;
    if (catAction) {
      catAction.classList.remove("is-on");
      catAction.removeAttribute("src");
    }
    catEl.classList.remove("is-happy", "is-pawing", "is-rolling", "has-action");
    SKINS.forEach((s) => catEl.classList.remove(`skin-${s.id}`));
    catEl.classList.add(`skin-${skin.id}`);
    if (catBase) {
      // 三花用“蹭脸坐”这张，前爪完整；原来的 action-sit / look 都在网格底边被裁掉了脚。
      catBase.src = skin.id === "calico" ? "assets/cats/action-face.png" : skin.img;
    }
    catEl.setAttribute(
      "aria-label",
      `摸摸${skin.name}，按住不放可以呼噜${skin.id === "calico" ? "，多摸几下它会翻肚皮" : ""}`
    );
    if (skinDot) skinDot.style.background = skin.dot;
    $$(".skin-choice").forEach((btn) => {
      const active = btn.dataset.skin === skin.id;
      btn.classList.toggle("is-active", active);
      btn.setAttribute("aria-pressed", String(active));
    });
    saveState();
    preloadImage(skin.img);
    if (skin.id === "calico") CALICO_ACTIONS.forEach((name) => preloadImage(`assets/cats/action-${name}.png`));
    if (announce) {
      Sound.chirp();
      showSpeech(`${skin.name}来了。`, 3200);
      showToast(`换成了${skin.name}。`, 1500);
    }
  }

  function updatePetCount() {
    if (petCountEl) petCountEl.textContent = String(state.petCount);
  }

  function addPet(n = 1) {
    state.petCount += n;
    updatePetCount();
    queueSave();
  }

  function heartSvg() {
    return '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 21.1C5.8 17.2 2.3 13.7 2.3 9.4 2.3 6.2 4.8 4 7.7 4c1.8 0 3.3.9 4.3 2.4C13 4.9 14.5 4 16.3 4c2.9 0 5.4 2.2 5.4 5.4 0 4.3-3.5 7.8-9.7 11.7Z"/></svg>';
  }

  const heartColors = ["#ef8b83", "#ffd37a", "#a9cbbd", "#f3a6b8", "#f7ead0"];

  function spawnRipple(clientX, clientY) {
    if (!room || !heartsEl) return;
    const rect = room.getBoundingClientRect();
    const ripple = document.createElement("span");
    ripple.className = "pet-ripple";
    ripple.style.left = `${clientX - rect.left}px`;
    ripple.style.top = `${clientY - rect.top}px`;
    heartsEl.appendChild(ripple);
    ripple.addEventListener("animationend", () => ripple.remove(), { once: true });
  }

  function spawnHearts(clientX, clientY, count = 1) {
    if (!heartsEl || !room) return;
    if (heartsEl.childElementCount > 26) return;
    const rect = room.getBoundingClientRect();
    for (let i = 0; i < count; i += 1) {
      const heart = document.createElement("span");
      heart.className = "heart";
      const size = 10 + Math.random() * 12;
      const dx = (Math.random() - 0.5) * 42;
      heart.style.left = `${clientX - rect.left + (Math.random() - 0.5) * 18}px`;
      heart.style.top = `${clientY - rect.top + (Math.random() - 0.5) * 14}px`;
      heart.style.setProperty("--s", `${size}px`);
      heart.style.setProperty("--dx", `${dx}px`);
      heart.style.setProperty("--r", `${(Math.random() - 0.5) * 40}deg`);
      heart.style.setProperty("--c", pick(heartColors));
      heart.style.animationDelay = `${i * 0.035}s`;
      heart.innerHTML = heartSvg();
      heartsEl.appendChild(heart);
      heart.addEventListener("animationend", () => heart.remove(), { once: true });
    }
  }

  let petting = false;
  let petStart = 0;
  let lastHeartAt = 0;
  let happyTimer = null;
  let poseTimer = null;
  let petTimes = [];

  function catCenter() {
    const rect = catEl.getBoundingClientRect();
    return { x: rect.left + rect.width * 0.5, y: rect.top + rect.height * 0.4 };
  }

  function showBelly() {
    if (!catEl) return;
    window.clearTimeout(poseTimer);
    const isCalico = state.skin === "calico";
    const hold = isCalico ? 5200 : 1600;
    bellyUntil = performance.now() + hold;
    catEl.classList.add("is-happy");
    if (isCalico) setAction("belly", hold);
    else catEl.classList.add("is-rolling");
    showSpeech(isCalico ? "肚皮都给你了。" : "翻了个身。", 4600);
    const center = catCenter();
    spawnHearts(center.x, center.y, 9);
    Sound.chirp();
    poseTimer = window.setTimeout(() => {
      catEl.classList.remove("is-rolling");
      if (performance.now() >= bellyUntil) {
        if (isCalico) clearAction();
        if (!petting) catEl.classList.remove("is-happy");
        showSpeech("翻回来啦。", 3000);
      }
    }, hold);
  }

  function registerPetTap() {
    petTimes.push(performance.now());
    petTimes = petTimes.filter((t) => performance.now() - t < 2200);
    if (petTimes.length >= 6) {
      petTimes = [];
      showBelly();
      return true;
    }
    return false;
  }

  function beginPet(event) {
    petting = true;
    petStart = performance.now();
    lastHeartAt = petStart;
    catEl.classList.add("is-pressing", "is-happy");
    window.setTimeout(() => catEl.classList.remove("is-pressing"), 130);
    spawnRipple(event.clientX, event.clientY);
    window.clearTimeout(happyTimer);
    Sound.startPurr();
    addPet(1);
    spawnHearts(event.clientX, event.clientY, 3);
    buzz(6);
    registerPetTap();
  }

  function movePet(event) {
    if (!petting) return;
    const t = performance.now();
    if (t - lastHeartAt > 115) {
      lastHeartAt = t;
      addPet(1);
      spawnHearts(event.clientX, event.clientY, 1);
    }
  }

  function endPet() {
    if (!petting) return;
    petting = false;
    const duration = performance.now() - petStart;
    const now = performance.now();
    catEl.classList.remove("is-pressing");
    Sound.stopPurr();
    window.clearTimeout(happyTimer);
    if (now > bellyUntil) {
      catEl.classList.remove("is-happy");
      happyTimer = window.setTimeout(() => catEl.classList.remove("is-happy"), 500);
    }

    let quick = false;
    if (duration < 260 && now > bellyUntil) {
      quick = true;
      catEl.classList.add("is-pawing");
      window.setTimeout(() => catEl.classList.remove("is-pawing"), 560);
    }

    if (!quick && state.skin === "calico" && now > bellyUntil) {
      window.setTimeout(() => {
        if (!petting && performance.now() > bellyUntil) clearAction();
      }, 320);
    }

    if (now > bellyUntil) {
      if (duration > 760) showSpeech(pick(speechLines.long));
      else if (Math.random() < 0.42) showSpeech(pick(speechLines.short));
    }
  }

  if (catEl) {
    catEl.addEventListener(
      "pointerdown",
      (event) => {
        if (event.pointerType === "mouse" && event.button !== 0) return;
        if (event.cancelable) event.preventDefault();
        beginPet(event);
      },
      { passive: false }
    );
    catEl.addEventListener(
      "pointermove",
      (event) => {
        if (!petting) return;
        if (event.cancelable) event.preventDefault();
        movePet(event);
      },
      { passive: false }
    );
    catEl.addEventListener("keydown", (event) => {
      if (event.key !== "Enter" && event.key !== " ") return;
      event.preventDefault();
      const center = catCenter();
      catEl.classList.add("is-pressing", "is-happy");
      window.setTimeout(() => catEl.classList.remove("is-pressing"), 130);
      spawnRipple(center.x, center.y);
      Sound.startPurr();
      addPet(3);
      spawnHearts(center.x, center.y, 4);
      catEl.classList.add("is-pawing");
      const belly = registerPetTap();
      if (!belly) showSpeech(pick(speechLines.pet));
      window.setTimeout(() => {
        Sound.stopPurr();
        catEl.classList.remove("is-happy", "is-pawing");
        if (state.skin === "calico" && performance.now() > bellyUntil) clearAction();
      }, 900);
    });

    window.addEventListener("pointerup", endPet);
    window.addEventListener("pointercancel", endPet);
    window.addEventListener("blur", endPet);
  }

  /* 台灯 */
  function applyLamp() {
    if (!room) return;
    room.classList.toggle("is-lamp-off", !state.lampOn);
    if (lamp) {
      lamp.setAttribute("aria-pressed", String(state.lampOn));
      lamp.setAttribute("aria-label", state.lampOn ? "关掉台灯" : "打开台灯");
    }
  }

  if (lamp) {
    lamp.addEventListener("click", () => {
      state.lampOn = !state.lampOn;
      applyLamp();
      saveState();
      Sound.click();
      showSpeech(state.lampOn ? "灯又亮了。" : "灯关了，猫还在。", 3000);
    });
  }
  applyLamp();

  /* 开场 */
  updatePetCount();
  applySkin(state.skin);
  window.setTimeout(preloadAllCatImages, 450);
  window.setTimeout(() => {
    showSpeech("你来了。", 5200);
  }, reduceMotion ? 200 : 750);

  /* ───────────────────────── 换毛色 ───────────────────────── */

  const skinModal = $("#skinModal");
  const skinGrid = $("#skinGrid");
  const openSkins = $("#openSkins");
  const skinClose = $("#skinClose");

  if (skinGrid) {
    SKINS.forEach((skin) => {
      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = "skin-choice";
      btn.dataset.skin = skin.id;
      const active = skin.id === state.skin;
      btn.classList.toggle("is-active", active);
      btn.setAttribute("aria-pressed", String(active));
      btn.innerHTML = `
        <span class="skin-choice__thumb">
          <img src="${skin.thumb || skin.img}" alt="" loading="lazy" draggable="false">
        </span>
        <span class="skin-choice__name">${skin.name}</span>`;
      btn.addEventListener("click", () => {
        if (state.skin === skin.id) {
          Sound.chirp();
          return;
        }
        applySkin(skin.id, true);
      });
      skinGrid.appendChild(btn);
    });
  }

  if (openSkins && skinModal) {
    openSkins.addEventListener("click", () => {
      Sound.click();
      preloadAllCatImages();
      skinModal.showModal();
    });
  }
  if (skinClose && skinModal) {
    skinClose.addEventListener("click", () => skinModal.close());
  }
  if (skinModal) {
    skinModal.addEventListener("click", (event) => {
      if (event.target === skinModal) skinModal.close();
    });
  }

  /* ───────────────────────── 游戏抽屉 ───────────────────────── */

  const gameSheet = $("#gameSheet");
  const gameClose = $("#gameClose");
  const gameReset = $("#gameReset");
  const gameTitle = $("#gameTitle");
  const gameKicker = $("#gameKicker");
  const gamePanes = $$(".game-pane");

  const gameMeta = {
    bubble: { kicker: "不用捏完，捏几个也行", title: "捏泡泡", reset: "换一张" },
    leaf: { kicker: "秋天捡的，随便揉", title: "揉落叶", reset: "再倒一筐" },
    breath: { kicker: "四秒吸气，六秒呼气", title: "一起呼气", reset: "重来" },
    squish: { kicker: "软乎乎，不会坏", title: "捏软糖", reset: "换一颗" },
    dandelion: { kicker: "吹一口气", title: "吹蒲公英", reset: "再长一朵" }
  };

  let currentGame = null;

  function openGame(name) {
    if (!gameSheet || !gameMeta[name]) return;
    currentGame = name;
    gamePanes.forEach((pane) => {
      pane.hidden = pane.dataset.game !== name;
    });
    gameTitle.textContent = gameMeta[name].title;
    gameKicker.textContent = gameMeta[name].kicker;
    gameReset.textContent = gameMeta[name].reset;
    if (!gameSheet.open) gameSheet.showModal();
    document.body.classList.add("is-sheet-open");
    if (name === "bubble") buildBubbles();
    if (name === "leaf") buildLeaves();
    if (name === "breath") resetBreath(true);
    if (name === "squish") buildSquish();
    if (name === "dandelion") buildDandelion();
    Sound.unlock();
    Sound.click();
  }

  function closeGame() {
    if (!gameSheet) return;
    stopBreath(true);
    bubblePressing = false;
    leafPressing = false;
    bubbleLast = null;
    leafLast = null;
    if (gameSheet.open) gameSheet.close();
    document.body.classList.remove("is-sheet-open");
    currentGame = null;
  }

  $$("[data-open-game]").forEach((btn) => {
    btn.addEventListener("click", () => openGame(btn.dataset.openGame));
  });

  if (gameClose) gameClose.addEventListener("click", closeGame);
  if (gameSheet) {
    gameSheet.addEventListener("close", () => {
      stopBreath(true);
      document.body.classList.remove("is-sheet-open");
      currentGame = null;
    });
    gameSheet.addEventListener("cancel", () => {
      stopBreath(true);
      document.body.classList.remove("is-sheet-open");
      currentGame = null;
    });
  }

  if (gameReset) {
    gameReset.addEventListener("click", () => {
      if (currentGame === "bubble") buildBubbles();
      if (currentGame === "leaf") buildLeaves();
      if (currentGame === "breath") resetBreath();
      if (currentGame === "squish") buildSquish();
      if (currentGame === "dandelion") buildDandelion();
      Sound.click();
    });
  }

  function updateStats() {
    const bubbleTotal = $("#bubbleTotal");
    const leafTotal = $("#leafTotal");
    if (bubbleTotal) bubbleTotal.textContent = String(state.bubbleTotal);
    if (leafTotal) leafTotal.textContent = String(state.leafTotal);
  }
  updateStats();

  /* ───────────────────────── 捏泡泡 ───────────────────────── */

  const bubbleGrid = $("#bubbleGrid");
  const bubbleNote = $("#bubbleNote");
  let bubblePressing = false;
  let bubbleLast = null;
  let lastPopSound = 0;

  function buildBubbles() {
    if (!bubbleGrid) return;
    bubbleGrid.innerHTML = "";
    bubbleGrid.classList.remove("is-done");
    for (let i = 0; i < 96; i += 1) {
      const bubble = document.createElement("button");
      bubble.type = "button";
      bubble.className = "bubble";
      bubble.tabIndex = -1;
      bubble.setAttribute("aria-hidden", "true");
      bubbleGrid.appendChild(bubble);
    }
    if (bubbleNote) bubbleNote.textContent = "想捏哪颗，就捏哪颗。";
  }

  function popBubbleAt(clientX, clientY) {
    if (!bubbleGrid) return;
    const target = document.elementFromPoint(clientX, clientY);
    const bubble = target && target.closest ? target.closest(".bubble") : null;
    if (!bubble || !bubbleGrid.contains(bubble) || bubble.classList.contains("is-popped")) return;
    bubble.classList.add("is-popped");
    state.bubbleTotal += 1;
    updateStats();
    queueSave();
    const now = performance.now();
    if (now - lastPopSound > 48) {
      lastPopSound = now;
      Sound.pop();
      buzz(5);
    }
    if (bubbleGrid.querySelectorAll(".bubble:not(.is-popped)").length === 0) {
      window.setTimeout(() => {
        if (bubbleNote) bubbleNote.textContent = "整张都瘪了。手酸不酸？";
        Sound.chime();
        showToast("一整张都捏完啦。");
      }, 220);
    }
  }

  if (bubbleGrid) {
    bubbleGrid.tabIndex = 0;
    bubbleGrid.setAttribute("role", "button");
    bubbleGrid.setAttribute("aria-label", "随机捏一个泡泡");

    bubbleGrid.addEventListener(
      "pointerdown",
      (event) => {
        bubblePressing = true;
        bubbleLast = { x: event.clientX, y: event.clientY };
        if (event.cancelable) event.preventDefault();
        try { bubbleGrid.setPointerCapture(event.pointerId); } catch (err) {}
        popBubbleAt(event.clientX, event.clientY);
      },
      { passive: false }
    );
    bubbleGrid.addEventListener(
      "pointermove",
      (event) => {
        if (!bubblePressing) return;
        if (event.cancelable) event.preventDefault();
        const from = bubbleLast || { x: event.clientX, y: event.clientY };
        const dx = event.clientX - from.x;
        const dy = event.clientY - from.y;
        const steps = Math.min(9, Math.max(1, Math.ceil(Math.hypot(dx, dy) / 12)));
        for (let i = 1; i <= steps; i += 1) {
          popBubbleAt(from.x + (dx * i) / steps, from.y + (dy * i) / steps);
        }
        bubbleLast = { x: event.clientX, y: event.clientY };
      },
      { passive: false }
    );
    bubbleGrid.addEventListener("keydown", (event) => {
      if (event.key !== "Enter" && event.key !== " ") return;
      event.preventDefault();
      const left = Array.from(bubbleGrid.querySelectorAll(".bubble:not(.is-popped)"));
      if (!left.length) return;
      const bubble = pick(left);
      bubble.classList.add("is-popped");
      state.bubbleTotal += 1;
      updateStats();
      queueSave();
      Sound.pop();
      if (bubbleGrid.querySelectorAll(".bubble:not(.is-popped)").length === 0) {
        if (bubbleNote) bubbleNote.textContent = "整张都瘪了。手酸不酸？";
        Sound.chime();
      }
    });
  }
  window.addEventListener("pointerup", () => { bubblePressing = false; bubbleLast = null; });
  window.addEventListener("pointercancel", () => { bubblePressing = false; bubbleLast = null; });

  /* ───────────────────────── 揉落叶 ───────────────────────── */

  const leafField = $("#leafField");
  const leafNote = $("#leafNote");
  let leafPressing = false;
  let leafLast = null;
  let leafRemaining = 0;
  let lastCrunchSound = 0;

  const leafColors = ["#d1a04a", "#c46b4d", "#9aa45c", "#b8833f", "#d8b25f"];

  const leafShapes = [
    `<svg viewBox="0 0 64 64" aria-hidden="true"><path d="M32 3C50 20 51 43 32 61 13 43 14 20 32 3Z" fill="currentColor"/><path d="M32 9v45M32 23c-7-4-11-9-13-15M32 32c8-4 12-10 14-16M32 41c-7-4-11-8-13-14M32 49c8-4 12-9 14-15" fill="none" stroke="#f8eedb" stroke-width="2" stroke-linecap="round" opacity=".7"/></svg>`,
    `<svg viewBox="0 0 64 64" aria-hidden="true"><path d="M32 4c11 8 19 18 19 28 0 9-6 15-14 15-2 0-3 3-1 4 7 3 9 7 9 11H19c0-4 2-8 9-11 2-1 1-4-1-4-8 0-14-6-14-15C13 22 21 12 32 4Z" fill="currentColor"/><path d="M32 12v36M24 28c-4-5-6-9-6-13M40 28c4-5 6-9 6-13" fill="none" stroke="#f8eedb" stroke-width="2" stroke-linecap="round" opacity=".65"/></svg>`,
    `<svg viewBox="0 0 64 64" aria-hidden="true"><path d="M32 56c-2-14 2-28 16-38 3 13-2 27-16 38Z" fill="currentColor"/><path d="M32 56c-12-6-20-16-21-29 13 2 21 12 21 29Z" fill="currentColor" opacity=".78"/><path d="M32 53c0-12 4-24 14-32M32 53c0-10-4-20-14-26" fill="none" stroke="#f8eedb" stroke-width="2" stroke-linecap="round" opacity=".7"/></svg>`,
    `<svg viewBox="0 0 64 64" aria-hidden="true"><path d="M32 62C30 44 31 24 42 8c7 11 6 26-2 38-2 4-5 8-8 16Z" fill="currentColor"/><path d="M32 62C27 47 21 34 10 24c-2 13 5 25 15 32 2 2 4 4 7 6Z" fill="currentColor" opacity=".8"/><path d="M32 59c1-14 4-28 10-43M32 59c-2-12-7-24-17-33" fill="none" stroke="#f8eedb" stroke-width="2" stroke-linecap="round" opacity=".7"/></svg>`
  ];

  function buildLeaves() {
    if (!leafField) return;
    leafField.querySelectorAll(".leaf, .leaf-fragment").forEach((el) => el.remove());
    leafRemaining = 34;
    for (let i = 0; i < 34; i += 1) {
      const leaf = document.createElement("span");
      leaf.className = "leaf";
      const size = 42 + Math.random() * 36;
      const left = 4 + Math.random() * 82;
      const top = 18 + Math.random() * 66;
      const rot = -70 + Math.random() * 140;
      leaf.style.left = `${left}%`;
      leaf.style.top = `${top}%`;
      leaf.style.setProperty("--size", `${size}px`);
      leaf.style.setProperty("--rot", `${rot}deg`);
      leaf.style.setProperty("--leaf-color", pick(leafColors));
      leaf.innerHTML = pick(leafShapes);
      leafField.appendChild(leaf);
    }
    if (leafNote) leafNote.textContent = "这一筐是秋天捡的，随便揉。";
  }

  function spawnFragments(leaf) {
    if (!leafField || !leaf) return;
    const fieldRect = leafField.getBoundingClientRect();
    const rect = leaf.getBoundingClientRect();
    const cx = rect.left - fieldRect.left + rect.width / 2;
    const cy = rect.top - fieldRect.top + rect.height / 2;
    const color = getComputedStyle(leaf).getPropertyValue("--leaf-color") || "#d1a04a";
    for (let i = 0; i < 7; i += 1) {
      const frag = document.createElement("span");
      frag.className = "leaf-fragment";
      frag.style.left = `${cx + (Math.random() - 0.5) * rect.width * 0.5}px`;
      frag.style.top = `${cy + (Math.random() - 0.5) * rect.height * 0.5}px`;
      frag.style.setProperty("--fs", `${2 + Math.random() * 5}px`);
      frag.style.setProperty("--fx", `${(Math.random() - 0.5) * 60}px`);
      frag.style.setProperty("--fy", `${-12 - Math.random() * 44}px`);
      frag.style.setProperty("--fr", `${(Math.random() - 0.5) * 240}deg`);
      frag.style.setProperty("--leaf-color", color.trim());
      leafField.appendChild(frag);
      frag.addEventListener("animationend", () => frag.remove(), { once: true });
    }
  }

  function crushLeafAt(clientX, clientY) {
    if (!leafField) return;
    const target = document.elementFromPoint(clientX, clientY);
    const leaf = target && target.closest ? target.closest(".leaf") : null;
    if (!leaf || !leafField.contains(leaf) || leaf.classList.contains("is-crushed")) return;
    leaf.classList.add("is-crushed");
    leafRemaining = Math.max(0, leafRemaining - 1);
    spawnFragments(leaf);
    state.leafTotal += 1;
    updateStats();
    queueSave();
    const now = performance.now();
    if (now - lastCrunchSound > 55) {
      lastCrunchSound = now;
      Sound.crunch();
      buzz(7);
    }
    window.setTimeout(() => leaf.remove(), 460);
    if (leafRemaining === 0) {
      window.setTimeout(() => {
        if (leafNote) leafNote.textContent = "一地碎叶子，扫不扫都行。";
        Sound.chime();
        showToast("一筐秋天都揉完啦。");
      }, 420);
    }
  }

  if (leafField) {
    leafField.addEventListener(
      "pointerdown",
      (event) => {
        leafPressing = true;
        leafLast = { x: event.clientX, y: event.clientY };
        if (event.cancelable) event.preventDefault();
        try { leafField.setPointerCapture(event.pointerId); } catch (err) {}
        crushLeafAt(event.clientX, event.clientY);
      },
      { passive: false }
    );
    leafField.addEventListener(
      "pointermove",
      (event) => {
        if (!leafPressing) return;
        if (event.cancelable) event.preventDefault();
        const from = leafLast || { x: event.clientX, y: event.clientY };
        const dx = event.clientX - from.x;
        const dy = event.clientY - from.y;
        const steps = Math.min(10, Math.max(1, Math.ceil(Math.hypot(dx, dy) / 13)));
        for (let i = 1; i <= steps; i += 1) {
          crushLeafAt(from.x + (dx * i) / steps, from.y + (dy * i) / steps);
        }
        leafLast = { x: event.clientX, y: event.clientY };
      },
      { passive: false }
    );
  }
  window.addEventListener("pointerup", () => { leafPressing = false; leafLast = null; });
  window.addEventListener("pointercancel", () => { leafPressing = false; leafLast = null; });

  /* ───────────────────────── 一起呼气 ───────────────────────── */

  const breathOrb = $("#breathOrb");
  const breathText = $("#breathText");
  const breathCount = $("#breathCount");
  const breathToggle = $("#breathToggle");

  let breathRunning = false;
  let breathCycle = 0;
  let breathTimer = null;

  function clearBreathTimer() {
    window.clearTimeout(breathTimer);
    breathTimer = null;
  }

  function resetBreath(silent = false) {
    breathRunning = false;
    breathCycle = 0;
    clearBreathTimer();
    if (breathOrb) breathOrb.classList.remove("is-in", "is-out");
    if (breathText) breathText.textContent = "准备好了就开始";
    if (breathCount) breathCount.textContent = "六轮，大概一分钟";
    if (breathToggle) breathToggle.textContent = "开始";
    if (!silent) Sound.click();
  }

  function finishBreath() {
    breathRunning = false;
    clearBreathTimer();
    if (breathOrb) breathOrb.classList.remove("is-in", "is-out");
    if (breathText) breathText.textContent = "好了，肩膀放下来一点。";
    if (breathCount) breathCount.textContent = "想再来一轮，随时。";
    if (breathToggle) breathToggle.textContent = "再来一轮";
    Sound.chime();
    showToast("六轮呼完了。猫猫也打了个哈欠。");
  }

  function breatheIn() {
    if (!breathRunning) return;
    if (breathOrb) {
      breathOrb.classList.remove("is-out");
      breathOrb.classList.add("is-in");
    }
    if (breathText) breathText.textContent = "吸气…";
    if (breathCount) breathCount.textContent = `第 ${breathCycle} 轮 / 共 6 轮`;
    clearBreathTimer();
    breathTimer = window.setTimeout(breatheOut, 4000);
  }

  function breatheOut() {
    if (!breathRunning) return;
    if (breathOrb) {
      breathOrb.classList.remove("is-in");
      breathOrb.classList.add("is-out");
    }
    if (breathText) breathText.textContent = "呼气…";
    clearBreathTimer();
    breathTimer = window.setTimeout(() => {
      if (!breathRunning) return;
      breathCycle += 1;
      if (breathCycle > 6) finishBreath();
      else breatheIn();
    }, 6000);
  }

  function stopBreath(silent = false) {
    breathRunning = false;
    clearBreathTimer();
    if (breathOrb) breathOrb.classList.remove("is-in", "is-out");
    if (breathText) breathText.textContent = "停下也没关系。";
    if (breathCount) breathCount.textContent = "猫猫也经常偷懒";
    if (breathToggle) breathToggle.textContent = "再试一次";
    if (!silent) Sound.click();
  }

  function startBreath() {
    breathRunning = true;
    breathCycle = 1;
    if (breathToggle) breathToggle.textContent = "停下";
    breatheIn();
  }

  if (breathToggle) {
    breathToggle.addEventListener("click", () => {
      if (breathRunning) stopBreath();
      else startBreath();
    });
  }

  /* ───────────────────────── 捏软糖 ───────────────────────── */

  const squishBlob = $("#squishBlob");
  const squishTotal = $("#squishTotal");
  let squishCount = 0;
  let squishPressing = false;

  function buildSquish() {
    squishCount = 0;
    if (squishTotal) squishTotal.textContent = "0";
    if (squishBlob) {
      squishBlob.classList.remove("is-pressed");
      squishBlob.style.setProperty("--sx", "0px");
      squishBlob.style.setProperty("--sy", "0px");
      squishBlob.style.setProperty("--sx-scale", "1");
      squishBlob.style.setProperty("--sy-scale", "1");
    }
  }

  function squishOnce() {
    squishCount += 1;
    if (squishTotal) squishTotal.textContent = String(squishCount);
    Sound.squish();
    buzz(5);
  }

  if (squishBlob) {
    squishBlob.addEventListener(
      "pointerdown",
      (event) => {
        squishPressing = true;
        squishBlob.classList.add("is-pressed");
        if (event.cancelable) event.preventDefault();
        try { squishBlob.setPointerCapture(event.pointerId); } catch (err) {}
        squishOnce();
      },
      { passive: false }
    );
    squishBlob.addEventListener(
      "pointermove",
      (event) => {
        if (!squishPressing) return;
        const rect = squishBlob.getBoundingClientRect();
        const dx = Math.max(-24, Math.min(24, (event.clientX - (rect.left + rect.width / 2)) * 0.28));
        const dy = Math.max(-18, Math.min(18, (event.clientY - (rect.top + rect.height / 2)) * 0.22));
        squishBlob.style.setProperty("--sx", `${dx.toFixed(1)}px`);
        squishBlob.style.setProperty("--sy", `${dy.toFixed(1)}px`);
        squishBlob.style.setProperty("--sx-scale", String(1 + Math.abs(dx) / 260));
        squishBlob.style.setProperty("--sy-scale", String(1 - Math.abs(dy) / 900));
      },
      { passive: true }
    );
    const release = () => {
      squishPressing = false;
      if (!squishBlob) return;
      squishBlob.classList.remove("is-pressed");
      squishBlob.style.setProperty("--sx", "0px");
      squishBlob.style.setProperty("--sy", "0px");
      squishBlob.style.setProperty("--sx-scale", "1");
      squishBlob.style.setProperty("--sy-scale", "1");
    };
    window.addEventListener("pointerup", release);
    window.addEventListener("pointercancel", release);
    squishBlob.addEventListener("keydown", (event) => {
      if (event.key !== "Enter" && event.key !== " ") return;
      event.preventDefault();
      squishBlob.classList.add("is-pressed");
      window.setTimeout(() => squishBlob.classList.remove("is-pressed"), 150);
      squishOnce();
    });
  }

  /* ───────────────────────── 吹蒲公英 ───────────────────────── */

  const dandelionStage = $("#dandelionStage");
  const dandelionSeeds = $("#dandelionSeeds");
  const dandelionLeft = $("#dandelionLeft");
  const dandelionBlow = $("#dandelionBlow");
  let dandelionRemaining = 24;
  const dandelionSeedNodes = [];

  function buildDandelion() {
    if (!dandelionSeeds) return;
    dandelionSeeds.innerHTML = "";
    dandelionSeedNodes.length = 0;
    dandelionRemaining = 24;
    if (dandelionLeft) dandelionLeft.textContent = "24";
    if (dandelionBlow) dandelionBlow.textContent = "吹一下";
    for (let i = 0; i < 24; i += 1) {
      const angle = (Math.PI * 2 * i) / 24 + (Math.random() - 0.5) * 0.15;
      const radius = 46 + Math.random() * 62;
      const x = Math.cos(angle) * radius;
      const y = Math.sin(angle) * radius;
      const seed = document.createElement("span");
      seed.className = "dandelion-seed";
      seed.style.left = `calc(50% + ${x.toFixed(1)}px)`;
      seed.style.top = `calc(41% + ${y.toFixed(1)}px)`;
      seed.style.setProperty("--angle", `${(angle * 180) / Math.PI + 90}deg`);
      seed.style.setProperty("--dx", `${(Math.cos(angle) * 80).toFixed(0)}px`);
      seed.style.setProperty("--dy", `${(Math.sin(angle) * 80 - 20).toFixed(0)}px`);
      dandelionSeeds.appendChild(seed);
      dandelionSeedNodes.push(seed);
    }
  }

  function blowDandelion() {
    if (!dandelionSeeds) return;
    if (dandelionRemaining <= 0) {
      buildDandelion();
      Sound.click();
      return;
    }
    const alive = dandelionSeedNodes.filter((seed) => !seed.classList.contains("is-blown"));
    const count = Math.min(alive.length, 3 + Math.floor(Math.random() * 3));
    for (let i = 0; i < count; i += 1) {
      const seed = alive[i];
      seed.classList.add("is-blown");
      window.setTimeout(() => seed.remove(), 800);
    }
    dandelionRemaining = Math.max(0, dandelionRemaining - count);
    if (dandelionLeft) dandelionLeft.textContent = String(dandelionRemaining);
    Sound.whoosh();
    if (dandelionRemaining === 0) {
      if (dandelionBlow) dandelionBlow.textContent = "再长一朵";
      Sound.chime();
    }
  }

  if (dandelionStage) {
    dandelionStage.addEventListener("pointerdown", (event) => {
      if (event.cancelable) event.preventDefault();
      blowDandelion();
    });
  }
  if (dandelionBlow) {
    dandelionBlow.addEventListener("click", blowDandelion);
  }

  /* ───────────────────────── 给猫猫留句话 ───────────────────────── */

  const noteEl = $("#note");
  const noteCount = $("#noteCount");
  const saveNote = $("#saveNote");
  const noteDone = $("#noteDone");
  let noteTimer = null;

  function updateNoteCount() {
    if (!noteEl || !noteCount) return;
    noteCount.textContent = String(noteEl.value.length);
  }

  if (noteEl) {
    noteEl.value = state.note;
    updateNoteCount();
    noteEl.addEventListener("input", () => {
      updateNoteCount();
      window.clearTimeout(noteTimer);
      noteTimer = window.setTimeout(() => {
        state.note = noteEl.value;
        saveState();
      }, 500);
    });
  }

  if (saveNote) {
    saveNote.addEventListener("click", () => {
      if (noteEl) state.note = noteEl.value;
      saveState();
      Sound.chime();
      if (noteDone) noteDone.textContent = state.note.trim() ? "夹好了。只有你和这台手机知道。" : "空白的也可以。猫猫收下了。";
      showToast("夹进本子啦。", 1800);
    });
  }

  /* ───────────────────────── 进门声明 ───────────────────────── */

  const noticeModal = $("#noticeModal");
  const noticeOk = $("#noticeOk");

  function markNoticeSeen() {
    if (state.noticeSeen) return;
    state.noticeSeen = true;
    saveState();
  }

  if (noticeModal && noticeOk) {
    noticeOk.addEventListener("click", () => {
      markNoticeSeen();
      noticeModal.close();
    });
    noticeModal.addEventListener("close", markNoticeSeen);
    noticeModal.addEventListener("cancel", markNoticeSeen);
    if (!state.noticeSeen) {
      window.setTimeout(() => {
        if (!noticeModal.open) {
          try { noticeModal.showModal(); } catch (err) {}
        }
      }, 420);
    }
  }

  /* ───────────────────────── 版本检查 ───────────────────────── */

  const versionBlocks = $$("[data-version-check]");
  let versionChecking = false;

  function paintVersion(status, refreshVersion = "") {
    versionBlocks.forEach((block) => {
      const label = block.querySelector(".version-check__label");
      const statusEl = block.querySelector(".version-check__status");
      const refresh = block.querySelector(".version-check__refresh");
      if (label) label.textContent = APP_VERSION_LABEL;
      if (statusEl) statusEl.textContent = status;
      if (refresh) {
        if (refreshVersion) {
          refresh.hidden = false;
          refresh.href = `?v=${encodeURIComponent(refreshVersion)}`;
          refresh.textContent = `有新版本 ${refreshVersion}，刷新`;
        } else {
          refresh.hidden = true;
          refresh.removeAttribute("href");
          refresh.textContent = "有新版本，刷新";
        }
      }
    });
  }

  async function checkVersion() {
    if (versionChecking || !versionBlocks.length) return;
    versionChecking = true;
    paintVersion("检查中…");
    try {
      const response = await fetch(`version.json?t=${Date.now()}`, { cache: "no-store" });
      if (!response.ok) throw new Error("version fetch failed");
      const data = await response.json();
      const remoteVersion = String(data.version || "");
      if (!remoteVersion) throw new Error("empty version");
      if (remoteVersion === APP_VERSION) {
        paintVersion("已是最新版本");
      } else {
        paintVersion(`发现新版本 ${data.label || remoteVersion}`, remoteVersion);
      }
    } catch (err) {
      paintVersion("没检查到，先这样用也可以");
    } finally {
      versionChecking = false;
    }
  }

  versionBlocks.forEach((block) => {
    const button = block.querySelector(".version-check__btn");
    if (button) button.addEventListener("click", checkVersion);
  });

  /* ───────────────────────── PWA ───────────────────────── */

  if ("serviceWorker" in navigator) {
    const local = ["localhost", "127.0.0.1"].includes(window.location.hostname);
    if (window.location.protocol === "https:" || local) {
      window.addEventListener("load", () => {
        navigator.serviceWorker.register("sw.js").catch(() => {});
      });
    }
  }
})();