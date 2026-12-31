/**
 * Scroll Reveal & Progress Component
 * Handles staggered IntersectionObserver reveals and a silky top scroll progress bar.
 */

function initScrollProgress() {
  if (document.getElementById('scroll-progress')) return;
  const bar = document.createElement('div');
  bar.id = 'scroll-progress';
  bar.className = 'scroll-progress';
  bar.setAttribute('aria-hidden', 'true');
  document.body.appendChild(bar);

  let ticking = false;
  const update = () => {
    const doc = document.documentElement;
    const maxScroll = doc.scrollHeight - window.innerHeight;
    const progress = maxScroll > 0 ? Math.min(1, Math.max(0, window.scrollY / maxScroll)) : 0;
    bar.style.transform = `scaleX(${progress})`;
    ticking = false;
  };

  window.addEventListener('scroll', () => {
    if (!ticking) {
      ticking = true;
      requestAnimationFrame(update);
    }
  }, { passive: true });
  window.addEventListener('resize', update, { passive: true });
  update();
}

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

  initScrollProgress();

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
