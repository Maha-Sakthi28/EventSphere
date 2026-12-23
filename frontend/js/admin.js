/**
 * admin.js – used by login.html (admin sign-in) and admin.html (protected CRUD & moderation).
 */
(function () {
  'use strict';

  const { api, auth, escapeHtml, formatEventDate, formatDateTime, starsHtml, initials, debounce, toast, setLoading, fillSelect } = window.EFM;

  /* ======================= LOGIN PAGE ======================= */
  const loginForm = document.getElementById('loginForm');
  if (loginForm) initLogin();

  function initLogin() {
    if (auth.isLoggedIn()) {
      api.me().then(() => { window.location.replace('admin.html'); }).catch(() => auth.clear());
    }

    const alertBox = document.getElementById('loginAlert');
    const submitBtn = document.getElementById('loginBtn');
    const pwInput = document.getElementById('password');
    const pwToggle = document.getElementById('pwToggle');
    let busy = false;

    pwToggle.addEventListener('click', () => {
      const show = pwInput.type === 'password';
      pwInput.type = show ? 'text' : 'password';
      pwToggle.textContent = show ? 'Hide' : 'Show';
    });

    const showError = (message) => {
      alertBox.className = 'alert alert-error show';
      alertBox.textContent = message;
    };

    loginForm.addEventListener('submit', async (event) => {
      event.preventDefault();
      if (busy) return;
      alertBox.className = 'alert';
      const identifier = loginForm.identifier.value.trim();
      const password = loginForm.password.value;
      if (!identifier || !password) {
        showError('Please enter your username/email and password.');
        return;
      }

      busy = true;
      setLoading(submitBtn, true, 'Signing in...');
      try {
        const result = await api.login(identifier, password);
        auth.setSession(result.token, result.admin);
        window.location.href = 'admin.html';
      } catch (error) {
        showError(error.message);
        setLoading(submitBtn, false);
        busy = false;
      }
    });
  }

  /* ======================= ADMIN PAGE ======================= */
  const app = document.getElementById('adminApp');
  if (app) guardAndInit();

  async function guardAndInit() {
    if (!auth.isLoggedIn()) { window.location.replace('login.html'); return; }
    try {
      const { data } = await api.me();
      document.getElementById('adminName').textContent = data.username;
      document.getElementById('adminEmail').textContent = data.email;
    } catch (_) {
      auth.clear();
      window.location.replace('login.html');
      return;
    }
    app.hidden = false;
    initAdmin();
  }

  function handleError(error) {
    if (error.status === 401) {
      auth.clear();
      toast('Session expired. Redirecting to login...', 'error');
      setTimeout(() => window.location.replace('login.html'), 1200);
      return;
    }
    toast(error.message, 'error');
  }

  function initAdmin() {
    const sections = ['dashboard', 'events', 'feedback'];

    function showSection(name) {
      if (!sections.includes(name)) name = 'dashboard';
      sections.forEach((s) => {
        document.getElementById(`sec-${s}`).classList.toggle('active', s === name);
      });
      document.querySelectorAll('.side-link[data-section]').forEach((btn) => {
        btn.classList.toggle('active', btn.dataset.section === name);
      });
      history.replaceState(null, '', `#${name}`);
      if (name === 'dashboard') loadDashboard();
      if (name === 'events') loadEvents();
      if (name === 'feedback') loadFeedback();
    }

    document.querySelectorAll('.side-link[data-section]').forEach((btn) => {
      btn.addEventListener('click', () => showSection(btn.dataset.section));
    });
    document.getElementById('logoutBtn').addEventListener('click', () => {
      auth.clear();
      window.location.href = 'login.html';
    });

    const confirmDialog = document.getElementById('confirmDialog');
    function confirmAction(title, message, confirmLabel = 'Delete') {
      return new Promise((resolve) => {
        document.getElementById('confirmTitle').textContent = title;
        document.getElementById('confirmMessage').textContent = message;
        const okBtn = document.getElementById('confirmOk');
        okBtn.querySelector('.btn-label').textContent = confirmLabel;
        const finish = (result) => {
          okBtn.onclick = null;
          document.getElementById('confirmCancel').onclick = null;
          confirmDialog.onclose = null;
          if (confirmDialog.open) confirmDialog.close();
          resolve(result);
        };
        okBtn.onclick = () => finish(true);
        document.getElementById('confirmCancel').onclick = () => finish(false);
        confirmDialog.onclose = () => finish(false);
        confirmDialog.showModal();
      });
    }

    document.querySelectorAll('[data-close-dialog]').forEach((btn) => {
      btn.addEventListener('click', () => btn.closest('dialog').close());
    });

    async function loadDashboard() {
      try {
        const { data } = await api.getStatistics();
        document.getElementById('statEvents').textContent = data.totalEvents;
        document.getElementById('statFeedback').textContent = data.totalFeedback;
        document.getElementById('statAverage').textContent = data.totalFeedback ? data.averageRating.toFixed(2) : '–';
        document.getElementById('statParticipants').textContent = data.totalParticipants;

        document.getElementById('ratingBars').innerHTML = data.ratingDistribution
          .map(
            (row) => `
          <div class="dist-row">
            <span>${row.rating} ★</span>
            <div class="dist-track"><div class="dist-fill" style="width:${row.percentage}%"></div></div>
            <span>${row.count}</span>
          </div>`
          )
          .join('');

        document.getElementById('topEvents').innerHTML = data.topEvents.length
          ? data.topEvents
              .map(
                (item) => `
              <li><div class="grow"><strong>${escapeHtml(item.name)}</strong>
                <p>${item.count} feedback · avg ${Number(item.averageRating).toFixed(1)} / 5</p></div></li>`
              )
              .join('')
          : '<li class="text-muted">No feedback has been submitted yet.</li>';

        document.getElementById('recentFeedback').innerHTML = data.recentFeedback.length
          ? data.recentFeedback
              .map(
                (item) => `
              <li>
                <div class="avatar">${escapeHtml(initials(item.name))}</div>
                <div class="grow">
                  <strong>${escapeHtml(item.name)}</strong>
                  <small class="text-muted"> on ${escapeHtml(item.event ? item.event.name : 'Event')}</small>
                  <div>${starsHtml(item.rating)}</div>
                  <p>${escapeHtml(item.message)}</p>
                </div>
              </li>`
              )
              .join('')
          : '<li class="text-muted">No feedback has been submitted yet.</li>';
      } catch (error) {
        handleError(error);
      }
    }

    const eventsBody = document.getElementById('eventsBody');
    const eventDialog = document.getElementById('eventDialog');
    const eventForm = document.getElementById('eventForm');
    const eventFormAlert = document.getElementById('eventFormAlert');
    const eventSaveBtn = document.getElementById('eventSaveBtn');
    let eventsCache = [];
    let savingEvent = false;

    async function loadEvents() {
      eventsBody.innerHTML = '<tr><td colspan="6" class="text-muted">Loading events...</td></tr>';
      try {
        const { data } = await api.getEvents();
        eventsCache = data;
        eventsBody.innerHTML = data.length
          ? data
              .map(
                (ev) => `
            <tr>
              <td><strong>${escapeHtml(ev.name)}</strong>${ev.is_sample ? ' <span class="badge orange">Sample</span>' : ''}</td>
              <td><span class="badge">${escapeHtml(ev.category)}</span></td>
              <td>${formatEventDate(ev.date)}</td>
              <td>${escapeHtml(ev.location)}</td>
              <td><span class="badge ${new Date(ev.date) < new Date() ? 'gray' : 'green'}">${new Date(ev.date) < new Date() ? 'Completed' : 'Upcoming'}</span></td>
              <td class="actions">
                <button class="btn btn-ghost btn-sm" data-edit="${ev.id}">Edit</button>
                <button class="btn btn-danger btn-sm" data-delete="${ev.id}">Delete</button>
              </td>
            </tr>`
              )
              .join('')
          : '<tr><td colspan="6" class="text-muted">No events yet. Click “Add event” to create one.</td></tr>';
        refreshEventFilter(data);
      } catch (error) {
        eventsBody.innerHTML = `<tr><td colspan="6" class="text-muted">${escapeHtml(error.message)}</td></tr>`;
        handleError(error);
      }
    }

    function openEventDialog(ev) {
      eventForm.reset();
      eventFormAlert.className = 'alert';
      document.getElementById('eventDialogTitle').textContent = ev ? 'Edit event' : 'Add event';
      eventForm.elements.eventId.value = ev ? String(ev.id) : '';
      if (ev) {
        eventForm.elements.name.value = ev.name;
        eventForm.elements.description.value = ev.description;
        eventForm.elements.date.value = new Date(ev.date).toISOString().slice(0, 10);
        eventForm.elements.category.value = ev.category;
        eventForm.elements.location.value = ev.location;
      }
      eventDialog.showModal();
    }

    document.getElementById('addEventBtn').addEventListener('click', () => openEventDialog(null));

    eventsBody.addEventListener('click', async (clickEvent) => {
      const editBtn = clickEvent.target.closest('[data-edit]');
      const deleteBtn = clickEvent.target.closest('[data-delete]');
      if (editBtn) {
        openEventDialog(eventsCache.find((ev) => String(ev.id) === editBtn.dataset.edit));
      } else if (deleteBtn) {
        const ev = eventsCache.find((item) => String(item.id) === deleteBtn.dataset.delete);
        const ok = await confirmAction('Delete event?', `“${ev.name}” and all feedback submitted for it will be permanently deleted.`);
        if (!ok) return;
        try {
          const result = await api.deleteEvent(ev.id);
          toast(`Event deleted (${result.deletedFeedbackCount} feedback entries removed).`, 'success');
          loadEvents();
        } catch (error) {
          handleError(error);
        }
      }
    });

    eventForm.addEventListener('submit', async (submitEvent) => {
      submitEvent.preventDefault();
      if (savingEvent) return;
      eventFormAlert.className = 'alert';
      const payload = {
        name: eventForm.elements.name.value.trim(),
        description: eventForm.elements.description.value.trim(),
        date: eventForm.elements.date.value,
        category: eventForm.elements.category.value,
        location: eventForm.elements.location.value.trim(),
      };
      const problems = [];
      if (payload.name.length < 3) problems.push('Event name must be at least 3 characters.');
      if (payload.description.length < 10) problems.push('Description must be at least 10 characters.');
      if (!payload.date) problems.push('Please choose a date.');
      if (!payload.category) problems.push('Please choose a category.');
      if (!payload.location) problems.push('Location is required.');
      if (problems.length) {
        eventFormAlert.className = 'alert alert-error show';
        eventFormAlert.textContent = problems.join(' ');
        return;
      }

      savingEvent = true;
      setLoading(eventSaveBtn, true, 'Saving...');
      try {
        const id = eventForm.elements.eventId.value;
        if (id) await api.updateEvent(id, payload);
        else await api.createEvent(payload);
        eventDialog.close();
        toast(id ? 'Event updated successfully.' : 'Event created successfully.', 'success');
        loadEvents();
      } catch (error) {
        if (error.status === 401) { handleError(error); return; }
        eventFormAlert.className = 'alert alert-error show';
        eventFormAlert.textContent = error.details && error.details.length
          ? error.details.map((d) => d.message).join(' ')
          : error.message;
      } finally {
        savingEvent = false;
        setLoading(eventSaveBtn, false);
      }
    });

    const feedbackBody = document.getElementById('feedbackBody');
    const adminFbSearch = document.getElementById('adminFbSearch');
    const adminFbEvent = document.getElementById('adminFbEvent');
    const adminFbPagination = document.getElementById('adminFbPagination');
    const adminFbCount = document.getElementById('adminFbCount');
    const detailDialog = document.getElementById('detailDialog');
    const fbState = { page: 1, pages: 1 };
    let feedbackCache = [];

    function refreshEventFilter(events) {
      const current = adminFbEvent.value;
      fillSelect(adminFbEvent, events, 'id', (ev) => ev.name);
      adminFbEvent.value = events.some((ev) => String(ev.id) === current) ? current : '';
    }

    async function loadFeedback() {
      feedbackBody.innerHTML = '<tr><td colspan="6" class="text-muted">Loading feedback...</td></tr>';
      try {
        if (!eventsCache.length) {
          const eventResult = await api.getEvents();
          eventsCache = eventResult.data;
          refreshEventFilter(eventsCache);
        }
        const result = await api.getFeedback({
          search: adminFbSearch.value,
          event_id: adminFbEvent.value,
          page: fbState.page,
          limit: 10,
        });
        feedbackCache = result.data;
        fbState.pages = result.pages;
        adminFbCount.textContent = `${result.total} entr${result.total === 1 ? 'y' : 'ies'}`;
        feedbackBody.innerHTML = result.data.length
          ? result.data
              .map(
                (item) => `
            <tr>
              <td><strong>${escapeHtml(item.name)}</strong><br><small class="text-muted">${escapeHtml(item.email || '')}</small></td>
              <td><div class="trunc">${escapeHtml(item.event ? item.event.name : 'Event')}</div></td>
              <td>${starsHtml(item.rating)}</td>
              <td><div class="trunc">${escapeHtml(item.message)}</div></td>
              <td>${formatDateTime(item.created_at)}</td>
              <td class="actions">
                <button class="btn btn-ghost btn-sm" data-view="${item.id}">View</button>
                <button class="btn btn-danger btn-sm" data-remove="${item.id}">Delete</button>
              </td>
            </tr>`
              )
              .join('')
          : '<tr><td colspan="6" class="text-muted">No feedback found.</td></tr>';
        renderFbPagination();
      } catch (error) {
        feedbackBody.innerHTML = `<tr><td colspan="6" class="text-muted">${escapeHtml(error.message)}</td></tr>`;
        handleError(error);
      }
    }

    function renderFbPagination() {
      adminFbPagination.innerHTML = fbState.pages <= 1
        ? ''
        : `
        <button class="btn btn-ghost btn-sm" data-dir="-1" ${fbState.page <= 1 ? 'disabled' : ''}>&larr; Previous</button>
        <span class="text-muted">Page ${fbState.page} of ${fbState.pages}</span>
        <button class="btn btn-ghost btn-sm" data-dir="1" ${fbState.page >= fbState.pages ? 'disabled' : ''}>Next &rarr;</button>`;
    }

    adminFbPagination.addEventListener('click', (clickEvent) => {
      const btn = clickEvent.target.closest('button[data-dir]');
      if (!btn || btn.disabled) return;
      fbState.page += Number(btn.dataset.dir);
      loadFeedback();
    });

    const reloadFeedback = () => { fbState.page = 1; loadFeedback(); };
    adminFbSearch.addEventListener('input', debounce(reloadFeedback, 300));
    adminFbEvent.addEventListener('change', reloadFeedback);

    feedbackBody.addEventListener('click', async (clickEvent) => {
      const viewBtn = clickEvent.target.closest('[data-view]');
      const removeBtn = clickEvent.target.closest('[data-remove]');
      if (viewBtn) {
        try {
          const { data: item } = await api.getFeedbackById(viewBtn.dataset.view);
          document.getElementById('detailBody').innerHTML = `
            <dl class="detail-list">
              <div><dt>Name</dt><dd>${escapeHtml(item.name)}</dd></div>
              <div><dt>Email</dt><dd>${escapeHtml(item.email || 'Hidden')}</dd></div>
              <div><dt>Event</dt><dd>${escapeHtml(item.event ? item.event.name : 'Event')}</dd></div>
              <div><dt>Rating</dt><dd>${starsHtml(item.rating)} (${item.rating}/5)</dd></div>
              <div><dt>Category</dt><dd>${escapeHtml(item.category)}</dd></div>
              <div><dt>Submitted</dt><dd>${formatDateTime(item.created_at)}</dd></div>
              <div><dt>Message</dt><dd>${escapeHtml(item.message)}</dd></div>
              <div><dt>Suggestions</dt><dd>${escapeHtml(item.suggestions || 'None provided')}</dd></div>
            </dl>`;
          detailDialog.showModal();
        } catch (error) {
          handleError(error);
        }
      } else if (removeBtn) {
        const item = feedbackCache.find((f) => String(f.id) === removeBtn.dataset.remove);
        const ok = await confirmAction('Delete feedback?', `Feedback from ${item.name} will be permanently removed.`);
        if (!ok) return;
        try {
          await api.deleteFeedback(item.id);
          toast('Feedback deleted.', 'success');
          if (feedbackCache.length === 1 && fbState.page > 1) fbState.page -= 1;
          loadFeedback();
        } catch (error) {
          handleError(error);
        }
      }
    });

    showSection((window.location.hash || '#dashboard').slice(1));
  }
})();
