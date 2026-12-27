const menu = document.querySelector('nav');
const toggle = document.querySelector('.menuToggle');
const links = [...menu.querySelectorAll('a')];
function setMenu(open) {
  menu.classList.toggle('open', open);
  toggle.setAttribute('aria-expanded', String(open));
  toggle.setAttribute('aria-label', open ? 'Close navigation' : 'Open navigation');
}
toggle.addEventListener('click', () => {
  const open = !menu.classList.contains('open');
  setMenu(open);
  if (open) links[0].focus({preventScroll:true});
});
document.addEventListener('focusin', e => {
  if (!menu.contains(e.target) && !toggle.contains(e.target)) setMenu(false);
});
matchMedia('(max-width:860px)').addEventListener('change', () => setMenu(false));
document.addEventListener('click', e => {
  if (!toggle.contains(e.target)) setMenu(false);
});
document.addEventListener('keydown', e => {
  if (e.key === 'Escape' && menu.classList.contains('open')) {
    setMenu(false);
    toggle.focus();
  }
});
function trackSection() {
  const atEnd = window.scrollY + window.innerHeight >= document.documentElement.scrollHeight - 2;
  const active = atEnd ? (links.find(a=>a.hash===location.hash && document.querySelector(a.hash).getBoundingClientRect().top>=0) || links.at(-1)) : links.filter(a =>
    document.querySelector(a.hash).getBoundingClientRect().top <= document.querySelector('header').offsetHeight + 12
  ).at(-1);
  for (const link of links) {
    if (link === active) link.setAttribute('aria-current','location');
    else link.removeAttribute('aria-current');
  }
}
window.addEventListener('scroll', trackSection, {passive:true});
window.addEventListener('resize', trackSection);
window.addEventListener('hashchange', trackSection);
trackSection();

// Each element enters once. The default state stays visible without JS.
if ('IntersectionObserver' in window) {
  const enter = new IntersectionObserver(entries => {
    for (const entry of entries) {
      if (!entry.isIntersecting) continue;
      entry.target.classList.add('entered');
      enter.unobserve(entry.target);
    }
  }, {rootMargin:'0px 0px -5% 0px'});
  document.querySelectorAll('[data-reveal]').forEach(el => enter.observe(el));
}

const products = [
  ['Castrol EDGE','For passenger car engine oils, share these details when you call.',
    'EDGE variant and oil grade','Pack size and number of cans or cases','Delivery town or PIN code'],
  ['Castrol Activ','For two-wheeler oils, tell us whether your order is for motorcycles or scooters.',
    'Activ variant and oil grade','Bottle size and number of bottles or cases','Delivery town or PIN code'],
  ['Castrol CRB','For commercial vehicle orders, tell us which diesel engine oil you need.',
    'CRB variant, such as TURBOMAX or PLUS, and grade','Pack size and total quantity','Delivery town or PIN code']
];
const dialog = document.querySelector('dialog');
const cards = [...document.querySelectorAll('.product')];
function openProduct(index) {
  const [title, text, ...details] = products[index];
  dialog.querySelector('h2').textContent = title;
  dialog.querySelector('p').textContent = text;
  dialog.querySelector('ul').replaceChildren(...details.map(line=>{
    const item = document.createElement('li');
    item.textContent = line;
    return item;
  }));
  dialog.className = cards[index].classList[1];
  dialog.showModal();
  dialog.scrollTop = 0;
}
cards.forEach(button => button.addEventListener('click', () => openProduct(button.dataset.index)));
document.querySelector('.detail').addEventListener('click', () => {
  openProduct(document.querySelector('.stage').dataset.chapter);
});
dialog.addEventListener('click', e => {
  if (e.target === dialog || e.target.closest('button, a')) dialog.close();
});
