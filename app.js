'use strict';
const shelfNode=document.querySelector('#shelf'),readerNode=document.querySelector('#reader');
const SHELVES=[['comics','Комиксы'],['fiction','Художественная литература'],['work','Рабочая литература'],['ai','Научные, пользовательские и рекомендательные материалы по ИИ'],['hiphop','Всё о хип-хопе'],['mix','Энциклопедия: всё подряд']];
let libraryData=null;
function escapeText(value){return String(value||'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));}
function startParam(){let native='';try{native=window.WebApp?.initDataUnsafe?.start_param||'';}catch{}return String(native||new URLSearchParams(location.search).get('item')||'');}
function parseItem(value){const match=String(value||'').match(/^(book|image|video|audio)-([bc][0-9a-f]{32})$/);return match?{kind:match[1],id:match[2]}:null;}
function frameIndex(id){return Array.from(String(id||'')).reduce((sum,c)=>sum+c.charCodeAt(0),0)%4;}
function asset(path){const script=document.querySelector('script[src^="app.js"]');return new URL(path,new URL('./',script?script.src:location.href)).href;}
function coverFace(book){return book.cover?`<img src="${escapeText(asset('media/cover/'+book.id))}" alt="Обложка: ${escapeText(book.title)}" loading="lazy">`:`<span class="cover-placeholder">${escapeText(book.title)}</span>`;}
function setReading(value){readerNode.classList.remove('pdf-expanded');document.body.classList.toggle('reading',value);const hearth=document.querySelector('#hearth');if(hearth)hearth.hidden=value;}
function showShelf(data){
 document.title='lecmedea.libary';
 setReading(false);readerNode.hidden=true;readerNode.innerHTML='';shelfNode.hidden=false;
 const query=(document.querySelector('#bookSearch')?.value||'').trim().toLocaleLowerCase('ru');
 const all=data.books||[],books=all.filter(b=>[b.title,b.authors,b.author,b.description,b.year].filter(Boolean).join(' ').toLocaleLowerCase('ru').includes(query));
 const counter=document.querySelector('#catalogCount');if(counter)counter.textContent=query?`Найдено: ${books.length}`:`Изданий на полках: ${all.length}`;
 shelfNode.innerHTML=SHELVES.map(([key,title],index)=>{
  const selected=books.filter(b=>(b.shelf||'mix')===key);
  const cards=selected.map(b=>`<button type="button" class="issue frame-${frameIndex(b.id)}" data-kind="book" data-id="${escapeText(b.id)}" aria-label="Читать: ${escapeText(b.title)}"><span class="book-object">${coverFace(b)}</span><strong>${escapeText(b.title)}</strong></button>`).join('');
  return `<section class="rail shelf-${key}" id="shelf-${key}" aria-label="${escapeText(title)}"><header class="rail-head"><div class="rail-title"><span class="shelf-number">${index+1}</span><div><h2>${escapeText(title)}</h2><div class="rail-count">Изданий: ${selected.length}</div></div></div><div class="rail-nav"><button type="button" data-scroll="${key}" data-dir="-1" aria-label="${escapeText(title)}: листать влево">←</button><button type="button" data-scroll="${key}" data-dir="1" aria-label="${escapeText(title)}: листать вправо">→</button></div></header><div class="track" data-rail="${key}">${cards||`<p class="empty-note">${query?'На этой полке ничего не найдено.':'Здесь начинается следующая история.'}<small>${query?'Попробуйте другое название или автора.':'Новые издания появятся после добавления в библиотеку.'}</small></p>`}</div></section>`;
 }).join('');
}
function credit(label,value){return String(value||'').trim()?`<p><b>${escapeText(label)}.</b> ${escapeText(value)}</p>`:'';}
function bookLocation(item){const url=new URL(location.href);if(item)url.searchParams.set('item',item.kind+'-'+item.id);else url.searchParams.delete('item');url.hash='';return url;}
function backToShelves(data,push=true){if(push)history.pushState({},'',bookLocation(null));showShelf(data);shelfNode.focus({preventScroll:true});}
function showItem(data,item,push=false){
 const book=item.kind==='book'?(data.books||[]).find(b=>b.id===item.id):null;
 const clip=item.kind==='book'?null:(data.clips||[]).find(c=>c.id===item.id&&c.kind===item.kind);
 shelfNode.hidden=true;readerNode.hidden=false;setReading(true);
 if(!book&&!clip){readerNode.innerHTML='<div class="reader-error"><h1>Издание пока недоступно</h1><p>Его нет в текущем каталоге. Возможно, библиотека ещё обновляется.</p><button type="button" class="back" id="shelfBack">На все полки</button></div>';document.querySelector('#shelfBack').addEventListener('click',()=>backToShelves(data));return;}
 if(push)history.pushState({item},'',bookLocation(item));
 const title=book?book.title:clip.title;
 let content='';
 if(book){const pdf=escapeText(asset('media/book/'+book.id));content=`<div class="reader-heading">${book.cover?`<img class="reader-cover" src="${escapeText(asset('media/cover/'+book.id))}" alt="Обложка: ${escapeText(title)}">`:'<div></div>'}<div><h1>${escapeText(title)}</h1><div class="credits">${credit('Год',book.year)}${credit('Авторы',book.authors||book.author)}${credit('Сценаристы',book.writers)}${credit('Художники',book.artists)}</div></div></div>${book.description?`<p class="reader-description">${escapeText(book.description)}</p>`:''}<div class="reader-tools"><button type="button" id="pdfExpand" aria-pressed="false">Развернуть PDF</button><a href="${pdf}" download>Скачать PDF</a><span>PDF можно развернуть или скачать на устройство.</span></div><iframe src="${pdf}" title="${escapeText(title)} — PDF" allowfullscreen></iframe>`;}
 else{const file=escapeText(asset('media/clip/'+clip.id));const element={image:`<img src="${file}" alt="${escapeText(title)}">`,video:`<video controls playsinline preload="metadata" src="${file}"></video>`,audio:`<audio controls preload="metadata" src="${file}"></audio>`}[clip.kind];content=`<h1>${escapeText(title)}</h1>${element||''}`;}
 readerNode.innerHTML=`<button type="button" class="back" id="shelfBack">← На все полки</button>${content}`;
 document.querySelector('#shelfBack').addEventListener('click',()=>backToShelves(data));
 const expand=document.querySelector('#pdfExpand');if(expand)expand.addEventListener('click',()=>{const active=readerNode.classList.toggle('pdf-expanded');expand.setAttribute('aria-pressed',String(active));expand.textContent=active?'Вернуть к описанию':'Развернуть PDF';});
 readerNode.scrollIntoView({behavior:'auto',block:'start'});document.title=title+' — lecmedea.libary';
}
shelfNode.addEventListener('click',event=>{
 const mover=event.target.closest('[data-scroll]');
 if(mover){const track=shelfNode.querySelector(`[data-rail="${mover.dataset.scroll}"]`);if(track){const reduce=window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;track.scrollBy({left:Number(mover.dataset.dir)*Math.max(220,track.clientWidth*.7),behavior:reduce?'auto':'smooth'});}return;}
 const card=event.target.closest('[data-kind]');if(card&&libraryData)showItem(libraryData,{kind:card.dataset.kind,id:card.dataset.id},true);
});
document.querySelector('#bookSearch')?.addEventListener('input',()=>{if(libraryData)showShelf(libraryData);});
window.addEventListener('popstate',()=>{if(!libraryData)return;const item=parseItem(new URLSearchParams(location.search).get('item'));if(item)showItem(libraryData,item);else backToShelves(libraryData,false);});
const motion=document.querySelector('#fireMotion');
if(motion){let paused=false;try{paused=localStorage.getItem('ll-fire-paused')==='true';}catch{}const paint=()=>{document.body.classList.toggle('fire-paused',paused);motion.setAttribute('aria-pressed',String(paused));motion.textContent=paused?'Включить анимацию камина':'Остановить анимацию камина';};paint();motion.addEventListener('click',()=>{paused=!paused;try{localStorage.setItem('ll-fire-paused',String(paused));}catch{}paint();});}
fetch(asset('shelf.json'),{cache:'no-store'}).then(response=>{if(!response.ok)throw Error('catalog');return response.json();}).then(data=>{
 if(!data||!Array.isArray(data.books)||!Array.isArray(data.clips))throw Error('catalog');libraryData=data;showShelf(data);const item=parseItem(startParam());if(item)showItem(data,item);
}).catch(()=>{shelfNode.innerHTML='<p class="empty-note">Не удалось открыть каталог.<small>Обновите страницу или попробуйте зайти в библиотеку чуть позже.</small></p>';const count=document.querySelector('#catalogCount');if(count)count.textContent='Каталог недоступен';});
