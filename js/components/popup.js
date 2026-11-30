/**
 * Popup Component
 * Handles blog post modal popups using native <dialog> with progressive-enhancement
 * light dismiss (`closedby="any"` + pointer fallback) and native Sanitizer API support.
 */

import { setSafeHTML } from '../utils/sanitize.js';

export function initPopups() {
  // Close button click handlers
  document.querySelectorAll('.popup .close-btn').forEach((btn) => {
    btn.addEventListener('click', () => {
      const popup = btn.closest('.popup');
      if (popup) closePopup(popup.id);
    });
  });

  // Sync `.active` visual transition state when native <dialog> closes (via Esc, closedby, or close())
  document.querySelectorAll('dialog.popup').forEach((dialog) => {
    dialog.addEventListener('close', () => {
      dialog.classList.remove('active');
    });
  });

  // Progressive-enhancement fallback for browsers without native <dialog closedby="any">
  if (typeof HTMLDialogElement !== 'undefined' && !('closedBy' in HTMLDialogElement.prototype)) {
    const isOutsideContent = (e, dialog) => {
      const content = dialog.querySelector('.popup-content') || dialog;
      const rect = content.getBoundingClientRect();
      return (
        e.clientX < rect.left ||
        e.clientX > rect.right ||
        e.clientY < rect.top ||
        e.clientY > rect.bottom
      );
    };

    document.querySelectorAll('dialog.popup[closedby="any"]').forEach((dialog) => {
      let pressedOutside = false;
      dialog.addEventListener('pointerdown', (e) => {
        pressedOutside = isOutsideContent(e, dialog);
      });
      dialog.addEventListener('pointerup', (e) => {
        if (pressedOutside && isOutsideContent(e, dialog)) {
          dialog.close();
        }
        pressedOutside = false;
      });
    });
  }
}

function openPopup(popupId, blogId) {
  const popup = document.getElementById(popupId);
  const data = window.blogPostsData?.[blogId];

  if (!popup || !data) return;

  const titleEl = document.getElementById('popup-title');
  const metaEl = document.getElementById('popup-meta');
  const bodyEl = document.getElementById('popup-body');

  if (titleEl) titleEl.textContent = data.title;
  if (metaEl) metaEl.textContent = data.meta;
  if (bodyEl) setSafeHTML(bodyEl, data.body);

  if (popup instanceof HTMLDialogElement) {
    if (!popup.open) {
      popup.showModal();
    }
    // Trigger smooth CSS entrance transition on the next frame
    requestAnimationFrame(() => popup.classList.add('active'));
  } else {
    popup.classList.add('active');
  }
}

function closePopup(popupId) {
  const popup = document.getElementById(popupId);
  if (!popup) return;

  popup.classList.remove('active');
  if (popup instanceof HTMLDialogElement) {
    if (popup.open) popup.close();
  }
}

// Keep global helpers available for cross-module callers (e.g., 3D Trophy Room)
window.closePopup = closePopup;
window.openPopup = openPopup;
