/**
 * Custom Cursor Component
 * Compositor-friendly custom cursor using CSS `translate` (no layout-thrashing
 * left/top writes) and pointerover/pointerout delegation (no MutationObserver).
 */

const INTERACTIVE_SELECTOR =
  'a, button, [role="button"], .post-card, .achievement-card, .blog-post, .nav-link, .btn, .close-btn';

export function initCustomCursor() {
  const reducedMotionQuery = window.matchMedia('(prefers-reduced-motion: reduce)');
  const isCoarsePointer = window.matchMedia('(pointer: coarse)').matches;

  if (reducedMotionQuery.matches || isCoarsePointer) {
    return;
  }

  const dot = document.querySelector('.custom-cursor-dot');
  const outline = document.querySelector('.custom-cursor-outline');
  if (!dot || !outline) return;

  // Only now is it safe to hide the native cursor (see main.css).
  document.documentElement.classList.add('has-custom-cursor');

  let mouseX = -100;
  let mouseY = -100;
  let outlineX = -100;
  let outlineY = -100;
  let isMouseMoving = false;
  let animationFrameId = null;

  dot.style.opacity = '0';
  outline.style.opacity = '0';
  dot.style.translate = '-100px -100px';
  outline.style.translate = '-100px -100px';

  function animateOutline() {
    outlineX += (mouseX - outlineX) * 0.15;
    outlineY += (mouseY - outlineY) * 0.15;

    outline.style.translate = `${outlineX}px ${outlineY}px`;

    const distance = Math.hypot(mouseX - outlineX, mouseY - outlineY);
    if (isMouseMoving || distance > 0.5) {
      animationFrameId = requestAnimationFrame(animateOutline);
    } else {
      animationFrameId = null;
    }
  }

  window.addEventListener('pointermove', (e) => {
    if (e.pointerType === 'touch') return;
    mouseX = e.clientX;
    mouseY = e.clientY;

    dot.style.translate = `${mouseX}px ${mouseY}px`;

    if (!isMouseMoving) {
      isMouseMoving = true;
      dot.style.opacity = '1';
      outline.style.opacity = '1';

      if (!animationFrameId) {
        animationFrameId = requestAnimationFrame(animateOutline);
      }
    }
  }, { passive: true });

  document.addEventListener('mouseleave', () => {
    dot.style.opacity = '0';
    outline.style.opacity = '0';
    isMouseMoving = false;
  });

  // Event delegation for hover morph states (covers dynamically rendered cards too)
  document.addEventListener('pointerover', (e) => {
    if (e.target instanceof Element && e.target.closest(INTERACTIVE_SELECTOR)) {
      dot.classList.add('hover');
      outline.classList.add('hover');
    }
  }, { passive: true });

  document.addEventListener('pointerout', (e) => {
    if (
      e.target instanceof Element &&
      e.target.closest(INTERACTIVE_SELECTOR) &&
      !(e.relatedTarget instanceof Element && e.relatedTarget.closest(INTERACTIVE_SELECTOR))
    ) {
      dot.classList.remove('hover');
      outline.classList.remove('hover');
    }
  }, { passive: true });

  // Respect live reduced-motion preference changes
  reducedMotionQuery.addEventListener('change', (e) => {
    if (e.matches) {
      document.documentElement.classList.remove('has-custom-cursor');
      dot.style.display = 'none';
      outline.style.display = 'none';
      if (animationFrameId) {
        cancelAnimationFrame(animationFrameId);
        animationFrameId = null;
      }
    }
  });
}
