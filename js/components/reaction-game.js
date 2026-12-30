/**
 * Lights Out — reaction test
 * A five-light race start. Lights come on one by one, go out at a random
 * moment and the player launches. Best time is kept in localStorage.
 */

const BEST_KEY = 'lo-best-ms';

const VERDICTS = [
  { max: 180, text: 'Whoa, seriously quick reflexes.' },
  { max: 220, text: 'Really fast start.' },
  { max: 260, text: 'Nice and clean.' },
  { max: 320, text: 'Pretty good — try beating it.' },
  { max: Infinity, text: 'A bit slow this time. Give it another shot.' }
];

function verdictFor(ms) {
  return VERDICTS.find(v => ms < v.max).text;
}

function readBest() {
  try {
    const raw = Number(localStorage.getItem(BEST_KEY));
    return Number.isFinite(raw) && raw > 0 ? raw : null;
  } catch {
    return null;
  }
}

function saveBest(ms) {
  try {
    localStorage.setItem(BEST_KEY, String(ms));
  } catch {
    // Ignore storage errors (e.g., private browsing / blocked site data)
  }
}

function format(ms) {
  return `${Math.round(ms)} ms`;
}

export function initReactionGame() {
  const lights = document.getElementById('lo-lights');
  const button = document.getElementById('lo-btn');
  if (!lights || !button) return;

  const bulbs = Array.from(lights.querySelectorAll('.lo-bulb'));
  const lastEl = document.getElementById('lo-last');
  const bestEl = document.getElementById('lo-best');
  const verdictEl = document.getElementById('lo-verdict');

  if (!bulbs.length) return;

  let state = 'idle'; // idle | arming | lights | go
  let startAt = 0;
  let timers = [];

  const clearTimers = () => {
    timers.forEach(clearTimeout);
    timers = [];
  };

  const later = (fn, ms) => {
    timers.push(setTimeout(fn, ms));
  };

  const paint = (onCount, mode) => {
    bulbs.forEach((bulb, i) => {
      bulb.classList.toggle('on', i < onCount);
      bulb.classList.toggle('go', mode === 'go');
    });
  };

  const say = (text) => {
    if (verdictEl) verdictEl.textContent = text;
  };

  const setButton = (text, armed = false) => {
    button.textContent = text;
    button.classList.toggle('is-armed', armed);
  };

  const paintBest = () => {
    if (!bestEl) return;
    const best = readBest();
    bestEl.textContent = best === null ? '--' : format(best);
  };

  const root = document.getElementById('lights-out') || button.closest('.lights-out');
  const setState = (next) => {
    if (root) root.dataset.state = next;
  };

  const reset = (text, uiState = 'idle') => {
    clearTimers();
    state = 'idle';
    setState(uiState);
    paint(0);
    setButton('Start');
    if (text) say(text);
  };

  const launch = () => {
    state = 'go';
    setState('go');
    startAt = performance.now();
    paint(bulbs.length, 'go');
    setButton('Click now!');
    say('GO! Hit the button now!');
    later(() => paint(0), 450);
  };

  const startRun = () => {
    state = 'arming';
    setState('waiting');
    paint(0);
    setButton('Hold on…', true);
    say('Wait for all 5 red lights, then click the moment they go out.');

    const firstLight = 900 + Math.random() * 1700;
    bulbs.forEach((_, i) => {
      later(() => {
        if (state !== 'arming' && state !== 'lights') return;
        state = 'lights';
        paint(i + 1);
      }, firstLight + i * 480);
    });

    // Real F1-style unpredictable lights-out hold: anywhere from 0.2s to 3.5s after the 5th light
    const lightsOutHold = 200 + Math.random() * 3300;
    const allLightsOnAt = firstLight + (bulbs.length - 1) * 480;
    later(() => {
      if (state !== 'arming' && state !== 'lights') return;
      launch();
    }, allLightsOnAt + lightsOutHold);
  };

  const score = () => {
    const ms = performance.now() - startAt;
    state = 'idle';
    setState('done');
    paint(0);
    if (lastEl) lastEl.textContent = format(ms);

    const best = readBest();
    if (best === null || ms < best) {
      saveBest(ms);
      paintBest();
      say(`New best: ${format(ms)} — ${verdictFor(ms)}`);
    } else {
      say(`${format(ms)} — ${verdictFor(ms)}`);
    }
    setButton('Try again');
  };

  button.addEventListener('click', () => {
    switch (state) {
      case 'idle':
        startRun();
        break;
      case 'arming':
      case 'lights':
        reset('Too early! Wait until the lights go out before clicking.', 'fault');
        break;
      case 'go':
        score();
        break;
    }
  });

  paintBest();
  reset('Ready when you are — press Start to begin.');
}
