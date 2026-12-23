/**
 * dashboard.js – Feedback Dashboard (dashboard.html):
 * Live SQLite statistics, 5-star distribution, event breakdown,
 * and searchable/filterable/sortable feedback list (with emails hidden).
 */
(function () {
  'use strict';

  const { api, escapeHtml, formatDateTime, starsHtml, initials, debounce, toast, fillSelect } = window.EFM;
  const params = new URLSearchParams(window.location.search);

  const list = document.getElementById('feedbackList');
  if (!list) return;

  const statTotalEl = document.getElementById('dashTotalFeedback');
  const statAvgEl = document.getElementById('dashAvgRating');
  const statFiveEl = document.getElementById('dashFiveStar');
  const statEventsEl = document.getElementById('dashTotalEvents');
  const ratingBarsEl = document.getElementById('ratingBars');
  const eventBreakdownEl = document.getElementById('eventBreakdown');

  const searchInput = document.getElementById('fbSearch');
  const eventSelect = document.getElementById('fbEvent');
  const ratingSelect = document.getElementById('fbRating');
  const sortSelect = document.getElementById('fbSort');
  const resetBtn = document.getElementById('fbReset');
  const countLabel = document.getElementById('fbCount');
  const pagination = document.getElementById('fbPagination');

  const state = { page: 1, pages: 1 };

  async function loadStatistics() {
    try {
      const { data } = await api.getStatistics();
      statTotalEl.textContent = data.totalFeedback;
      statAvgEl.textContent = data.totalFeedback ? data.averageRating.toFixed(2) : '0.00';
      statFiveEl.textContent = data.fiveStarCount;
      statEventsEl.textContent = data.totalEvents;

      ratingBarsEl.innerHTML = data.ratingDistribution
        .map(
          (row) => `
          <div class="dist-row">
            <span>${row.rating} ★</span>
            <div class="dist-track" role="img" aria-label="${row.count} submissions with ${row.rating} stars">
              <div class="dist-fill" style="width:${row.percentage}%"></div>
            </div>
            <span>${row.count} (${row.percentage}%)</span>
          </div>`
        )
        .join('');

      eventBreakdownEl.innerHTML = data.feedbackByEvent.length
        ? data.feedbackByEvent
            .map(
              (ev) => `
            <li>
              <div class="grow">
                <button type="button" class="event-stat-btn" data-filter-event="${ev.event_id}">${escapeHtml(ev.name)}</button>
                <p>${escapeHtml(ev.category)}${ev.is_sample ? ' · Sample Event' : ''}</p>
              </div>
              <div style="text-align:right;flex-shrink:0">
                <strong>${ev.count}</strong>
                <small class="text-muted" style="display:block">${ev.count ? `★ ${ev.averageRating.toFixed(1)}` : 'No reviews'}</small>
              </div>
            </li>`
            )
            .join('')
        : '<li class="text-muted">No events found.</li>';
    } catch (error) {
      ratingBarsEl.innerHTML = `<p class="text-muted">${escapeHtml(error.message)}</p>`;
      eventBreakdownEl.innerHTML = `<li class="text-muted">${escapeHtml(error.message)}</li>`;
    }
  }

  function feedbackCard(item) {
    const eventName = item.event ? item.event.name : 'Event';
    const suggestionsBlock = item.suggestions
      ? `<div class="feedback-suggestions"><strong>Suggestions</strong>${escapeHtml(item.suggestions)}</div>`
      : '';

    return `
      <article class="card card-hover feedback-card">
        <div class="feedback-head">
          <div class="avatar">${escapeHtml(initials(item.name))}</div>
          <div>
            <strong>${escapeHtml(item.name)}</strong>
            <small>${formatDateTime(item.created_at)}</small>
          </div>
        </div>
        <div class="feedback-event">${escapeHtml(eventName)}</div>
        <div>${starsHtml(item.rating)}</div>
        <p class="feedback-comment">${escapeHtml(item.message)}</p>
        ${suggestionsBlock}
        <div class="feedback-foot">
          <span class="badge orange">${escapeHtml(item.category || 'General')}</span>
          ${item.event && item.event.is_sample ? '<span class="badge gray">Sample Event</span>' : ''}
        </div>
      </article>`;
  }

  async function loadFeedback() {
    list.innerHTML = '<div class="skeleton"></div><div class="skeleton"></div><div class="skeleton"></div>';
    try {
      const result = await api.getFeedback({
        search: searchInput.value,
        event_id: eventSelect.value,
        rating: ratingSelect.value,
        sort: sortSelect.value,
        page: state.page,
        limit: 9,
      });
      state.pages = result.pages;
      countLabel.textContent = `${result.total} feedback entr${result.total === 1 ? 'y' : 'ies'} found`;
      list.innerHTML = result.data.length
        ? result.data.map(feedbackCard).join('')
        : '<div class="empty-state"><h3>No feedback submitted yet</h3><p>Submit feedback from the <a href="feedback.html">Feedback form</a> or adjust your search and filter criteria.</p></div>';
      renderPagination();
    } catch (error) {
      countLabel.textContent = '';
      pagination.innerHTML = '';
      list.innerHTML = `
        <div class="error-state">
          <h3>Could not load feedback</h3>
          <p>${escapeHtml(error.message)}</p>
          <button type="button" class="btn btn-outline btn-sm" id="retryFeedbackBtn">Try again</button>
        </div>`;
      const retry = document.getElementById('retryFeedbackBtn');
      if (retry) retry.addEventListener('click', loadFeedback);
    }
  }

  function renderPagination() {
    if (state.pages <= 1) {
      pagination.innerHTML = '';
      return;
    }
    pagination.innerHTML = `
      <button class="btn btn-ghost btn-sm" data-dir="-1" ${state.page <= 1 ? 'disabled' : ''}>&larr; Previous</button>
      <span class="text-muted">Page ${state.page} of ${state.pages}</span>
      <button class="btn btn-ghost btn-sm" data-dir="1" ${state.page >= state.pages ? 'disabled' : ''}>Next &rarr;</button>`;
  }

  pagination.addEventListener('click', (event) => {
    const button = event.target.closest('button[data-dir]');
    if (!button || button.disabled) return;
    state.page += Number(button.dataset.dir);
    loadFeedback();
    list.scrollIntoView({ behavior: 'smooth', block: 'start' });
  });

  eventBreakdownEl.addEventListener('click', (event) => {
    const btn = event.target.closest('[data-filter-event]');
    if (!btn) return;
    eventSelect.value = btn.dataset.filterEvent;
    state.page = 1;
    loadFeedback();
    list.scrollIntoView({ behavior: 'smooth', block: 'start' });
  });

  const reload = () => {
    state.page = 1;
    loadFeedback();
  };

  searchInput.addEventListener('input', debounce(reload, 300));
  [eventSelect, ratingSelect, sortSelect].forEach((el) => el.addEventListener('change', reload));
  resetBtn.addEventListener('click', () => {
    searchInput.value = '';
    eventSelect.value = '';
    ratingSelect.value = '';
    sortSelect.value = 'newest';
    reload();
  });

  (async function init() {
    await loadStatistics();
    try {
      const { data } = await api.getEvents();
      fillSelect(eventSelect, data, 'id', (e) => e.name);
      const preselected = params.get('event');
      if (preselected && data.some((e) => String(e.id) === String(preselected))) {
        eventSelect.value = String(preselected);
      }
    } catch (error) {
      toast(error.message, 'error');
    }
    loadFeedback();
  })();
})();
