'use strict';
(() => {
 const base = new URL('./', document.currentScript.src);
 let modulePromise = null, dispose = null;
 window.LLpdfDispose = () => { if (dispose) { dispose(); dispose = null; } };
 window.LLpdfMount = async (root, url) => {
  window.LLpdfDispose();
  let stopped = false, documentTask = null, pdf = null, task = null;
  let page = 1, zoom = 1, busy = false, pending = null, resizeTimer = null, natural = null, pinch = null;
  root.innerHTML = `<div class="reader-console" role="group" aria-label="Пульт чтения">
   <div class="console-grip" aria-hidden="true"></div>
   <div class="pdf-controls">
    <button type="button" class="console-direction" data-pdf-prev aria-label="Предыдущая страница">◀</button>
    <label class="console-display"><span>Страница</span><span class="console-page-line"><input data-pdf-page type="text" inputmode="text" enterkeyhint="go" autocomplete="off" autocapitalize="off" spellcheck="false" value="1" aria-label="Номер страницы"><span data-pdf-total></span></span></label>
    <button type="button" class="console-go" data-pdf-go>Перейти</button>
    <button type="button" class="console-direction" data-pdf-next aria-label="Следующая страница">▶</button>
   </div>
   <div class="console-secondary"><div class="pdf-zoom"><button type="button" data-zoom-out aria-label="Уменьшить">−</button><output data-zoom-value>100%</output><button type="button" data-zoom-in aria-label="Увеличить">+</button></div><button type="button" class="console-screen" data-device-screen aria-label="Во весь экран устройства">⛶</button></div>
   <p class="pdf-status" role="status" aria-live="polite">Открываю материал…</p>
  </div><div class="pdf-paper" tabindex="0" aria-label="Страница материала. Можно увеличивать и перемещать"><canvas aria-label="Страница PDF"></canvas></div>`;
  const canvas = root.querySelector('canvas'), paper = root.querySelector('.pdf-paper');
  const status = root.querySelector('.pdf-status'), prev = root.querySelector('[data-pdf-prev]'), next = root.querySelector('[data-pdf-next]');
  const input = root.querySelector('[data-pdf-page]'), total = root.querySelector('[data-pdf-total]'), go = root.querySelector('[data-pdf-go]');
  function controls() {
   const desired = pending?.page || page;
   prev.disabled = !pdf || desired <= 1;
   next.disabled = !pdf || desired >= pdf.numPages;
   // Keep the keyboard and the Go button stable during rendering. A later request is queued.
   input.disabled = !pdf; go.disabled = !pdf;
   root.setAttribute('aria-busy', String(busy));
  }
  function dimensions() {
   if (!natural) return;
   const width = Math.max(1, paper.clientWidth) * zoom;
   canvas.style.width = width + 'px';
   canvas.style.height = width * natural.height / natural.width + 'px';
  }
  function focalPoint(x, y) {
   const r = canvas.getBoundingClientRect();
   return {x: (x-r.left)/Math.max(1,r.width), y: (y-r.top)/Math.max(1,r.height)};
  }
  function setZoom(value, anchor, client) {
   if (!natural) return;
   const r = paper.getBoundingClientRect();
   client ||= {x:r.left+paper.clientWidth/2, y:r.top+paper.clientHeight/2};
   anchor ||= focalPoint(client.x,client.y);
   zoom = Math.max(1, Math.min(4, value));
   dimensions();
   root.querySelector('[data-zoom-value]').textContent = Math.round(zoom*100)+'%';
   const c = canvas.getBoundingClientRect();
   paper.scrollLeft = anchor.x*c.width - (client.x-r.left-paper.clientLeft);
   paper.scrollTop = anchor.y*c.height - (client.y-r.top-paper.clientTop);
  }
  async function render(number, reset = false) {
   if (stopped || !pdf) return;
   const target = Math.max(1,Math.min(pdf.numPages,Math.trunc(number)));
   if (!Number.isFinite(target)) return;
   pending = {page:target,reset}; controls();
   if (busy) return;
   busy = true;
   try {
    while (pending && !stopped) {
     const request = pending; pending = null; controls();
     status.textContent = 'Открываю страницу '+request.page+'…';
     const sheet = await pdf.getPage(request.page); if(stopped) break;
     natural = sheet.getViewport({scale:1}); dimensions();
     let scale = Math.max(1,paper.clientWidth)*zoom/natural.width*Math.min(window.devicePixelRatio||1,2);
     scale = Math.min(scale,Math.sqrt(6000000/(natural.width*natural.height)));
     const viewport = sheet.getViewport({scale});
     canvas.width = Math.ceil(viewport.width); canvas.height = Math.ceil(viewport.height);
     task = sheet.render({canvasContext:canvas.getContext('2d'),viewport,background:'#fff'});
     await task.promise; if(stopped) break;
     page = request.page;
     const external=root.closest?.('#reader')?.querySelector('.external-reader');
     if(external){const target=new URL(external.href);target.searchParams.set('page',String(page));external.href=target.href;}
     if (request.reset) { paper.scrollTop=0; paper.scrollLeft=0; }
     canvas.setAttribute('aria-label','Страница '+page+' из '+pdf.numPages);
     // Editing a new page number must not be overwritten by a render finishing in the background.
     if(document.activeElement!==input) input.value=String(page);
     total.textContent='/ '+pdf.numPages;
     status.textContent='Страница '+page+' из '+pdf.numPages;
    }
   } catch(error) {
    if(!stopped) status.textContent='Страница не загрузилась. Нажмите «Перейти», чтобы повторить.';
   } finally { busy=false; if(!stopped) controls(); }
  }
  function jump() {
   const draft=input.value.trim();
   if(!/^\d+$/.test(draft) || Number(draft)<1 || Number(draft)>pdf.numPages) {
    status.textContent='Введите номер от 1 до '+pdf.numPages;return;
   }
   render(Number(draft),true);
  }
  prev.addEventListener('click',()=>render((pending?.page||page)-1,true));
  next.addEventListener('click',()=>render((pending?.page||page)+1,true));
  // No change/blur handler: Samsung keyboards must remain open until the user submits.
  go.addEventListener('click',jump);
  input.addEventListener('keydown',event=>{if(event.key==='Enter'){event.preventDefault();jump();}});
  root.querySelector('[data-zoom-in]').addEventListener('click',()=>{setZoom(zoom+.25);render(page);});
  root.querySelector('[data-zoom-out]').addEventListener('click',()=>{setZoom(zoom-.25);render(page);});
  root.querySelector('[data-device-screen]').addEventListener('click',()=>window.LLrequestReaderFullscreen?.());
  const midpoint=t=>({x:(t[0].clientX+t[1].clientX)/2,y:(t[0].clientY+t[1].clientY)/2});
  const distance=t=>Math.hypot(t[0].clientX-t[1].clientX,t[0].clientY-t[1].clientY);
  paper.addEventListener('touchstart',event=>{
   if(event.touches.length!==2 || !natural) return;
   const point=midpoint(event.touches);
   pinch={distance:Math.max(1,distance(event.touches)),zoom,anchor:focalPoint(point.x,point.y)};
  },{passive:true});
  paper.addEventListener('touchmove',event=>{
   if(!pinch || event.touches.length!==2)return;
   event.preventDefault();setZoom(pinch.zoom*distance(event.touches)/pinch.distance,pinch.anchor,midpoint(event.touches));
  },{passive:false});
  const finishPinch=()=>{if(!pinch)return;pinch=null;render(page);};
  paper.addEventListener('touchend',finishPinch);paper.addEventListener('touchcancel',finishPinch);
  function onResize() { clearTimeout(resizeTimer);resizeTimer=setTimeout(()=>{if(!stopped){dimensions();render(page);}},160); }
  window.addEventListener('resize',onResize);window.addEventListener('ll-reader-resize',onResize);
  dispose=()=>{stopped=true;clearTimeout(resizeTimer);window.removeEventListener('resize',onResize);window.removeEventListener('ll-reader-resize',onResize);if(task)task.cancel();if(documentTask)Promise.resolve(documentTask.destroy()).catch(()=>{});};
  controls();
  try {
   modulePromise ||= import(new URL('assets/pdfjs/pdf.min.mjs',base).href).catch(error=>{modulePromise=null;throw error;});
   const pdfjs = await modulePromise; if(stopped)return;
   pdfjs.GlobalWorkerOptions.workerSrc=new URL('assets/pdfjs/pdf.worker.min.mjs',base).href;
   documentTask=pdfjs.getDocument({url,standardFontDataUrl:new URL('assets/pdfjs/standard_fonts/',base).href,wasmUrl:new URL('assets/pdfjs/wasm/',base).href,isEvalSupported:false,enableXfa:false});
   pdf=await documentTask.promise;if(stopped)return;
   total.textContent='/ '+pdf.numPages;controls();const initial=new URLSearchParams(window.location?.search||'').get('page')||'1';await render(/^\d+$/.test(initial)?Number(initial):1,true);
  }catch(error){if(!stopped)status.textContent='Не удалось открыть материал. Обновите страницу и попробуйте ещё раз.';}
 };
})();
