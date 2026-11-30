/**
 * 3D Tilt Effect Component
 * Adds subtle 3D parallax tilt to cards on fine-pointer hover using O(1)
 * event delegation (`closest()`) and rAF batching (zero layout thrashing).
 */

const CARD_SELECTOR = '.post-card, .achievement-card, .blog-post';

export function init3DTilt() {
  const reducedMotionQuery = window.matchMedia('(prefers-reduced-motion: reduce)');
  const isCoarsePointer = window.matchMedia('(pointer: coarse)').matches;
  if (reducedMotionQuery.matches || isCoarsePointer) return;

  let currentTiltCard = null;
  let pendingEvent = null;
  let rafId = null;

  const resetCard = (card) => {
    card.style.transition = 'transform 0.5s ease, box-shadow 0.5s ease';
    card.style.transform = 'perspective(1000px) rotateX(0deg) rotateY(0deg) scale3d(1, 1, 1)';
  };

  const applyTilt = () => {
    rafId = null;
    if (!pendingEvent) return;
    const e = pendingEvent;
    pendingEvent = null;

    const card = e.target instanceof Element ? e.target.closest(CARD_SELECTOR) : null;

    if (currentTiltCard && currentTiltCard !== card) {
      resetCard(currentTiltCard);
      currentTiltCard = null;
    }

    if (!card) return;

    currentTiltCard = card;
    const rect = card.getBoundingClientRect();
    if (!rect.width || !rect.height) return;

    const x = e.clientX - rect.left;
    const y = e.clientY - rect.top;
    const centerX = rect.width / 2;
    const centerY = rect.height / 2;

    const maxRotation = 8;
    const rotateX = ((centerY - y) / centerY) * maxRotation;
    const rotateY = ((x - centerX) / centerX) * maxRotation;

    card.style.transition = 'transform 0.15s ease-out, box-shadow 0.15s ease-out';
    card.style.transform = `perspective(1000px) rotateX(${rotateX}deg) rotateY(${rotateY}deg) scale3d(1.02, 1.02, 1.02)`;
  };

  document.addEventListener('pointermove', (e) => {
    if (e.pointerType === 'touch' || reducedMotionQuery.matches) return;
    pendingEvent = e;
    if (!rafId) {
      rafId = requestAnimationFrame(applyTilt);
    }
  }, { passive: true });

  document.addEventListener('mouseleave', () => {
    if (rafId) {
      cancelAnimationFrame(rafId);
      rafId = null;
    }
    pendingEvent = null;
    if (currentTiltCard) {
      resetCard(currentTiltCard);
      currentTiltCard = null;
    }
  });
}
