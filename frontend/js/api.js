/**
 * api.js – EventSphere shared API client, auth helpers, and UI utilities.
 * Loaded first on every page; exposes helpers on window.EFM.
 */
(function () {
  'use strict';

  const API_BASE = (() => {
    const { protocol, hostname, port } = window.location;
    if (protocol === 'file:') return 'http://localhost:5000/api';
    if (port === '5000' || port === '') return '/api';
    return `${protocol}//${hostname}:5000/api`;
  })();

  const TOKEN_KEY = 'eventsphere_admin_token';
  const ADMIN_KEY = 'eventsphere_admin_profile';

  const auth = {
    getToken: () => sessionStorage.getItem(TOKEN_KEY),
    setSession(token, admin) {
      sessionStorage.setItem(TOKEN_KEY, token);
      sessionStorage.setItem(ADMIN_KEY, JSON.stringify(admin));
    },
    getAdmin() {
      try { return JSON.parse(sessionStorage.getItem(ADMIN_KEY)); } catch (_) { return null; }
    },
    clear() {
      sessionStorage.removeItem(TOKEN_KEY);
      sessionStorage.removeItem(ADMIN_KEY);
    },
    isLoggedIn: () => Boolean(sessionStorage.getItem(TOKEN_KEY)),
  };

  class ApiError extends Error {
    constructor(message, status, details) {
      super(message);
      this.status = status;
      this.details = details || [];
    }
  }

  function toQuery(params = {}) {
    const query = new URLSearchParams();
    Object.entries(params).forEach(([key, value]) => {
      if (value !== undefined && value !== null && String(value).trim() !== '') {
        query.append(key, value);
      }
    });
    const text = query.toString();
    return text ? `?${text}` : '';
  }

  async function request(path, { method = 'GET', body, secured = false } = {}) {
    const headers = { Accept: 'application/json' };
    if (body !== undefined) headers['Content-Type'] = 'application/json';

    const token = auth.getToken();
    if (token) headers.Authorization = `Bearer ${token}`;

    let response;
    try {
      response = await fetch(`${API_BASE}${path}`, {
        method,
        headers,
        body: body !== undefined ? JSON.stringify(body) : undefined,
      });
    } catch (_) {
      throw new ApiError('Cannot reach the EventSphere server. Please ensure the backend is running.', 0);
    }

    let payload = null;
    try { payload = await response.json(); } catch (_) { /* non-JSON */ }

    if (!response.ok) {
      if (response.status === 401 && secured && token) {
        auth.clear();
      }
      throw new ApiError(
        (payload && payload.message) || `Request failed (${response.status})`,
        response.status,
        payload && payload.details
      );
    }
    return payload;
  }

  const api = {
    welcome: () => request('/'),
    health: () => request('/health'),
    getEvents: (params) => request(`/events${toQuery(params)}`),
    getEvent: (id) => request(`/events/${id}`),
    createEvent: (data) => request('/events', { method: 'POST', body: data, secured: true }),
    updateEvent: (id, data) => request(`/events/${id}`, { method: 'PUT', body: data, secured: true }),
    deleteEvent: (id) => request(`/events/${id}`, { method: 'DELETE', secured: true }),
    getFeedback: (params) => request(`/feedback${toQuery(params)}`),
    getFeedbackById: (id) => request(`/feedback/${id}`),
    createFeedback: (data) => request('/feedback', { method: 'POST', body: data }),
    deleteFeedback: (id) => request(`/feedback/${id}`, { method: 'DELETE', secured: true }),
    getStatistics: () => request('/statistics'),
    stats: () => request('/statistics'),
    login: (identifier, password) => request('/auth/login', { method: 'POST', body: { identifier, password } }),
    me: () => request('/auth/me', { secured: true }),
  };

  const icons = {
    star: '<svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M12 2.5l2.9 6.1 6.6.9-4.8 4.6 1.2 6.6L12 17.5l-5.9 3.2 1.2-6.6L2.5 9.5l6.6-.9z"/></svg>',
    calendar: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="3" y="4" width="18" height="18" rx="2"/><path d="M16 2v4M8 2v4M3 10h18"/></svg>',
    pin: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M21 10c0 7-9 13-9 13S3 17 3 10a9 9 0 0118 0z"/><circle cx="12" cy="10" r="3"/></svg>',
  };

  const escapeMap = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' };
  const escapeHtml = (value) => String(value ?? '').replace(/[&<>"']/g, (ch) => escapeMap[ch]);

  const formatEventDate = (iso) =>
    new Date(iso).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'UTC' });

  const formatDateTime = (iso) =>
    new Date(iso).toLocaleString('en-IN', { day: 'numeric', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' });

  function starsHtml(rating) {
    const value = Math.round(Number(rating) || 0);
    let html = `<span class="stars" role="img" aria-label="${value} out of 5 stars">`;
    for (let i = 1; i <= 5; i += 1) {
      html += i <= value ? icons.star : icons.star.replace('<svg', '<svg class="off"');
    }
    return `${html}</span>`;
  }

  const initials = (name) =>
    String(name || '?').trim().split(/\s+/).slice(0, 2).map((part) => part[0]).join('').toUpperCase();

  function debounce(fn, delay = 300) {
    let timer;
    return (...args) => {
      clearTimeout(timer);
      timer = setTimeout(() => fn(...args), delay);
    };
  }

  function toast(message, type = 'info', duration = 4500) {
    let stack = document.querySelector('.toast-stack');
    if (!stack) {
      stack = document.createElement('div');
      stack.className = 'toast-stack';
      stack.setAttribute('role', 'status');
      stack.setAttribute('aria-live', 'polite');
      document.body.appendChild(stack);
    }
    const node = document.createElement('div');
    node.className = `toast ${type}`;
    node.textContent = message;
    stack.appendChild(node);
    setTimeout(() => node.remove(), duration);
  }

  function setLoading(button, loading, loadingText) {
    if (!button) return;
    const label = button.querySelector('.btn-label');
    if (loading) {
      button.dataset.originalLabel = label ? label.textContent : '';
      if (label && loadingText) label.textContent = loadingText;
      button.setAttribute('aria-busy', 'true');
      button.disabled = true;
    } else {
      if (label && button.dataset.originalLabel) label.textContent = button.dataset.originalLabel;
      button.removeAttribute('aria-busy');
      button.disabled = false;
    }
  }

  function fillSelect(select, items, valueKey, labelFn, keepFirst = true) {
    const first = keepFirst ? select.options[0] : null;
    select.innerHTML = '';
    if (first) select.appendChild(first);
    items.forEach((item) => {
      const option = document.createElement('option');
      option.value = item[valueKey];
      option.textContent = labelFn(item);
      select.appendChild(option);
    });
  }

  window.EFM = {
    API_BASE, api, auth, ApiError, icons,
    escapeHtml, formatEventDate, formatDateTime, starsHtml, initials,
    debounce, toast, setLoading, fillSelect,
  };
})();
