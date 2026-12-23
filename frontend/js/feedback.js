/**
 * feedback.js – Feedback submission page (feedback.html):
 * full validation, character counters, loading state, API submission, and form reset.
 */
(function () {
  'use strict';

  const { api, toast, setLoading, fillSelect, formatEventDate } = window.EFM;
  const params = new URLSearchParams(window.location.search);

  const form = document.getElementById('feedbackForm');
  if (!form) return;

  const alertBox = document.getElementById('formAlert');
  const submitBtn = document.getElementById('submitBtn');
  const eventSelect = document.getElementById('event_id');
  const messageInput = document.getElementById('message');
  const suggestionsInput = document.getElementById('suggestions');
  const messageCounter = document.getElementById('messageCounter');
  const suggestionsCounter = document.getElementById('suggestionsCounter');
  const ratingCaption = document.getElementById('ratingCaption');
  const captions = ['', '1/5 – Poor', '2/5 – Fair', '3/5 – Good', '4/5 – Very good', '5/5 – Excellent'];
  const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

  let isSubmitting = false;

  (async function loadEventOptions() {
    try {
      const { data } = await api.getEvents();
      fillSelect(eventSelect, data, 'id', (e) => `${e.name} (${formatEventDate(e.date)})`);
      const preselected = params.get('event');
      if (preselected && data.some((e) => String(e.id) === String(preselected))) {
        eventSelect.value = String(preselected);
      }
      if (!data.length) {
        showAlert('error', 'No events are available right now. Please check back later.');
      }
    } catch (error) {
      showAlert('error', error.message);
    }
  })();

  function showAlert(type, htmlOrText, allowHtml = false) {
    alertBox.className = `alert alert-${type} show`;
    if (allowHtml) alertBox.innerHTML = htmlOrText;
    else alertBox.textContent = htmlOrText;
    alertBox.scrollIntoView({ behavior: 'smooth', block: 'center' });
  }

  function hideAlert() {
    alertBox.className = 'alert';
    alertBox.textContent = '';
  }

  function setFieldError(fieldName, message) {
    const wrapper = form.querySelector(`[data-field="${fieldName}"]`);
    const errorNode = document.getElementById(`err-${fieldName}`);
    if (!wrapper || !errorNode) return;
    wrapper.classList.toggle('invalid', Boolean(message));
    errorNode.textContent = message || '';
  }

  function readValues() {
    const checked = form.querySelector('input[name="rating"]:checked');
    return {
      name: form.name.value.trim(),
      email: form.email.value.trim().toLowerCase(),
      event_id: form.event_id.value,
      rating: checked ? Number(checked.value) : 0,
      category: form.category.value || 'General',
      message: form.message.value.trim(),
      suggestions: form.suggestions.value.trim(),
    };
  }

  function validate(values) {
    const errors = {};
    if (values.name.length < 2) errors.name = 'Please enter your full name (at least 2 characters).';
    else if (values.name.length > 80) errors.name = 'Full name cannot exceed 80 characters.';

    if (!values.email) errors.email = 'Email address is required.';
    else if (!EMAIL_REGEX.test(values.email)) errors.email = 'Please enter a valid email address.';

    if (!values.event_id) errors.event_id = 'Please select an event.';
    if (!values.rating || values.rating < 1 || values.rating > 5) errors.rating = 'Please select a 1 to 5 star rating.';

    if (values.message.length < 10) errors.message = 'Feedback message must be at least 10 characters.';
    else if (values.message.length > 1000) errors.message = 'Feedback message cannot exceed 1000 characters.';

    if (values.suggestions.length > 500) errors.suggestions = 'Suggestions cannot exceed 500 characters.';
    return errors;
  }

  function showErrors(errors) {
    ['name', 'email', 'event_id', 'rating', 'category', 'message', 'suggestions'].forEach((field) => {
      setFieldError(field, errors[field]);
    });
  }

  messageInput.addEventListener('input', () => {
    messageCounter.textContent = `${messageInput.value.length} / 1000`;
  });

  suggestionsInput.addEventListener('input', () => {
    suggestionsCounter.textContent = `${suggestionsInput.value.length} / 500`;
  });

  form.querySelectorAll('input[name="rating"]').forEach((radio) => {
    radio.addEventListener('change', () => {
      ratingCaption.textContent = captions[Number(radio.value)] || '';
      setFieldError('rating', '');
    });
  });

  ['name', 'email', 'event_id', 'category', 'message', 'suggestions'].forEach((field) => {
    form[field].addEventListener('input', () => setFieldError(field, ''));
    form[field].addEventListener('change', () => setFieldError(field, ''));
  });

  form.addEventListener('submit', async (event) => {
    event.preventDefault();
    if (isSubmitting) return;
    hideAlert();

    const values = readValues();
    const errors = validate(values);
    showErrors(errors);
    if (Object.keys(errors).length) {
      showAlert('error', 'Please fix the highlighted fields before submitting.');
      return;
    }

    isSubmitting = true;
    setLoading(submitBtn, true, 'Submitting...');
    try {
      await api.createFeedback({
        ...values,
        event_id: Number(values.event_id),
      });
      showAlert(
        'success',
        'Thank you! Your feedback has been saved. <a href="dashboard.html" style="text-decoration:underline;color:inherit;margin-left:6px">View on Feedback Dashboard &rarr;</a>',
        true
      );
      toast('Feedback submitted and saved to database', 'success');
      form.reset();
      messageCounter.textContent = '0 / 1000';
      suggestionsCounter.textContent = '0 / 500';
      ratingCaption.textContent = '';
      showErrors({});
    } catch (error) {
      const serverErrors = {};
      (error.details || []).forEach((d) => {
        if (d.field) serverErrors[d.field] = d.message;
      });
      if (Object.keys(serverErrors).length) showErrors(serverErrors);
      showAlert('error', error.message);
      toast(error.message, 'error');
    } finally {
      isSubmitting = false;
      setLoading(submitBtn, false);
    }
  });
})();
