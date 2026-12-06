const fallbackCopy = (value) => {
  const field = document.createElement('textarea');
  field.value = value;
  field.setAttribute('readonly', '');
  field.style.position = 'fixed';
  field.style.opacity = '0';
  document.body.append(field);
  field.select();
  const legacyCopy = Reflect.get(document, 'execCommand');
  const copied = typeof legacyCopy === 'function' && legacyCopy.call(document, 'copy');
  field.remove();
  if (!copied) throw new Error('copy_failed');
};

const writeClipboard = async (value) => {
  if (navigator.clipboard && window.isSecureContext) {
    await navigator.clipboard.writeText(value);
    return;
  }
  fallbackCopy(value);
};

document.querySelectorAll('[data-copy-feedback-root]').forEach((root) => {
  const feedback = root.querySelector('[data-copy-feedback]');
  if (!feedback) return;
  let feedbackTimer = 0;

  const showFeedback = (message, error = false) => {
    window.clearTimeout(feedbackTimer);
    feedback.textContent = message;
    feedback.classList.toggle('is-error', error);
    feedback.classList.add('is-visible');
    feedbackTimer = window.setTimeout(() => feedback.classList.remove('is-visible'), 2400);
  };

  const successMessage = (kind) => {
    if (kind === 'email') return root.dataset.emailSuccess || '';
    if (kind === 'code') return root.dataset.codeSuccess || '';
    return root.dataset.pageSuccess || '';
  };

  const runCopy = async (trigger, value, kind) => {
    if (!value || trigger.disabled) return;
    trigger.disabled = true;
    try {
      await writeClipboard(value);
      trigger.classList.add('is-copied');
      showFeedback(successMessage(kind));
      window.setTimeout(() => trigger.classList.remove('is-copied'), 1200);
    } catch {
      showFeedback(root.dataset.copyFailure || '', true);
    } finally {
      trigger.disabled = false;
    }
  };

  document.addEventListener('click', (event) => {
    const trigger = event.target instanceof Element
      ? event.target.closest('button[data-copy-page],button[data-copy-text]')
      : null;
    if (!trigger) return;
    const kind = trigger.dataset.copyKind || 'page';
    const value = trigger.hasAttribute('data-copy-page') ? window.location.href : trigger.dataset.copyText || '';
    void runCopy(trigger, value, kind);
  });

  document.querySelectorAll('.writing-article__content pre,.project-dossier__content pre').forEach((block) => {
    if (block.dataset.copyEnhanced === 'true') return;
    const value = block.querySelector('code')?.textContent || block.textContent || '';
    const button = document.createElement('button');
    button.type = 'button';
    button.className = 'copy-code-button';
    button.dataset.copyText = value.replace(/\n$/u, '');
    button.dataset.copyKind = 'code';
    button.textContent = root.dataset.copyCodeLabel || '';
    button.setAttribute('aria-label', root.dataset.copyCodeLabel || '');
    block.dataset.copyEnhanced = 'true';
    block.classList.add('has-copy-code');
    block.append(button);
  });
});
