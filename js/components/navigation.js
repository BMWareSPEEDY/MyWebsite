/**
 * Navigation Component
 * Handles section switching, mobile menu, and active states
 */

export function initNavigation() {
  const navLinks = document.querySelectorAll('.nav-link');
  const sections = document.querySelectorAll('.section');
  const mobileMenuToggle = document.querySelector('.mobile-menu-toggle');
  const navLinksContainer = document.querySelector('.nav-links');

  const switchSection = (targetSection, { pushHistory = true, scroll = true } = {}) => {
    const targetElement = document.getElementById(targetSection);
    if (!targetElement) return false;

    // Remove active class from all links and sections
    navLinks.forEach(nl => nl.classList.remove('active'));
    sections.forEach(section => section.classList.remove('active'));

    // Add active class to matching nav link
    const matchingLink = document.querySelector(`.nav-link[data-section="${targetSection}"]`);
    if (matchingLink) {
      matchingLink.classList.add('active');
    }

    targetElement.classList.add('active');

    // Close mobile menu if open
    if (navLinksContainer) {
      navLinksContainer.classList.remove('active');
    }

    // Update mobile menu icon
    if (mobileMenuToggle) {
      const icon = mobileMenuToggle.querySelector('i');
      if (icon) icon.className = 'fas fa-bars';
    }

    if (pushHistory) {
      const nextHash = `#${targetSection}`;
      if (window.location.hash !== nextHash) {
        window.history.pushState({ section: targetSection }, '', nextHash);
      }
    }

    if (scroll) {
      window.scrollTo({ top: 0, behavior: 'smooth' });
    }

    const headerEl = document.querySelector('header');
    if (headerEl) {
      headerEl.style.transform = 'translateY(0)';
    }

    window.dispatchEvent(new CustomEvent('sectionchange', { detail: { section: targetSection } }));

    return true;
  };

  // Section switching
  navLinks.forEach(link => {
    link.addEventListener('click', (e) => {
      e.preventDefault();
      const targetSection = link.getAttribute('data-section');
      if (targetSection) {
        switchSection(targetSection, { pushHistory: true, scroll: true });
      }
    });
  });

  // Sync with browser Back/Forward and direct hash links
  const handleHashChange = () => {
    const hashSection = window.location.hash.replace(/^#/, '');
    if (hashSection && document.getElementById(hashSection)) {
      switchSection(hashSection, { pushHistory: false, scroll: true });
    } else if (!hashSection) {
      switchSection('home', { pushHistory: false, scroll: true });
    }
  };

  window.addEventListener('hashchange', handleHashChange);
  window.addEventListener('popstate', handleHashChange);

  // Activate initial section from URL hash if present
  const initialHash = window.location.hash.replace(/^#/, '');
  if (initialHash && document.getElementById(initialHash)) {
    switchSection(initialHash, { pushHistory: false, scroll: false });
    window.scrollTo(0, 0);
    requestAnimationFrame(() => window.scrollTo(0, 0));
  }

  // Mobile menu toggle
  if (mobileMenuToggle && navLinksContainer) {
    mobileMenuToggle.addEventListener('click', () => {
      navLinksContainer.classList.toggle('active');
      const icon = mobileMenuToggle.querySelector('i');
      if (icon) {
        icon.className = navLinksContainer.classList.contains('active') ? 'fas fa-times' : 'fas fa-bars';
      }
    });
  }

  // Keyboard navigation for mobile menu
  if (mobileMenuToggle) {
    mobileMenuToggle.addEventListener('keydown', (e) => {
      if (e.key === 'Enter' || e.key === ' ') {
        e.preventDefault();
        mobileMenuToggle.click();
      }
    });
  }

  // Smooth scrolling for internal links (skip section-switching nav links)
  document.querySelectorAll('a[href^="#"]').forEach(anchor => {
    if (anchor.classList.contains('nav-link')) return;
    anchor.addEventListener('click', function (e) {
      const targetId = this.getAttribute('href');
      if (targetId === '#') return;

      const target = document.querySelector(targetId);
      if (target) {
        e.preventDefault();
        target.scrollIntoView({ behavior: 'smooth', block: 'start' });
      }
    });
  });

  // Header scroll effect
  let lastScrollTop = 0;
  const header = document.querySelector('header');

  // Keep the content offset in sync with the real (viewport-dependent) header
  // height so there is no gap between the fixed bar and the page content.
  const syncHeaderHeight = () => {
    if (!header) return;
    const height = header.offsetHeight;
    if (height > 0) {
      document.documentElement.style.setProperty('--header-height', `${height}px`);
    }
  };

  syncHeaderHeight();
  window.addEventListener('resize', syncHeaderHeight);
  window.addEventListener('load', syncHeaderHeight);
  if (document.fonts && document.fonts.ready) {
    document.fonts.ready.then(syncHeaderHeight).catch(() => { });
  }

  window.addEventListener('scroll', () => {
    const scrollTop = window.pageYOffset || document.documentElement.scrollTop;

    if (header) {
      if (scrollTop > lastScrollTop && scrollTop > 100) {
        header.style.transform = 'translateY(-100%)';
      } else {
        header.style.transform = 'translateY(0)';
      }
    }

    lastScrollTop = scrollTop;
  }, { passive: true });
}