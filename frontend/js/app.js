/**
 * app.js – Shared navigation, active state, reveal animations, footer year,
 * and Home page live SQLite statistics + featured events.
 */
(function () {
  'use strict';

  const { api, escapeHtml, formatEventDate, icons } = window.EFM;

  /* ---------- Mobile navigation ---------- */
  const toggle = document.getElementById('navToggle');
  const links = document.getElementById('navLinks');
  if (toggle && links) {
    toggle.addEventListener('click', () => {
      const open = links.classList.toggle('open');
      toggle.setAttribute('aria-expanded', String(open));
    });
    links.addEventListener('click', (event) => {
      if (event.target.closest('a')) {
        links.classList.remove('open');
        toggle.setAttribute('aria-expanded', 'false');
      }
    });
    document.addEventListener('keydown', (event) => {
      if (event.key === 'Escape') {
        links.classList.remove('open');
        toggle.setAttribute('aria-expanded', 'false');
      }
    });
  }

  /* ---------- Active nav link ---------- */
  const currentPage = document.body.dataset.page;
  document.querySelectorAll('.nav-links a[data-nav]').forEach((link) => {
    if (link.dataset.nav === currentPage) {
      link.classList.add('active');
      link.setAttribute('aria-current', 'page');
    }
  });

  /* ---------- Footer year ---------- */
  document.querySelectorAll('[data-year]').forEach((node) => {
    node.textContent = new Date().getFullYear();
  });

  /* ---------- Reveal on scroll ---------- */
  const revealNodes = document.querySelectorAll('.reveal');
  if ('IntersectionObserver' in window && revealNodes.length) {
    const observer = new IntersectionObserver((entries) => {
      entries.forEach((entry) => {
        if (entry.isIntersecting) {
          entry.target.classList.add('visible');
          observer.unobserve(entry.target);
        }
      });
    }, { threshold: 0.1 });
    revealNodes.forEach((node) => observer.observe(node));
  } else {
    revealNodes.forEach((node) => node.classList.add('visible'));
  }

  /* ---------- Home Page: Live Statistics ---------- */
  const homeStatsEl = document.getElementById('homeLiveStats');
  if (homeStatsEl) loadHomeStats();

  async function loadHomeStats() {
    try {
      const { data } = await api.getStatistics();
      const setVal = (id, value) => {
        const el = document.getElementById(id);
        if (el) el.textContent = value;
      };
      setVal('homeTotalFeedback', data.totalFeedback);
      setVal('homeAvgRating', data.totalFeedback ? `${data.averageRating.toFixed(1)} / 5` : '0.0 / 5');
      setVal('homeTotalEvents', data.totalEvents);
      setVal('homeFiveStars', data.fiveStarCount);
    } catch (_) {
      // Keep graceful dashes if API is unreachable
    }
  }

  /* ---------- Home Page: Featured Events ---------- */
  const highlights = document.getElementById('eventHighlights');
  if (highlights) loadHighlights(highlights);

  async function loadHighlights(container) {
    container.innerHTML = '<div class="skeleton"></div><div class="skeleton"></div><div class="skeleton"></div>';
    try {
      let { data } = await api.getEvents({ when: 'upcoming' });
      if (!data.length) ({ data } = await api.getEvents());
      const items = data.slice(0, 3);

      if (!items.length) {
        container.innerHTML = '<div class="empty-state"><h3>No events available yet</h3><p>Run the seed script or add an event from the admin portal.</p></div>';
        return;
      }

      container.innerHTML = items.map((event) => `
        <article class="card card-hover event-card">
          <div class="event-band"></div>
          <div class="event-body">
            <div class="event-top">
              <div class="badge-group">
                <span class="badge">${escapeHtml(event.category)}</span>
                ${event.is_sample ? '<span class="badge orange">Sample Event</span>' : '<span class="badge green">Official Event</span>'}
              </div>
            </div>
            <h3>${escapeHtml(event.name)}</h3>
            <p>${escapeHtml(event.description)}</p>
            <div class="event-meta">
              <span>${icons.calendar}${formatEventDate(event.date)}</span>
              <span>${icons.pin}${escapeHtml(event.location)}</span>
            </div>
          </div>
          <div class="event-foot">
            <span class="text-muted" style="font-size:.82rem;font-weight:600">${event.feedback_count ? `${event.feedback_count} review${event.feedback_count === 1 ? '' : 's'} · ★ ${event.average_rating.toFixed(1)}` : 'No reviews yet'}</span>
            <a class="btn btn-outline btn-sm" href="feedback.html?event=${encodeURIComponent(event.id)}">Give feedback</a>
          </div>
        </article>`).join('');
    } catch (error) {
      container.innerHTML = `<div class="error-state"><h3>Could not load featured events</h3><p>${escapeHtml(error.message)}</p></div>`;
    }
  }
})();
