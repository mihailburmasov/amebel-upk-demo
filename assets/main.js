const dialog = document.querySelector('#lead-dialog');
const form = document.querySelector('#lead-form');
const message = document.querySelector('#form-message');
const topic = form?.querySelector('[name="topic"]');

document.querySelectorAll('[data-open-form]').forEach((button) => {
  button.addEventListener('click', () => {
    if (!dialog) return;
    if (topic) topic.value = button.dataset.topic || '';
    if (message) message.hidden = true;
    dialog.showModal();
    dialog.querySelector('[name="name"]')?.focus();
  });
});

document.querySelector('[data-close-form]')?.addEventListener('click', () => dialog.close());
dialog?.addEventListener('click', (event) => {
  if (event.target === dialog) dialog.close();
});

form?.addEventListener('submit', (event) => {
  event.preventDefault();
  if (!form.reportValidity()) return;
  // В демо нет адреса доставки заявок. Данные не отправляются и не сохраняются.
  message.hidden = false;
  message.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
});

const menuButton = document.querySelector('.menu-toggle');
const menu = document.querySelector('#site-nav');
menuButton?.addEventListener('click', () => {
  const isOpen = menu.classList.toggle('is-open');
  menuButton.setAttribute('aria-expanded', String(isOpen));
  menuButton.setAttribute('aria-label', isOpen ? 'Закрыть меню' : 'Открыть меню');
});
menu?.querySelectorAll('a').forEach((link) => link.addEventListener('click', () => {
  menu.classList.remove('is-open');
  menuButton?.setAttribute('aria-expanded', 'false');
  menuButton?.setAttribute('aria-label', 'Открыть меню');
}));

const cookieNote = document.querySelector('#cookie-note');
try {
  if (cookieNote && localStorage.getItem('amebel-notice-closed') !== '1') cookieNote.hidden = false;
  document.querySelector('#cookie-ok')?.addEventListener('click', () => {
    localStorage.setItem('amebel-notice-closed', '1');
    cookieNote.hidden = true;
  });
} catch {
  // Сайт работает и в браузерах, где локальное хранилище недоступно.
  if (cookieNote) cookieNote.hidden = true;
}
