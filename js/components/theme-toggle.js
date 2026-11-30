/**
 * Theme Toggle Component
 * Modern color-scheme toggle backed by <meta name="color-scheme"> and localStorage,
 * syncing across browser tabs via the window `storage` event.
 */

const STORAGE_KEY = 'color-scheme';

function getColorSchemeMeta() {
  let meta = document.querySelector('meta[name="color-scheme"]');
  if (!meta) {
    meta = document.createElement('meta');
    meta.name = 'color-scheme';
    meta.content = 'light dark';
    document.head.appendChild(meta);
  }
  return meta;
}

function getSystemScheme() {
  return window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light';
}

function applyScheme(storedScheme, themeIcon) {
  const meta = getColorSchemeMeta();
  meta.content = storedScheme ?? 'light dark';
  const effective = storedScheme ?? getSystemScheme();
  if (themeIcon) {
    themeIcon.className = effective === 'dark' ? 'fas fa-sun' : 'fas fa-moon';
  }
}

export function initThemeToggle() {
  const themeToggle = document.querySelector('.theme-toggle');
  const themeIcon = themeToggle?.querySelector('i');
  if (!themeToggle || !themeIcon) return;

  let stored = null;
  try {
    stored = localStorage.getItem(STORAGE_KEY);
  } catch {
    stored = null;
  }

  applyScheme(stored, themeIcon);

  themeToggle.addEventListener('click', () => {
    const systemScheme = getSystemScheme();
    const rendered = stored ?? systemScheme;
    const target = rendered === 'dark' ? 'light' : 'dark';

    if (target === systemScheme) {
      stored = null;
      try {
        localStorage.removeItem(STORAGE_KEY);
      } catch {
        // Storage unavailable; still apply in-memory
      }
    } else {
      stored = target;
      try {
        localStorage.setItem(STORAGE_KEY, target);
      } catch {
        // Storage unavailable; still apply in-memory
      }
    }

    applyScheme(stored, themeIcon);
  });

  window.addEventListener('storage', (e) => {
    if (e.key !== STORAGE_KEY) return;
    stored = e.newValue;
    applyScheme(stored, themeIcon);
  });
}
