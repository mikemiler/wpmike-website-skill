// Phone menu. Without this script the links are simply always visible.
const button = document.querySelector('.menu');
button.hidden = false;
const show = (open) => button.setAttribute('aria-expanded', open);
button.addEventListener('click', () => show(button.getAttribute('aria-expanded') !== 'true'));
document.addEventListener('click', (e) => { if (e.target.closest('.top nav a') || !e.target.closest('.top')) show(false); });
document.addEventListener('keydown', (e) => { if (e.key === 'Escape') { show(false); button.focus(); } });
