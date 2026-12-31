/**
 * Scroll Reveal Component
 * Handles staggered IntersectionObserver reveals.
 */

export function initScrollReveal() {
  const prefersReducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const selector = [
    '.section-title',
    '.section-subtitle',
    '.subsection-title',
    '.showcase-heading',
    '.projects-status-legend',
    '.lights-out',
    '.about-content',
    '.timeline-item',
    '.post-card',
    '.hobby-card',
    '.info-card',
    '.achievement-card',
    '.blog-post',
    '.category-section'
  ].join(', ');

  const revealElements = Array.from(document.querySelectorAll(selector));

  if (prefersReducedMotion) {
    revealElements.forEach(el => {
      el.classList.add('reveal-on-scroll', 'reveal-active', 'reveal-settled');
    });
    document.querySelectorAll('.skills-grid').forEach(el => el.classList.add('animate'));
    return;
  }

  const revealObserver = new IntersectionObserver((entries, observer) => {
    const visible = entries
      .filter(entry => entry.isIntersecting)
      .map(entry => entry.target);

    if (!visible.length) return;

    visible.forEach((el, idx) => {
      const delay = Math.min(idx * 35, 210);
      el.style.setProperty('--reveal-delay', `${delay}ms`);
      el.classList.add('reveal-active');
      observer.unobserve(el);

      // Release will-change once the animation finishes
      window.setTimeout(() => {
        el.classList.add('reveal-settled');
        el.style.removeProperty('--reveal-delay');
      }, delay + 420);
    });
  }, {
    threshold: 0.08,
    rootMargin: '0px 0px -30px 0px'
  });

  revealElements.forEach(el => {
    if (el.classList.contains('reveal-active')) return;
    el.classList.add('reveal-on-scroll');
    revealObserver.observe(el);
  });
}
