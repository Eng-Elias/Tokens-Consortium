/* ================================================================
   TOKENS CONSORTIUM // ORBITAL — script.js
   - Theme toggle (Nightside / Daylight), persisted
   - Day nav: auto-scroll active day into view, smooth
   - Read aloud: per-character voices, section queue, pause/resume
     with localStorage position memory, pause dialog UX
   - Keyboard shortcuts
   ================================================================ */
(function () {
  'use strict';

  /* ------------------------------------------------------------------
     VOICE PROFILES
     Per-character Web Speech API voice configuration.
     ------------------------------------------------------------------ */
  const VOICE_PROFILES = {
    vera:      { rate: 0.92, pitch: 1.00 },
    vex:       { rate: 0.95, pitch: 0.82 },
    rania:     { rate: 1.05, pitch: 1.05 },
    axis7:     { rate: 1.10, pitch: 0.40 },
    archivist: { rate: 0.82, pitch: 0.70 },
    jinho:     { rate: 0.95, pitch: 0.95 },
    tomas:     { rate: 1.10, pitch: 1.05 },
    alexios:   { rate: 1.00, pitch: 0.90 },
    lev:       { rate: 0.96, pitch: 1.00 }
  };

  /* ------------------------------------------------------------------
     STATE
     ------------------------------------------------------------------ */
  const LS_THEME   = 'orbital.theme';
  const LS_OPEN    = 'orbital.openEvents';
  const LS_PAUSE   = 'orbital.pauseState';   // { sectionKey, charIndex, charLength, text, ts }
  const LS_DAY     = 'orbital.lastDay';

  const state = {
    theme: loadTheme(),
    reading: false,
    paused: false,
    queue: [],          // [{ sectionKey, items: [{char, type, text, el}], charIndex, pausedAt }]
    queueIndex: 0,
    currentLine: null,
    currentSection: null,
    currentUtter: null,
    voices: [],
    voicesLoaded: false,
    pendingResume: null  // { sectionKey, charIndex, text, items }
  };

  function loadTheme() {
    const t = localStorage.getItem(LS_THEME);
    return (t === 'daylight' || t === 'nightside') ? t : 'nightside';
  }
  function saveTheme(t) { try { localStorage.setItem(LS_THEME, t); } catch (e) {} }

  function loadOpen() {
    try {
      const a = JSON.parse(localStorage.getItem(LS_OPEN) || '[]');
      return Array.isArray(a) ? a : [];
    } catch (e) { return []; }
  }
  function saveOpen(arr) { try { localStorage.setItem(LS_OPEN, JSON.stringify(arr)); } catch (e) {} }

  function loadPause() {
    try {
      const p = JSON.parse(localStorage.getItem(LS_PAUSE) || 'null');
      return p && typeof p === 'object' ? p : null;
    } catch (e) { return null; }
  }
  function savePause(p) { try { if (p) localStorage.setItem(LS_PAUSE, JSON.stringify(p)); else localStorage.removeItem(LS_PAUSE); } catch (e) {} }

  /* ------------------------------------------------------------------
     THEME
     ------------------------------------------------------------------ */
  function applyTheme(t) {
    document.documentElement.setAttribute('data-theme', t);
    const lbl = document.getElementById('themeLabel');
    if (lbl) lbl.textContent = (t === 'nightside') ? 'Daylight' : 'Nightside';
    state.theme = t;
  }
  function toggleTheme() {
    const next = (state.theme === 'nightside') ? 'daylight' : 'nightside';
    applyTheme(next);
    saveTheme(next);
  }

  /* ------------------------------------------------------------------
     DAY NAV
     Auto-scroll active day into view on page load.
     Smooth keyboard navigation.
     ------------------------------------------------------------------ */
  function scrollActiveDayIntoView() {
    const track = document.getElementById('dayNavTrack');
    if (!track) return;
    const active = track.querySelector('.day-chip.active');
    if (!active) return;
    // Wait a frame so layout is final.
    requestAnimationFrame(() => {
      try {
        active.scrollIntoView({ behavior: 'smooth', inline: 'center', block: 'nearest' });
      } catch (e) {
        // fallback for browsers without smooth options
        const rect = active.getBoundingClientRect();
        const trackRect = track.getBoundingClientRect();
        track.scrollLeft += rect.left - trackRect.left - (trackRect.width / 2) + (rect.width / 2);
      }
    });
  }

  /* ------------------------------------------------------------------
     EVENT EXPAND/COLLAPSE
     ------------------------------------------------------------------ */
  function bindEventToggles() {
    const openIds = loadOpen();
    document.querySelectorAll('.event').forEach(el => {
      const id = el.getAttribute('data-event-id');
      if (openIds.indexOf(id) !== -1) el.classList.add('open');
    });

    document.addEventListener('click', e => {
      const head = e.target.closest('.event-head');
      if (!head) return;
      // Avoid double-toggling when clicking the inner button
      if (e.target.closest('button') && !e.target.closest('[data-toggle]')) return;
      const ev = head.closest('.event');
      if (!ev) return;
      toggleEvent(ev);
    });

    document.addEventListener('keydown', e => {
      if (e.key !== 'Enter' && e.key !== ' ') return;
      const head = e.target.closest && e.target.closest('.event-head');
      if (!head) return;
      const ev = head.closest('.event');
      if (ev) {
        e.preventDefault();
        toggleEvent(ev);
      }
    });
  }

  function toggleEvent(evEl) {
    const id = evEl.getAttribute('data-event-id');
    const isOpen = evEl.classList.toggle('open');
    const head = evEl.querySelector('.event-head');
    if (head) head.setAttribute('aria-expanded', isOpen ? 'true' : 'false');
    const lbl = evEl.querySelector('.toggle-text');
    if (lbl) lbl.textContent = isOpen ? 'Collapse' : 'Expand';
    const openIds = loadOpen();
    if (isOpen && openIds.indexOf(id) === -1) {
      openIds.push(id);
      saveOpen(openIds);
    }
  }

  /* ------------------------------------------------------------------
     VOICE LOADING
     ------------------------------------------------------------------ */
  function loadVoices() {
    if (!('speechSynthesis' in window)) { state.voices = []; return; }
    state.voices = window.speechSynthesis.getVoices() || [];
    state.voicesLoaded = state.voices.length > 0;
  }
  if ('speechSynthesis' in window) {
    window.speechSynthesis.onvoiceschanged = loadVoices;
    loadVoices();
  }

  function pickVoice(characterKey) {
    if (!state.voices || !state.voices.length) {
      if ('speechSynthesis' in window) {
        state.voices = window.speechSynthesis.getVoices() || [];
      }
      if (!state.voices.length) return null;
    }
    return state.voices[0] || null;
  }

  /* ------------------------------------------------------------------
     READ-ALOUD ENGINE
     Queue: array of { sectionKey, items }
       item: { char, type, text, el, profile }
     ------------------------------------------------------------------ */
  function buildItemFromElement(el) {
    const char = el.getAttribute('data-read-char')
                 || el.getAttribute('data-read-line')
                 || 'narrator';
    const textEl = el.querySelector('.line-text, p, .takeaway, li, .tease, .paper-why');
    const rawText = textEl ? textEl.innerText : el.innerText;
    // Strip any leftover markup. innerText is plain text.
    const text = (rawText || '').trim();
    if (!text) return null;
    const profile = VOICE_PROFILES[char] || { rate: 1.0, pitch: 1.0 };
    return { char, type: 'line', text, el, profile };
  }

  function buildItemFromContainer(container, fallbackChar) {
    const items = [];
    if (!container) return items;
    const lines = container.querySelectorAll('.line, p, li, .paper-why');
    lines.forEach(el => {
      const it = buildItemFromElement(el);
      if (it) items.push(it);
    });
    return items;
  }

  function buildDayQueue() {
    const queue = [];

    const intro = document.querySelector('.briefing .overview');
    if (intro) {
      const items = buildItemFromContainer(intro, 'narrator');
      if (items.length) queue.push({ sectionKey: 'intro', items });
    }

    document.querySelectorAll('.event').forEach((ev, i) => {
      const id = ev.getAttribute('data-event-id') || ('e' + i);
      const items = buildItemFromContainer(ev, 'narrator');
      if (items.length) queue.push({ sectionKey: 'event:' + id, items });
    });

    const sumKey = document.querySelector('.takeaways');
    if (sumKey) {
      const items = buildItemFromContainer(sumKey, 'narrator');
      if (items.length) queue.push({ sectionKey: 'summary-key', items });
    }
    const sumQ = document.querySelector('.open-q');
    if (sumQ) {
      const items = buildItemFromContainer(sumQ, 'narrator');
      if (items.length) queue.push({ sectionKey: 'summary-questions', items });
    }
    const sumTease = document.querySelector('.tease');
    if (sumTease) {
      const items = buildItemFromContainer(sumTease, 'narrator');
      if (items.length) queue.push({ sectionKey: 'summary-tease', items });
    }
    return queue;
  }

  function buildSectionQueue(section) {
    if (section === 'intro') {
      const c = document.querySelector('.briefing .overview');
      return c ? [{ sectionKey: 'intro', items: buildItemFromContainer(c, 'narrator') }] : [];
    }
    if (section === 'summary') {
      const out = [];
      const k = document.querySelector('.takeaways');
      if (k && k.children.length) out.push({ sectionKey: 'summary-key', items: buildItemFromContainer(k, 'narrator') });
      const q = document.querySelector('.open-q');
      if (q && q.children.length) out.push({ sectionKey: 'summary-questions', items: buildItemFromContainer(q, 'narrator') });
      const t = document.querySelector('.tease');
      if (t) out.push({ sectionKey: 'summary-tease', items: buildItemFromContainer(t, 'narrator') });
      return out;
    }
    return [];
  }

  function buildEventQueue(eventId) {
    const ev = document.querySelector('.event[data-event-id="' + eventId + '"]');
    if (!ev) return [];
    return [{ sectionKey: 'event:' + eventId, items: buildItemFromContainer(ev, 'narrator') }];
  }

  function speakItem(item, onEnd) {
    if (!('speechSynthesis' in window)) {
      if (onEnd) onEnd();
      return;
    }
    cancelCurrentUtter();
    const utter = new SpeechSynthesisUtterance(item.text);
    utter.rate  = item.profile.rate;
    utter.pitch = item.profile.pitch;
    const voice = pickVoice(item.char);
    if (voice) utter.voice = voice;
    utter.onend = () => {
      if (onEnd) onEnd();
    };
    utter.onerror = () => {
      if (onEnd) onEnd();
    };
    utter.onboundary = (ev) => {
      if (typeof ev.charIndex === 'number') {
        state.currentCharIndex = ev.charIndex;
      }
    };
    state.currentUtter = utter;
    state.currentSection = item._sectionKey;
    state.currentLine = item.el;
    setReadingLine(item.el);
    window.speechSynthesis.speak(utter);
  }

  function cancelCurrentUtter() {
    if (!('speechSynthesis' in window)) return;
    if (state.currentUtter) {
      try {
        state.currentUtter.onend = null;
        state.currentUtter.onerror = null;
        state.currentUtter.onboundary = null;
      } catch (e) {}
    }
    window.speechSynthesis.cancel();
    state.currentUtter = null;
  }

  function clearReadingLine() {
    if (state.currentLine) {
      state.currentLine.classList.remove('reading');
      state.currentLine = null;
    }
  }
  function setReadingLine(el) {
    clearReadingLine();
    if (el) {
      el.classList.add('reading');
      try { el.scrollIntoView({ behavior: 'smooth', block: 'center' }); } catch (e) {}
    }
  }

  /* ------------------------------------------------------------------
     READING FLOW
     ------------------------------------------------------------------ */
  function readDay() {
    if (state.reading) return;
    const queue = buildDayQueue();
    if (!queue.length) return;
    state.queue = queue;
    state.queueIndex = 0;
    state.reading = true;
    state.paused = false;
    savePause(null);
    showBanner('Reading');
    setListenAll(true);
    playSection(0);
  }

  function readSection(section) {
    if (state.reading) return;
    const queue = buildSectionQueue(section);
    if (!queue.length) return;
    state.queue = queue;
    state.queueIndex = 0;
    state.reading = true;
    state.paused = false;
    savePause(null);
    showBanner('Reading ' + sectionLabel(section));
    setListenAll(true);
    playSection(0);
  }

  function readEvent(eventId) {
    if (state.reading) return;
    const queue = buildEventQueue(eventId);
    if (!queue.length) return;
    // Make sure the event is expanded
    const ev = document.querySelector('.event[data-event-id="' + eventId + '"]');
    if (ev && !ev.classList.contains('open')) toggleEvent(ev);
    state.queue = queue;
    state.queueIndex = 0;
    state.reading = true;
    state.paused = false;
    savePause(null);
    showBanner('Reading event');
    setListenAll(true);
    playSection(0);
  }

  function playSection(qIdx) {
    if (!state.reading) return;
    if (qIdx >= state.queue.length) { stopReading(); return; }
    state.queueIndex = qIdx;
    const section = state.queue[qIdx];
    state.currentItemIdx = -1;
    state.currentCharIndex = 0;
    playNextItem();
  }

  function playNextItem() {
    if (!state.reading) return;
    const section = state.queue[state.queueIndex];
    if (!section) { stopReading(); return; }
    state.currentItemIdx = (state.currentItemIdx == null ? -1 : state.currentItemIdx) + 1;
    if (state.currentItemIdx >= section.items.length) {
      playSection(state.queueIndex + 1);
      return;
    }
    const item = section.items[state.currentItemIdx];
    item._sectionKey = section.sectionKey;
    speakItem(item, () => {
      if (!state.reading || state.paused) return;
      playNextItem();
    });
  }

  function pauseReading() {
    if (!state.reading) return;
    if (!('speechSynthesis' in window)) return;
    state.paused = true;
    // Capture current char index
    const ci = state.currentCharIndex || 0;
    const section = state.queue[state.queueIndex];
    const item = section && section.items[state.currentItemIdx];
    if (item) {
      savePause({
        sectionKey: section.sectionKey,
        itemIndex: state.currentItemIdx,
        charIndex: ci,
        ts: Date.now()
      });
    }
    try { window.speechSynthesis.pause(); } catch (e) {}
    showBanner('Paused');
  }

  function resumeReading() {
    if (!state.reading || !state.paused) return;
    state.paused = false;
    savePause(null);
    try { window.speechSynthesis.resume(); } catch (e) {
      // Some browsers don't support resume; restart from saved position
      restartFromState(state.currentItemIdx, state.currentCharIndex || 0);
    }
    showBanner('Reading');
  }

  function restartFromState(itemIdx, charIdx) {
    const section = state.queue[state.queueIndex];
    if (!section) { stopReading(); return; }
    if (itemIdx >= section.items.length) { playSection(state.queueIndex + 1); return; }
    const item = section.items[itemIdx];
    item._sectionKey = section.sectionKey;
    state.currentItemIdx = itemIdx;
    state.currentCharIndex = charIdx;
    // Create new utterance starting at charIdx
    if (!('speechSynthesis' in window)) return;
    cancelCurrentUtter();
    const newText = item.text.substring(charIdx);
    const utter = new SpeechSynthesisUtterance(newText);
    utter.rate = item.profile.rate;
    utter.pitch = item.profile.pitch;
    const voice = pickVoice(item.char);
    if (voice) utter.voice = voice;
    utter.onend = () => { if (state.reading && !state.paused) playNextItem(); };
    utter.onerror = () => { if (state.reading && !state.paused) playNextItem(); };
    utter.onboundary = (ev) => {
      if (typeof ev.charIndex === 'number') {
        state.currentCharIndex = charIdx + ev.charIndex;
      }
    };
    state.currentUtter = utter;
    setReadingLine(item.el);
    window.speechSynthesis.speak(utter);
  }

  function stopReading() {
    state.reading = false;
    state.paused = false;
    state.queue = [];
    state.queueIndex = 0;
    state.currentItemIdx = -1;
    state.currentCharIndex = 0;
    savePause(null);
    if ('speechSynthesis' in window) window.speechSynthesis.cancel();
    state.currentUtter = null;
    clearReadingLine();
    hideBanner();
    setListenAll(false);
    hidePauseDialog();
  }

  /* ------------------------------------------------------------------
     PAUSE / RESUME DIALOG (UX FIX #2)
     ------------------------------------------------------------------ */
  function showPauseDialog(sectionLabel, sectionKey) {
    const d = document.getElementById('pauseDialog');
    if (!d) return;
    const hint = document.getElementById('pauseDialogHint');
    if (hint) hint.textContent = sectionLabel ? ('In: ' + sectionLabel) : 'Picking up mid-paragraph';
    d.hidden = false;
    requestAnimationFrame(() => d.classList.add('is-visible'));
  }
  function hidePauseDialog() {
    const d = document.getElementById('pauseDialog');
    if (!d) return;
    d.classList.remove('is-visible');
    setTimeout(() => { d.hidden = true; }, 240);
  }

  function onListenClick() {
    // Determine if we are resuming from a saved pause
    if (state.reading && state.paused) {
      hidePauseDialog();
      resumeReading();
      return;
    }
    if (state.reading && !state.paused) {
      pauseReading();
      return;
    }
    // Not reading. Check for saved pause position.
    const saved = loadPause();
    if (saved && saved.sectionKey) {
      // Offer resume dialog
      showPauseDialog(sectionLabelForKey(saved.sectionKey), saved.sectionKey);
      state.pendingResume = saved;
    } else {
      readDay();
    }
  }

  function sectionLabelForKey(key) {
    if (key === 'intro') return 'Briefing';
    if (key === 'summary') return 'Summary';
    if (key === 'summary-key') return 'Key takeaways';
    if (key === 'summary-questions') return 'Open questions';
    if (key === 'summary-tease') return 'Tomorrow';
    if (key && key.indexOf('event:') === 0) return 'Event ' + key.slice(6);
    return 'Section';
  }
  function sectionLabel(section) {
    if (section === 'intro') return 'briefing';
    if (section === 'summary') return 'summary';
    return 'event';
  }

  function executeResume(saved) {
    hidePauseDialog();
    // Build the queue, then jump to saved section
    const queue = buildDayQueue();
    if (!queue.length) return;
    let qIdx = queue.findIndex(q => q.sectionKey === saved.sectionKey);
    if (qIdx < 0) qIdx = 0;
    state.queue = queue;
    state.queueIndex = qIdx;
    state.reading = true;
    state.paused = false;
    state.currentItemIdx = Math.max(0, saved.itemIndex || 0);
    state.currentCharIndex = saved.charIndex || 0;
    setListenAll(true);
    showBanner('Reading');
    // Open event if section is an event
    if (saved.sectionKey && saved.sectionKey.indexOf('event:') === 0) {
      const ev = document.querySelector('.event[data-event-id="' + saved.sectionKey.slice(6) + '"]');
      if (ev && !ev.classList.contains('open')) toggleEvent(ev);
    }
    restartFromState(state.currentItemIdx, state.currentCharIndex);
  }

  function executeRestart() {
    hidePauseDialog();
    readDay();
  }

  /* ------------------------------------------------------------------
     BANNER
     ------------------------------------------------------------------ */
  function showBanner(text) {
    const b = document.getElementById('readBanner');
    const t = document.getElementById('readBannerText');
    if (t) t.textContent = text;
    if (b) b.classList.add('show');
  }
  function hideBanner() {
    const b = document.getElementById('readBanner');
    if (b) b.classList.remove('show');
  }
  function setListenAll(active) {
    const btn = document.getElementById('listenAll');
    if (!btn) return;
    btn.classList.toggle('active', !!active);
    const lbl = btn.querySelector('.lbl');
    if (lbl) lbl.textContent = active ? 'Stop' : 'Listen';
  }

  /* ------------------------------------------------------------------
     DAY NAV CLICKS
     ------------------------------------------------------------------ */
  function bindDayNav() {
    document.addEventListener('click', e => {
      const chip = e.target.closest('.day-chip');
      if (!chip) return;
      const url = chip.getAttribute('data-url');
      if (!url) return;
      e.preventDefault();
      stopReading();
      // Save current day for later
      try { localStorage.setItem(LS_DAY, chip.getAttribute('data-day')); } catch (e) {}
      window.location.href = url;
    });
  }

  /* ------------------------------------------------------------------
     PER-EVENT LISTEN BUTTONS
     ------------------------------------------------------------------ */
  function bindListenButtons() {
    document.addEventListener('click', e => {
      const btn = e.target.closest('[data-listen]');
      if (!btn) return;
      e.preventDefault();
      e.stopPropagation();
      const kind = btn.getAttribute('data-listen');
      if (state.reading) { stopReading(); return; }
      if (kind === 'intro') readSection('intro');
      else if (kind === 'summary') readSection('summary');
      else if (kind === 'event') {
        const eid = btn.getAttribute('data-event-id');
        readEvent(eid);
      }
    });
  }

  function bindPauseDialog() {
    const d = document.getElementById('pauseDialog');
    if (!d) return;
    const res = document.getElementById('pauseResume');
    const rst = document.getElementById('pauseRestart');
    if (res) res.addEventListener('click', () => {
      const saved = state.pendingResume || loadPause();
      if (saved) executeResume(saved);
      else hidePauseDialog();
    });
    if (rst) rst.addEventListener('click', () => {
      state.pendingResume = null;
      executeRestart();
    });
  }

  /* ------------------------------------------------------------------
     KEYBOARD SHORTCUTS
     1-9: jump to first 9 days (most recent backward)
     ArrowLeft/Right: prev/next day
     R: read visible/whole day
     T: theme toggle
     Esc: stop reading
     ------------------------------------------------------------------ */
  function bindKeyboard() {
    document.addEventListener('keydown', e => {
      if (e.target && (e.target.tagName === 'INPUT' || e.target.tagName === 'TEXTAREA')) return;
      if (e.metaKey || e.ctrlKey || e.altKey) return;

      // Esc = stop
      if (e.key === 'Escape') {
        if (state.reading) { stopReading(); return; }
      }

      // T = theme
      if (e.key === 't' || e.key === 'T') {
        e.preventDefault();
        toggleTheme();
        return;
      }

      // R = read
      if (e.key === 'r' || e.key === 'R') {
        e.preventDefault();
        onListenClick();
        return;
      }

      // 1-9 = jump to day
      if (e.key >= '1' && e.key <= '9') {
        e.preventDefault();
        const num = parseInt(e.key, 10);
        const chips = document.querySelectorAll('.day-chip');
        if (num <= chips.length) {
          const target = chips[chips.length - num];
          if (target) target.click();
        }
        return;
      }

      // Arrow nav
      if (e.key === 'ArrowLeft' || e.key === 'ArrowRight') {
        const chips = Array.from(document.querySelectorAll('.day-chip'));
        const activeIdx = chips.findIndex(c => c.classList.contains('active'));
        let nextIdx;
        if (activeIdx < 0) nextIdx = 0;
        else if (e.key === 'ArrowLeft') nextIdx = Math.max(0, activeIdx - 1);
        else nextIdx = Math.min(chips.length - 1, activeIdx + 1);
        const next = chips[nextIdx];
        if (next) {
          e.preventDefault();
          next.click();
        }
      }
    });
  }

  /* ------------------------------------------------------------------
     BIND EVERYTHING
     ------------------------------------------------------------------ */
  function init() {
    applyTheme(state.theme);
    const themeBtn = document.getElementById('themeToggle');
    if (themeBtn) themeBtn.addEventListener('click', toggleTheme);
    const listenAllBtn = document.getElementById('listenAll');
    if (listenAllBtn) {
      listenAllBtn.removeAttribute('disabled');
      listenAllBtn.addEventListener('click', onListenClick);
    }
    const stopBtn = document.getElementById('readBannerStop');
    if (stopBtn) stopBtn.addEventListener('click', stopReading);

    bindEventToggles();
    bindDayNav();
    bindListenButtons();
    bindPauseDialog();
    bindKeyboard();

    // Auto-scroll the active day into view
    scrollActiveDayIntoView();
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }
})();
