(() => {
  "use strict";

  const exhibit = document.querySelector(".credentials");
  const groups = window.mrCertificateGroups;
  if (!exhibit || !groups?.length) return;

  const arabic = document.documentElement.lang.startsWith("ar");
  const locale = arabic ? "ar-IQ" : "en";
  const lang = arabic ? "ar" : "en";
  const copy = (en, ar) => arabic ? ar : en;
  const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)");
  const stops = groups.flatMap(group => group.cards.map(card => ({ group, card })));
  const allCards = Array.from(document.querySelectorAll(".credential"), a => stops.find(s => a.id === "credential-" + s.card.id).card);
  const asset = (card, variant) => exhibit.dataset.assets + card.id + "-" + variant + ".webp";
  const title = item => item.title[lang];
  const englishDate = new Intl.DateTimeFormat("en", {
    dateStyle: "medium",
    timeZone: "UTC",
    calendar: "gregory",
    numberingSystem: "latn"
  });
  const englishMonth = new Intl.DateTimeFormat("en", {
    month: "short",
    year: "numeric",
    timeZone: "UTC",
    calendar: "gregory",
    numberingSystem: "latn"
  });
  const numberFormatter = new Intl.NumberFormat(locale, { numberingSystem: "latn" });

  function displayDate(value) {
    if (value.length === 4) return value;
    if (value.length === 7) {
      const [year, month] = value.split("-");
      return arabic ? month + "/" + year : englishMonth.format(new Date(value + "-01T00:00:00Z"));
    }
    if (arabic) {
      // Assemble the numeric date without the direction marks added by Intl.
      const [year, month, day] = value.split("-");
      return [day, month, year].join("/");
    }
    return englishDate.format(new Date(value + "T00:00:00Z"));
  }

  function showMetadata(element, card) {
    element.replaceChildren();
    element.hidden = !card.issuer && !card.date;
    if (card.issuer) {
      const issuer = document.createElement("bdi");
      issuer.textContent = card.issuer;
      element.append(issuer);
    }
    if (card.date) {
      if (card.issuer) element.append(" · ");
      const date = document.createElement("time");
      date.className = "cert-date";
      date.dir = "ltr";
      date.dateTime = card.date;
      date.textContent = displayDate(card.date);
      element.append(date);
    }
  }

  function makeButton(label, className) {
    const button = document.createElement("button");
    button.type = "button";
    button.className = className;
    if (label) button.textContent = label;
    return button;
  }

  const dialog = document.querySelector(".cert-dialog");
  const viewTitle = dialog.querySelector("#cert-view-title");
  const viewMeta = dialog.querySelector(".cert-view-meta");
  const viewArea = dialog.querySelector(".cert-view-image");
  const viewImage = viewArea.querySelector("img");
  const zoom = dialog.querySelector(".cert-zoom");
  const editions = dialog.querySelector(".cert-editions");
  const viewCount = dialog.querySelector(".cert-view-count");
  const announcement = dialog.querySelector(".cert-view-announcement");
  const close = dialog.querySelector(".cert-close");
  const prev = dialog.querySelector(".cert-prev");
  const next = dialog.querySelector(".cert-next");
  let viewIndex = 0;
  let viewEdition = 1;
  let launchButton;

  function setZoom(enabled) {
    viewArea.classList.toggle("is-zoomed", enabled);
    zoom.setAttribute("aria-pressed", String(enabled));
    const zoomLabel = enabled ? copy("Fit image", "ملاءمة الصورة") : copy("Zoom in", "تكبير");
    zoom.setAttribute("aria-label", zoomLabel);
    zoom.title = zoomLabel;
    viewArea.scrollTo({ left: 0, top: 0, behavior: "instant" });
  }

  function showImage() {
    const card = allCards[viewIndex];
    viewImage.src = asset(card, viewEdition);
    const imageLabel = viewEdition === 1
      ? copy("Certificate: ", "شهادة: ")
      : copy("Course details: ", "تفاصيل الدورة: ");
    viewImage.alt = imageLabel + title(card);
    for (const [i, button] of Array.from(editions.children).entries()) {
      button.setAttribute("aria-pressed", String(i + 1 === viewEdition));
    }
    setZoom(false);
  }

  function renderViewer() {
    const card = allCards[viewIndex];
    viewTitle.textContent = title(card);
    showMetadata(viewMeta, card);
    viewCount.textContent = copy(
      (viewIndex + 1) + " of " + allCards.length,
      numberFormatter.format(viewIndex + 1) + " من " + numberFormatter.format(allCards.length)
    );
    prev.disabled = viewIndex === 0;
    next.disabled = viewIndex === allCards.length - 1;
    editions.replaceChildren();
    if (card.editions > 1) {
      for (let i = 1; i <= card.editions; i += 1) {
        const label = i === 1 ? copy("Certificate", "الشهادة") : copy("Course details", "تفاصيل الدورة");
        const button = makeButton(label, "mr-studio-button");
        button.addEventListener("click", () => {
          viewEdition = i;
          showImage();
        });
        editions.append(button);
      }
    }
    showImage();
  }

  function openViewer(index, trigger) {
    viewIndex = index;
    viewEdition = 1;
    launchButton = trigger;
    renderViewer();
    announcement.textContent = "";
    dialog.showModal();
  }

  function moveViewer(step, trigger) {
    const target = viewIndex + step;
    if (target < 0 || target >= allCards.length) return;
    viewIndex = target;
    viewEdition = 1;
    renderViewer();
    announcement.textContent = title(allCards[viewIndex]) + " · " + viewCount.textContent;
    if (trigger?.disabled) (step > 0 ? prev : next).focus();
    else if (!dialog.contains(document.activeElement)) close.focus();
  }
  prev.addEventListener("click", () => moveViewer(-1, prev));
  next.addEventListener("click", () => moveViewer(1, next));
  zoom.addEventListener("click", () => setZoom(zoom.getAttribute("aria-pressed") === "false"));
  dialog.addEventListener("keydown", event => {
    if (viewArea.classList.contains("is-zoomed") || event.target === viewArea) return;
    if (event.key !== "ArrowLeft" && event.key !== "ArrowRight") return;
    event.preventDefault();
    const forward = event.key === (arabic ? "ArrowLeft" : "ArrowRight");
    moveViewer(forward ? 1 : -1, event.target);
  });
  dialog.addEventListener("click", event => {
    if (event.target !== dialog) return;
    const box = dialog.getBoundingClientRect();
    if (event.clientX < box.left || event.clientX > box.right ||
        event.clientY < box.top || event.clientY > box.bottom) dialog.close();
  });
  dialog.addEventListener("close", () => {
    if (launchButton?.getClientRects().length && getComputedStyle(launchButton).visibility === "visible") {
      launchButton.focus({ preventScroll: true });
    } else {
      detailsTitle.focus({ preventScroll: true });
    }
  });

  const tiles = [...exhibit.querySelectorAll('.credential')];
  const controls = exhibit.querySelector('.gallery-controls');
  const back = controls.querySelector('[data-prev]');
  const forward = controls.querySelector('[data-next]');
  const detailsTitle = document.querySelector('#gallery-title');
  detailsTitle.tabIndex = -1;
  let page = 0;
  function showPage(num) {
    page = Math.max(0, Math.min(num,Math.ceil(tiles.length/4)-1));
    const first = page*4;
    tiles.forEach((a,i) => a.hidden = i<first || i>=first+4);
    const end=Math.min(first+4,tiles.length);
    const single=first+1===end;
    exhibit.querySelector('.gallery').classList.toggle('single-card',single);
    controls.querySelector('output').textContent=(single?end:(first+1)+'–'+end)+' / '+tiles.length;
    back.disabled = first===0;
    forward.disabled = first+4>=tiles.length;
    if(document.activeElement.disabled) (back.disabled?forward:back).focus({preventScroll:true});
  }
  function browse(delta){
    showPage(page+delta);
    const grid=exhibit.querySelector('.gallery');
    if(grid.getBoundingClientRect().top<90)grid.scrollIntoView({block:'start',behavior:reducedMotion.matches?'instant':'smooth'});
  }
  back.onclick = () => browse(-1);
  forward.onclick = () => browse(1);
  controls.hidden = false;
  showPage(0);
  // Measure all labels once at the real column width, including long bilingual
  // course names. Only the four active links participate in tab order.
  const grid=exhibit.querySelector('.gallery');
  function measureCaptions(){
    const column=tiles.find(a=>!a.hidden);
    if(!column || !column.offsetWidth)return;
    const measure=document.createElement('div');
    measure.setAttribute('aria-hidden','true');
    measure.className='credential';
    measure.style.cssText='position:absolute;visibility:hidden;pointer-events:none;inset:0 auto auto 0;display:block;width:'+column.offsetWidth+'px;animation:none';
    tiles.forEach(a=>{
      measure.append(a.querySelector('strong').cloneNode(true),a.querySelector('span').cloneNode(true));
    });
    grid.append(measure);
    const maxHeight=selector=>Math.max(...Array.from(measure.querySelectorAll(selector),node=>node.offsetHeight));
    const nameHeight=maxHeight('strong'), issuerHeight=maxHeight('span');
    measure.remove();
    grid.style.setProperty('--name-space',nameHeight+'px');
    grid.style.setProperty('--issuer-space',issuerHeight+'px');
  }
  measureCaptions();
  document.fonts?.ready.then(measureCaptions);
  if('ResizeObserver' in window){
    let width=grid.clientWidth;
    new ResizeObserver(()=>{
      if(width!==grid.clientWidth){
        width=grid.clientWidth;
        measureCaptions();
      }
    }).observe(grid);
  }else window.addEventListener('resize',measureCaptions);

  const followsLink = e => e.ctrlKey || e.metaKey || e.shiftKey || e.altKey || e.button!==0;
  const supportsDialog = typeof dialog.showModal === 'function';
  if(!supportsDialog)return;
  for(const [i,a] of tiles.entries()){
    a.setAttribute('aria-haspopup','dialog');
    a.onclick = e => {
      if(followsLink(e))return;
      e.preventDefault();
      openViewer(i,a);
    };
  }
  let start;
  viewArea.addEventListener('touchstart',e=>{
    start = e.touches.length===1 ? e.touches[0] : null;
  },{passive:true});
  viewArea.addEventListener('touchend',e=>{
    if(!start || viewArea.classList.contains('is-zoomed'))return;
    const dx=e.changedTouches[0].clientX-start.clientX;
    const dy=e.changedTouches[0].clientY-start.clientY;
    if(Math.abs(dx)>55 && Math.abs(dx)>Math.abs(dy)*1.6)moveViewer((dx<0)!==arabic ? 1 : -1);
    start=null;
  },{passive:true});
  viewImage.addEventListener('load',()=>{
    if(!reducedMotion.matches)viewImage.animate([{opacity:.45},{opacity:1}],{duration:200});
  });
  const sheets = [...document.querySelectorAll('dialog.sheet')];
  const cv = document.querySelector('[data-preview]');
  function present(sheet){
    if(sheet.open)return;
    document.querySelector('.restore-window').hidden=true;
    sheet.showModal();
    sheet.querySelector('.sheet-body').scrollTop=0;
  }
  for(const sheet of sheets){
    const links=sheet.id==='cv'?[cv]:[...document.querySelectorAll('#work a[href]')].filter(link=>link.getAttribute('href').replace(/index\.html$/,'')===sheet.dataset.route);
    links.forEach(a=>{
      a.setAttribute('aria-haspopup','dialog');
      a.setAttribute('aria-controls',sheet.id);
      a.addEventListener('click',e=>{
        if(followsLink(e))return;
        e.preventDefault();
        present(sheet);
      });
    });
    sheet.addEventListener('click',e=>{
      if(e.target!==sheet)return;
      const box=sheet.getBoundingClientRect();
      if(e.clientX<box.left || e.clientX>box.right || e.clientY<box.top || e.clientY>box.bottom)sheet.close();
    });
    sheet.addEventListener('close',()=>{

      if(location.hash==='#'+sheet.id)history.replaceState(null,'',location.pathname+location.search+(sheet.id==='cv'?'#main':'#work'));
    });
  }
  function followFragment(){
    const id=location.hash.slice(1);
    const target=document.getElementById(id);
    if(id==='certificates')target.scrollIntoView({block:'start',behavior:'instant'});
    if(tiles.includes(target)){
      showPage(Math.floor(tiles.indexOf(target)/4));
      target.scrollIntoView({block:'center'});
    }
    if(sheets.includes(target))present(target);
    if(tiles.includes(target)||sheets.includes(target)){
      const alt=document.querySelector('.language-toggle');
      alt.href=alt.href.split('#')[0]+location.hash;
    }
  }
  followFragment();
  window.addEventListener('hashchange',followFragment);
  const restore=document.querySelector('.restore-window');
  for(const sheet of sheets){
    sheet.querySelector('.red').onclick=()=>sheet.close();
    sheet.querySelector('.yellow').onclick=()=>{
      const body=sheet.querySelector('.sheet-body');
      const top=body.scrollTop;
      sheet.close();
      restore.hidden=false;
      restore.textContent='↗  '+(sheet===document.getElementById('cv')?'CV':sheet.querySelector('h2').textContent);
      restore.onclick=()=>{
        restore.hidden=true;
        present(sheet);
        body.scrollTop=top;
      };
      restore.focus({preventScroll:true});
    };
    const expand=sheet.querySelector('button.green');
    if(expand)expand.onclick=()=>expand.setAttribute('aria-pressed',sheet.classList.toggle('maximized'));
    sheet.addEventListener('close',()=>{
      sheet.classList.remove('maximized');
      expand?.setAttribute('aria-pressed','false');
    });
  }
  if('IntersectionObserver' in window){
    const reveal=new IntersectionObserver(entries=>{
      for(const {target:el,isIntersecting} of entries){
        if(el.matches('.mr-build-stage')){
          el.classList.toggle('mr-building',isIntersecting && !reducedMotion.matches);
          continue;
        }
        if(!isIntersecting || reducedMotion.matches)continue;
        const fade=(item,delay,from)=>item.animate([from,{opacity:1,translate:'0 0'}],
          {delay,duration:770,easing:'cubic-bezier(.2,.75,.22,1)',fill:'backwards'});
        if(el.matches('.project')){
          el.querySelectorAll('p,.project-link').forEach((node,i)=>fade(node,90*i,{opacity:0,translate:'0 24px'}));
        }else if(el.matches('.gallery')){
          el.querySelectorAll('.credential:not([hidden])').forEach((node,i)=>fade(node,90*i,{opacity:0,translate:'0 32px'}));
        }else fade(el,0,{opacity:0,translate:'0 30px'});
        reveal.unobserve(el);
      }
    },{rootMargin:'0px 0px -4% 0px'});
    document.querySelectorAll('.service,.process li,.project,.mr-build-stage,.gallery,.credentials .laurel,.contact-socials').forEach(el=>reveal.observe(el));
  }

})();