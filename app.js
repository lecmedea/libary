'use strict';
const shelfNode=document.querySelector('#shelf'),readerNode=document.querySelector('#reader');
const SHELVES=[['comics','Комиксы'],['recipes','Рецепты'],['fiction','Художественная литература'],['work','Рабочая литература'],['manga','Манга'],['ai','Научные, пользовательские и рекомендательные материалы по ИИ'],['hiphop','Всё о хип-хопе'],['mix','Энциклопедия: всё подряд']];
let libraryData=null;
// ll-static-media-v1: public media paths coexist with the local preview server.
function mediaUrl(value,fallback){return asset(typeof value==='string'&&/^media\/(books|covers|clips|channels)\/[bcn][0-9a-f]{32}\.(pdf|jpg|jpeg|png|webp|gif|mp4|mov|webm|mp3|m4a|wav|ogg)$/.test(value)?value:fallback);}
function escapeText(value){return String(value||'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));}
function startParam(){let native='';try{native=window.WebApp?.initDataUnsafe?.start_param||'';}catch{}return String(native||new URLSearchParams(location.search).get('item')||'');}
function parseItem(value){const match=String(value||'').match(/^(book|image|video|audio)-([bc][0-9a-f]{32})$/);return match?{kind:match[1],id:match[2]}:null;}
function frameIndex(id){return Array.from(String(id||'')).reduce((sum,c)=>sum+c.charCodeAt(0),0)%4;}
function asset(path){const script=document.querySelector('script[src^="app.js"]');return new URL(path,new URL('./',script?script.src:location.href)).href;}
function coverFace(book){return book.cover?`<img src="${escapeText(mediaUrl(book.cover_url,'media/cover/'+book.id))}" alt="Обложка: ${escapeText(book.title)}" loading="lazy">`:`<span class="cover-placeholder">${escapeText(book.title)}</span>`;}
function setReading(value){window.LLpdfDispose?.();readerNode.classList.remove('pdf-expanded');document.body.classList.remove('comic-fullscreen');if(document.fullscreenElement){document.exitFullscreen?.().catch(()=>{});}document.body.classList.toggle('reading',value);const hearth=document.querySelector('#hearth');if(hearth)hearth.hidden=value;}
function showShelf(data){
 document.title='lecmedea.libary';
 setReading(false);readerNode.hidden=true;readerNode.innerHTML='';shelfNode.hidden=false;
 const query=(document.querySelector('#bookSearch')?.value||'').trim().toLocaleLowerCase('ru');
 const all=data.books||[],books=all.filter(b=>[b.title,b.authors,b.author,b.description,b.year].filter(Boolean).join(' ').toLocaleLowerCase('ru').includes(query));
 const counter=document.querySelector('#catalogCount');if(counter){counter.textContent='';counter.hidden=true;}
 shelfNode.innerHTML=SHELVES.map(([key,title],index)=>{
  const selected=books.filter(b=>(b.shelf||'mix')===key);
  const cards=selected.map(b=>`<button type="button" class="issue frame-${frameIndex(b.id)} ${b.sealed?'sealed':''}" data-kind="book" data-id="${escapeText(b.id)}" aria-label="Читать: ${b.sealed?escapeText(releaseLabel(b.release_at)):escapeText(b.title)}"><span class="book-object">${coverFace(b)}</span><strong>${b.sealed?releaseLabel(b.release_at):escapeText(b.title)}</strong></button>`).join('');
  return `<section class="rail shelf-${key}" id="shelf-${key}" aria-label="${escapeText(title)}"><header class="rail-head"><div class="rail-title"><span class="shelf-number">${index+1}</span><div><h2>${escapeText(title)}</h2></div></div><div class="rail-nav"><button type="button" data-scroll="${key}" data-dir="-1" aria-label="${escapeText(title)}: листать влево">←</button><button type="button" data-scroll="${key}" data-dir="1" aria-label="${escapeText(title)}: листать вправо">→</button></div></header><div class="track" data-rail="${key}">${cards||`<p class="empty-note">${query?'На этой полке ничего не найдено.':'Скоро на этой полке обязательно появится что-то интересненькое!'}${query?'<small>Попробуйте другое название или автора.</small>':''}</p>`}</div></section>`;
 }).join('')+channelShelf(data.channels||[]);
}
function credit(label,value){return String(value||'').trim()?`<p><b>${escapeText(label)}.</b> ${escapeText(value)}</p>`:'';}
function bookLocation(item){const url=new URL(location.href);if(item)url.searchParams.set('item',item.kind+'-'+item.id);else url.searchParams.delete('item');url.hash='';return url;}
function backToShelves(data,push=true){if(push)history.pushState({},'',bookLocation(null));showShelf(data);shelfNode.focus({preventScroll:true});}
function showItem(data,item,push=false){
 if(data.aliases&&data.aliases[item.id])item={...item,id:data.aliases[item.id]};
 const book=item.kind==='book'?(data.books||[]).find(b=>b.id===item.id):null;
 const clip=item.kind==='book'?null:(data.clips||[]).find(c=>c.id===item.id&&c.kind===item.kind);
 shelfNode.hidden=true;readerNode.hidden=false;setReading(true);
 if(!book&&!clip){readerNode.innerHTML='<div class="reader-error"><h1>Издание пока недоступно</h1><p>Его нет в текущем каталоге. Возможно, библиотека ещё обновляется.</p><button type="button" class="back" id="shelfBack">На все полки</button></div>';document.querySelector('#shelfBack').addEventListener('click',()=>backToShelves(data));return;}
 if(book?.sealed){readerNode.innerHTML='<div class="reader-error"><h1>'+releaseLabel(book.release_at)+'</h1><button type="button" class="back" id="shelfBack">На все полки</button></div>';document.querySelector('#shelfBack').addEventListener('click',()=>backToShelves(data));return;}
 if(push)history.pushState({item},'',bookLocation(item));
 const title=book?book.title:clip.title;
 let content='';
 if(book){const pdf=escapeText(mediaUrl(book.pdf_url,'media/book/'+book.id));content=`<div class="reader-heading">${book.cover?`<img class="reader-cover" src="${escapeText(mediaUrl(book.cover_url,'media/cover/'+book.id))}" alt="Обложка: ${escapeText(title)}">`:'<div></div>'}<div><h1>${escapeText(title)}</h1><div class="credits">${credit('Год',book.year)}${credit('Авторы',book.authors||book.author)}${credit('Сценаристы',book.writers)}${credit('Художники',book.artists)}</div></div></div>${book.description?`<p class="reader-description">${escapeText(book.description)}</p>`:''}<div class="reader-tools"><button type="button" id="pdfExpand" aria-pressed="false">Читать комикс</button></div><div id="pdfDocument" class="pdf-document" role="region" aria-label="${escapeText(title)} — PDF"><iframe src="${pdf}" title="${escapeText(title)} — PDF" allowfullscreen></iframe></div>`;}
 else{const file=escapeText(mediaUrl(clip.file_url,'media/clip/'+clip.id));const element={image:`<img src="${file}" alt="${escapeText(title)}">`,video:`<video controls playsinline preload="metadata" src="${file}"></video>`,audio:`<audio controls preload="metadata" src="${file}"></audio>`}[clip.kind];content=`<h1>${escapeText(title)}</h1>${element||''}`;}
 readerNode.innerHTML=`<button type="button" class="back" id="shelfBack">← На все полки</button>${content}`;
 document.querySelector('#shelfBack').addEventListener('click',()=>backToShelves(data));
 if(book&&window.LLpdfMount)window.LLpdfMount(document.querySelector('#pdfDocument'),mediaUrl(book.pdf_url,'media/book/'+book.id));
 const expand=document.querySelector('#pdfExpand');
 const note=document.createElement('p');note.className='fullscreen-note';note.hidden=true;note.setAttribute('role','status');readerNode.appendChild(note);
 const outside=document.createElement('a');outside.className='external-reader';outside.textContent='Открыть в браузере';outside.target='_blank';outside.rel='noopener noreferrer';
 const externalURL=bookLocation(item);externalURL.searchParams.set('reader','1');outside.href=externalURL.href;
 outside.addEventListener('click',event=>{if(window.WebApp?.initData&&typeof window.WebApp.openLink==='function'){event.preventDefault();Promise.resolve(window.WebApp.openLink(outside.href)).catch(()=>{note.hidden=false;note.textContent='Не удалось открыть браузер. Откройте ссылку через меню MAX.';});}});
 if(expand)expand.parentElement.appendChild(outside);
 function expanded(active){readerNode.classList.toggle('pdf-expanded',active);document.body.classList.toggle('comic-fullscreen',active);if(expand){expand.setAttribute('aria-pressed',String(active));expand.textContent=active?'Закрыть полный экран':'Читать комикс';}window.dispatchEvent?.(new Event('ll-reader-resize'));}
 window.LLrequestReaderFullscreen=()=>{
  expanded(true);note.hidden=true;
  if(document.fullscreenElement||document.webkitFullscreenElement)return;
  const request=readerNode.requestFullscreen||readerNode.webkitRequestFullscreen;
  const fallback=()=>{if(!readerNode.classList.contains('pdf-expanded'))return;note.hidden=false;note.textContent='Этот клиент не разрешает полный экран устройства. Откройте материал в браузере и нажмите ⛶.';};
  if(!request){fallback();return;}
  setTimeout(()=>{if(!document.fullscreenElement&&!document.webkitFullscreenElement)fallback();},1000);
  try{Promise.resolve(request.call(readerNode)).catch(fallback);}catch{fallback();}
 };
 if(expand)expand.addEventListener('click',()=>{
  if(!readerNode.classList.contains('pdf-expanded')){window.LLrequestReaderFullscreen();return;}
  expanded(false);note.hidden=true;
  if(document.fullscreenElement||document.webkitFullscreenElement){try{Promise.resolve((document.exitFullscreen||document.webkitExitFullscreen).call(document)).catch(()=>{});}catch{}}
 });
 if(book&&new URLSearchParams(location.search).get('reader')==='1')expanded(true);
 readerNode.scrollIntoView({behavior:'auto',block:'start'});document.title=title+' — lecmedea.libary';
}
shelfNode.addEventListener('click',event=>{
 const channel=event.target.closest('a.channel-card');if(channel&&window.WebApp?.initData&&typeof window.WebApp.openLink==='function'){event.preventDefault();Promise.resolve(window.WebApp.openLink(channel.href)).catch(()=>location.assign(channel.href));return;}
 const mover=event.target.closest('[data-scroll]');
 if(mover){const track=shelfNode.querySelector(`[data-rail="${mover.dataset.scroll}"]`);if(track){const reduce=window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;track.scrollBy({left:Number(mover.dataset.dir)*Math.max(220,track.clientWidth*.7),behavior:reduce?'auto':'smooth'});}return;}
 const card=event.target.closest('[data-kind]');if(card&&libraryData)showItem(libraryData,{kind:card.dataset.kind,id:card.dataset.id},true);
});
document.querySelector('#bookSearch')?.addEventListener('input',()=>{if(libraryData)showShelf(libraryData);});
window.addEventListener('popstate',()=>{if(!libraryData)return;const item=parseItem(new URLSearchParams(location.search).get('item'));if(item)showItem(libraryData,item);else backToShelves(libraryData,false);});
const motion=document.querySelector('#fireMotion');
if(motion){let paused=false;try{paused=localStorage.getItem('ll-fire-paused')==='true';}catch{}const paint=()=>{document.body.classList.toggle('fire-paused',paused);motion.setAttribute('aria-pressed',String(paused));motion.textContent=paused?'Включить анимацию камина':'Остановить анимацию камина';};paint();motion.addEventListener('click',()=>{paused=!paused;try{localStorage.setItem('ll-fire-paused',String(paused));}catch{}paint();});}
fetch(asset('shelf.json')+'?t='+Date.now(),{cache:'no-store'}).then(response=>{if(!response.ok)throw Error('catalog');return response.json();}).then(data=>{
 if(!data||!Array.isArray(data.books)||!Array.isArray(data.clips))throw Error('catalog');libraryData=data;showShelf(data);const item=parseItem(startParam());if(item)showItem(data,item);
}).catch(()=>{shelfNode.innerHTML='<p class="empty-note">Не удалось открыть каталог.<small>Обновите страницу или попробуйте зайти в библиотеку чуть позже.</small></p>';const count=document.querySelector('#catalogCount');if(count)count.textContent='Каталог недоступен';});

function channelShelf(channels){
 const rows=channels.filter(row=>typeof row.url==='string'&&/^https:\/\/max\.ru\/[A-Za-z0-9_-]+\/?$/.test(row.url)).slice().sort((a,b)=>{const an=Number.isInteger(a.subscribers)&&a.subscribers>=0,bn=Number.isInteger(b.subscribers)&&b.subscribers>=0;return Number(bn)-Number(an)||(bn?b.subscribers-a.subscribers:0)||String(a.name).localeCompare(String(b.name),'ru');});
 return `<section class="rail shelf-channels" id="shelf-channels" aria-label="Наши каналы"><header class="rail-head"><div class="rail-title"><span class="shelf-number">9</span><div><h2>Наши каналы</h2></div></div><div class="rail-nav"><button type="button" data-scroll="channels" data-dir="-1" aria-label="Наши каналы: листать влево">←</button><button type="button" data-scroll="channels" data-dir="1" aria-label="Наши каналы: листать вправо">→</button></div></header><div class="track channel-track" data-rail="channels">${rows.map(row=>`<a class="channel-card" href="${escapeText(row.url)}" target="_blank" rel="noopener noreferrer" aria-label="Открыть канал: ${escapeText(row.name)}"><span class="channel-avatar">${row.avatar||row.avatar_url?`<img src="${escapeText(mediaUrl(row.avatar_url,'media/channel/'+row.id))}" alt="Аватар канала ${escapeText(row.name)}" loading="lazy">`:`<span>${escapeText(Array.from(row.name||'?').slice(0,2).join(''))}</span>`}</span><strong>${escapeText(row.name)}</strong><small>${Number.isInteger(row.subscribers)&&row.subscribers>=0?row.subscribers.toLocaleString('ru-RU')+' подписчиков':''}</small></a>`).join('')||'<p class="empty-note">Сетка появится после синхронизации.</p>'}</div></section>`;
}

function releaseLabel(value){return new Date(Number(value)*1000).toLocaleString('ru-RU',{timeZone:'Europe/Moscow',day:'numeric',month:'long',hour:'2-digit',minute:'2-digit'});}

function syncReaderFullscreen(){if(!document.fullscreenElement&&!document.webkitFullscreenElement&&readerNode.classList.contains('pdf-expanded')){readerNode.classList.remove('pdf-expanded');document.body.classList.remove('comic-fullscreen');const button=document.querySelector('#pdfExpand');if(button){button.textContent='Читать комикс';button.setAttribute('aria-pressed','false');}}}window.addEventListener('fullscreenchange',syncReaderFullscreen);window.addEventListener('webkitfullscreenchange',syncReaderFullscreen);
