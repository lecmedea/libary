'use strict';
(()=>{
 const base=new URL('./',document.currentScript.src);let modulePromise=null,dispose=null;
 window.LLpdfDispose=()=>{if(dispose){dispose();dispose=null;}};
 window.LLpdfMount=async(root,url)=>{
  window.LLpdfDispose();let stopped=false,documentTask=null,pdf=null,task=null,page=1,zoom=1,resizeTimer=null;
  const onResize=()=>{clearTimeout(resizeTimer);resizeTimer=setTimeout(()=>{if(!stopped)render(page);},150);};window.addEventListener('resize',onResize);window.addEventListener('ll-reader-resize',onResize);
  dispose=()=>{stopped=true;clearTimeout(resizeTimer);window.removeEventListener('resize',onResize);window.removeEventListener('ll-reader-resize',onResize);if(task)task.cancel();if(documentTask)documentTask.destroy().catch(()=>{});};
  root.innerHTML='<div class="pdf-controls"><button type="button" data-pdf-prev aria-label="Предыдущая страница">←</button><label>Страница <input data-pdf-page type="number" min="1" value="1" aria-label="Страница PDF"></label><span data-pdf-total></span><button type="button" data-pdf-go>Перейти</button><button type="button" data-pdf-next aria-label="Следующая страница">→</button></div><p class="pdf-status" role="status">Открываю PDF…</p><div class="pdf-zoom"><button type="button" data-zoom-out aria-label="Уменьшить">−</button><output data-zoom-value>100%</output><button type="button" data-zoom-in aria-label="Увеличить">+</button></div><div class="pdf-paper"><canvas aria-label="Страница PDF"></canvas></div>';
  const canvas=root.querySelector('canvas'),status=root.querySelector('.pdf-status'),prev=root.querySelector('[data-pdf-prev]'),next=root.querySelector('[data-pdf-next]'),input=root.querySelector('[data-pdf-page]'),total=root.querySelector('[data-pdf-total]'),go=root.querySelector('[data-pdf-go]');
  let busy=false;const controls=()=>{prev.disabled=busy||page<=1;next.disabled=busy||!pdf||page>=pdf.numPages;input.disabled=busy||!pdf;go.disabled=busy||!pdf;};controls();
  async function render(number){
   if(stopped||busy||!pdf)return;page=Math.max(1,Math.min(pdf.numPages,number));busy=true;controls();status.textContent='Загружаю страницу '+page+'…';
   try{
    const sheet=await pdf.getPage(page);if(stopped)return;
    const natural=sheet.getViewport({scale:1}),width=Math.max(260,root.clientWidth-24);let scale=width*zoom/natural.width*Math.min(window.devicePixelRatio||1,2);
    scale=Math.min(scale,Math.sqrt(6000000/(natural.width*natural.height)));const viewport=sheet.getViewport({scale});canvas.style.width=String(zoom*100)+'%';canvas.width=Math.ceil(viewport.width);canvas.height=Math.ceil(viewport.height);
    task=sheet.render({canvasContext:canvas.getContext('2d'),viewport,background:'#fff'});await task.promise;if(stopped)return;
    canvas.setAttribute('aria-label','Страница '+page+' из '+pdf.numPages);input.value=String(page);total.textContent='из '+pdf.numPages;status.textContent='Страница '+page+' из '+pdf.numPages;
   }catch(error){if(!stopped)status.textContent='Не удалось отобразить страницу. Попробуйте открыть материал ещё раз.';}
   finally{busy=false;if(!stopped)controls();}
  }
  const applyZoom=value=>{if(busy)return;zoom=Math.max(1,Math.min(4,value));root.querySelector('[data-zoom-value]').textContent=Math.round(zoom*100)+'%';render(page);};root.querySelector('[data-zoom-in]').addEventListener('click',()=>applyZoom(zoom+.25));root.querySelector('[data-zoom-out]').addEventListener('click',()=>applyZoom(zoom-.25));
  let pinch=null;const distance=touches=>Math.hypot(touches[0].clientX-touches[1].clientX,touches[0].clientY-touches[1].clientY);const paper=root.querySelector('.pdf-paper');paper.addEventListener('touchstart',event=>{if(event.touches.length===2)pinch={distance:distance(event.touches),zoom};},{passive:true});paper.addEventListener('touchend',()=>{if(pinch){const target=pinch.target;pinch=null;if(target)applyZoom(target);}});paper.addEventListener('touchmove',event=>{if(pinch&&event.touches.length===2){event.preventDefault();pinch.target=Math.max(1,Math.min(4,pinch.zoom*distance(event.touches)/pinch.distance));canvas.style.width=pinch.target*100+'%';}},{passive:false});
  prev.addEventListener('click',()=>render(page-1));next.addEventListener('click',()=>render(page+1));input.addEventListener('change',()=>render(Number(input.value)||1));go.addEventListener('click',()=>render(Number(input.value)||1));input.addEventListener('keydown',event=>{if(event.key==='Enter'){event.preventDefault();render(Number(input.value)||1);}});
  try{
   modulePromise||=import(new URL('assets/pdfjs/pdf.min.mjs',base).href).catch(error=>{modulePromise=null;throw error;});const pdfjs=await modulePromise;if(stopped)return;
   pdfjs.GlobalWorkerOptions.workerSrc=new URL('assets/pdfjs/pdf.worker.min.mjs',base).href;
   documentTask=pdfjs.getDocument({url,standardFontDataUrl:new URL('assets/pdfjs/standard_fonts/',base).href,wasmUrl:new URL('assets/pdfjs/wasm/',base).href,isEvalSupported:false,enableXfa:false});pdf=await documentTask.promise;if(stopped)return;
   input.max=String(pdf.numPages);total.textContent='из '+pdf.numPages;await render(1);
  }catch(error){if(!stopped)status.textContent='Не удалось открыть просмотрщик. Обновите страницу и попробуйте ещё раз.';}
 };
})();
