'use strict';
const shelfNode = document.querySelector('#shelf');
const readerNode = document.querySelector('#reader');
const SHELVES = [
  ['comics', 'Комиксы'],
  ['fiction', 'Художественная литература'],
  ['work', 'Рабочая литература'],
  ['ai', 'Научные, пользовательские и рекомендательные материалы по ИИ'],
  ['hiphop', 'Всё о хип-хопе'],
  ['mix', 'Всё подряд'],
];

function escapeText(value) {
  return String(value || '').replace(/[&<>"']/g, char => ({'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'}[char]));
}

function startParam() {
  const fromQuery = new URLSearchParams(location.search).get('item') || '';
  let fromApp = '';
  try {
    fromApp = window.WebApp && window.WebApp.initDataUnsafe && window.WebApp.initDataUnsafe.start_param || '';
  } catch (error) {
    fromApp = '';
  }
  return String(fromApp || fromQuery);
}

function parseItem(value) {
  const text = String(value || '');
  const cut = text.indexOf('-');
  if (cut < 1) return null;
  const kind = text.slice(0, cut);
  const id = text.slice(cut + 1);
  if (!['book', 'image', 'video', 'audio'].includes(kind) || !/^[bc][0-9a-f]{32}$/.test(id)) return null;
  return {kind, id};
}

function frameIndex(id) {
  let total = 0;
  const text = String(id || '');
  for (let index = 0; index < text.length; index += 1) total += text.charCodeAt(index);
  return total % 4;
}

function asset(path) {
  const script = document.querySelector('script[src$="app.js"]');
  return new URL(path, new URL('./', script ? script.src : location.href)).href;
}

function coverFace(book) {
  if (book.cover) return `<img src="${escapeText(asset('media/cover/' + book.id))}" alt="">`;
  return '<span class="halftone"></span>';
}

function showShelf(data) {
  readerNode.hidden = true;
  readerNode.innerHTML = '';
  shelfNode.hidden = false;
  const books = data.books || [];
  shelfNode.innerHTML = SHELVES.map(([key, title]) => {
    const cards = books.filter(book => (book.shelf || 'mix') === key).map(book => `<button type="button" class="issue frame-${frameIndex(book.id)}" data-kind="book" data-id="${escapeText(book.id)}">${coverFace(book)}<strong>${escapeText(book.title)}</strong></button>`).join('');
    return `<section class="rail shelf-${key}"><div class="rail-head"><h2>${escapeText(title)}</h2><div class="rail-nav"><button type="button" data-scroll="${key}" data-dir="-1" aria-label="Листать влево">←</button><button type="button" data-scroll="${key}" data-dir="1" aria-label="Листать вправо">→</button></div></div><div class="track" data-rail="${key}">${cards || '<p class="empty-note">Полка ждёт файлы из раздела «Мини-приложения».</p>'}</div></section>`;
  }).join('');
}

function credit(label, value) {
  const text = String(value || '').trim();
  if (!text) return '';
  return `<p><b>${escapeText(label)}.</b> ${escapeText(text)}</p>`;
}

function showItem(data, item) {
  const book = item.kind === 'book' ? (data.books || []).find(row => row.id === item.id) : null;
  const clip = item.kind === 'book' ? null : (data.clips || []).find(row => row.id === item.id && row.kind === item.kind);
  if (!book && !clip) {
    showShelf(data);
    return;
  }
  shelfNode.hidden = true;
  readerNode.hidden = false;
  const title = book ? book.title : clip.title;
  const about = book ? `${credit('Описание', book.description)}${credit('Год', book.year)}${credit('Авторы', book.authors || book.author)}${credit('Сценаристы', book.writers)}${credit('Художники', book.artists)}<iframe src="${escapeText(asset('media/book/' + book.id))}" title="${escapeText(book.title)}"></iframe>` : '';
  const media = clip && clip.kind === 'image' ? `<img src="${escapeText(asset('media/clip/' + clip.id))}" alt="${escapeText(clip.title)}">` : '';
  const video = clip && clip.kind === 'video' ? `<video controls src="${escapeText(asset('media/clip/' + clip.id))}"></video>` : '';
  const audio = clip && clip.kind === 'audio' ? `<audio controls src="${escapeText(asset('media/clip/' + clip.id))}"></audio>` : '';
  readerNode.innerHTML = `<button type="button" class="back" id="shelfBack">На полки</button><h2>${escapeText(title)}</h2>${about}${media}${video}${audio}`;
  document.querySelector('#shelfBack').addEventListener('click', () => showShelf(data));
}

fetch(asset('shelf.json')).then(response => response.json()).then(data => {
  showShelf(data);
  const item = parseItem(startParam());
  if (item) showItem(data, item);
  shelfNode.addEventListener('click', event => {
    const mover = event.target.closest('[data-scroll]');
    if (mover) {
      const track = shelfNode.querySelector(`[data-rail="${mover.dataset.scroll}"]`);
      if (track) track.scrollBy({left: Number(mover.dataset.dir) * 220, behavior: 'smooth'});
      return;
    }
    const card = event.target.closest('[data-kind]');
    if (!card) return;
    showItem(data, {kind: card.dataset.kind, id: card.dataset.id});
  });
}).catch(() => {
  shelfNode.innerHTML = '<p class="empty-note">Полка не открылась. Запустите предпросмотр из программы ещё раз.</p>';
});
