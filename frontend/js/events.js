/**
 * events.js – Events page: loads events from SQLite via API and handles search/filtering.
 */
(function () {
  'use strict';

  const { api, escapeHtml, formatEventDate, icons, debounce } = window.EFM;

  const grid = document.getElementById('eventsGrid');
  const searchInput = document.getElementById('eventSearch');
  const categorySelect = document.getElementById('eventCategory');
  const whenSelect = document.getElementById('eventWhen');
  const resetBtn = document.getElementById('eventReset');
  const countLabel = document.getElementById('eventCount');
  if (!grid) return;

  function eventCard(event) {
    const isPast = new Date(event.date) < new Date();
    const reviewSummary = event.feedback_count
      ? `${event.feedback_count} feedback · ★ ${Number(event.average_rating).toFixed(1)}`
      : 'Awaiting first feedback';

    return `
      <article class="card card-hover event-card">
        <div class="event-band"></div>
        <div class="event-body">
          <div class="event-top">
            <div class="badge-group">
              <span class="badge">${escapeHtml(event.category)}</span>
              ${event.is_sample ? '<span class="badge orange">Sample Event</span>' : '<span class="badge navy">Official Event</span>'}
            </div>
            <span class="badge ${isPast ? 'gray' : 'green'}">${isPast ? 'Completed' : 'Upcoming'}</span>
          </div>
          <h3>${escapeHtml(event.name)}</h3>
          <p>${escapeHtml(event.description)}</p>
          <div class="event-meta">
            <span>${icons.calendar}${formatEventDate(event.date)}</span>
            <span>${icons.pin}${escapeHtml(event.location)}</span>
          </div>
        </div>
        <div class="event-foot">
          <div style="font-size:.82rem;font-weight:600;color:var(--muted);width:100%">${escapeHtml(reviewSummary)}</div>
          <a class="btn btn-primary btn-sm" href="feedback.html?event=${encodeURIComponent(event.id)}">Submit Feedback</a>
          <a class="btn btn-ghost btn-sm" href="dashboard.html?event=${encodeURIComponent(event.id)}">View Reviews</a>
        </div>
      </article>`;
  }

  async function loadEvents() {
    grid.innerHTML = '<div class="skeleton"></div><div class="skeleton"></div><div class="skeleton"></div>';
    countLabel.textContent = '';
    try {
      const { data } = await api.getEvents({
        search: searchInput.value,
        category: categorySelect.value,
        when: whenSelect.value,
      });
      countLabel.textContent = `${data.length} event${data.length === 1 ? '' : 's'} found`;
      grid.innerHTML = data.length
        ? data.map(eventCard).join('')
        : '<div class="empty-state"><h3>No events match your filters</h3><p>Try a different keyword or reset the category filter.</p></div>';
    } catch (error) {
      grid.innerHTML = `<div class="error-state"><h3>Could not load events</h3><p>${escapeHtml(error.message)}</p></div>`;
    }
  }

  searchInput.addEventListener('input', debounce(loadEvents, 300));
  categorySelect.addEventListener('change', loadEvents);
  whenSelect.addEventListener('change', loadEvents);
  if (resetBtn) {
    resetBtn.addEventListener('click', () => {
      searchInput.value = '';
      categorySelect.value = '';
      whenSelect.value = '';
      loadEvents();
    });
  }
  loadEvents();
})();
