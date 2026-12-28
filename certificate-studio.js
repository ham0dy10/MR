(() => {
  "use strict";

  const exhibit = document.querySelector(".cert-exhibit");
  const groups = window.mrCertificateGroups;
  if (!exhibit || !groups?.length) return;

  const arabic = document.documentElement.lang.startsWith("ar");
  const locale = arabic ? "ar-IQ" : "en";
  const lang = arabic ? "ar" : "en";
  const copy = (en, ar) => arabic ? ar : en;
  const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)");
  const stops = groups.flatMap(group => group.cards.map(card => ({ group, card })));
  const allCards = stops.map(({ card }) => card);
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

  const intro = document.querySelector(".mr-build-stage");
  if (!reducedMotion.matches && !location.hash) intro.classList.add("mr-building");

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

  const studio = exhibit.querySelector(".cert-studio");
  const world = studio.querySelector(".cert-world");
  const floor = studio.querySelector(".cert-floor");
  const detailsTitle = studio.querySelector(".cert-title");
  const caption = studio.querySelector(".cert-caption");
  const categoryIndex = studio.querySelector(".cert-category-index");
  const lastStop = stops.length - 1;
  const scrollPerStop = 156;
  const scrollLength = lastStop * scrollPerStop;
  let active = -1;
  let camera = 0;
  let startY = 0;
  let staticStop = 0;
  let layout;
  let frameId = 0;
  let lastTime = 0;
  let firstVisible = 0;
  let lastVisible = -1;
  const frames = stops.map(({ card }, index) => {
    const frame = makeButton("", "cert-wall-frame");
    frame.tabIndex = -1;
    frame.setAttribute("aria-label", copy("Open certificate: ", "افتح الشهادة: ") + title(card));
    frame.addEventListener("click", () => openViewer(index, frame));
    const image = document.createElement("img");
    image.alt = "";
    image.decoding = "async";
    image.dataset.source = asset(card, "thumb");
    frame.append(image);
    world.append(frame);
    return frame;
  });

  const categoryLabels = {
    development: copy("Programming", "البرمجة"),
    network: copy("Networks", "الشبكات"),
    ai: copy("AI", "الذكاء الاصطناعي"),
    support: copy("IT Support", "الدعم"),
    professional: copy("Skills", "المهارات")
  };
  const categoryLinks = new Map();
  for (const group of groups) {
    const first = stops.findIndex(stop => stop.group === group);
    if (first < 0) continue;
    const shortLabel = categoryLabels[group.id];
    const control = makeButton(shortLabel || title(group), "cert-category-link");
    if (shortLabel) {
      control.title = title(group);
      control.setAttribute("aria-label", shortLabel + " — " + title(group));
    }
    control.addEventListener("click", () => jumpToStop(first));
    categoryLinks.set(group, control);
    categoryIndex.append(control);
  }

  function jumpToStop(stop) {
    if (reducedMotion.matches) {
      staticStop = stop;
    } else {
      window.scrollTo({ top: startY + stop * scrollPerStop, behavior: "instant" });
    }
    camera = stop;
    lastTime = 0;
    showStop(stop);
    requestRender();
  }

  function measureCorridor() {
    const width = studio.clientWidth;
    const height = studio.clientHeight;
    const inset = reducedMotion.matches
      ? getComputedStyle(document.documentElement).scrollPaddingTop
      : getComputedStyle(studio).top;
    startY = exhibit.getBoundingClientRect().top + window.scrollY - (parseFloat(inset) || 0);
    if (layout?.width !== width || layout?.height !== height) {
      const narrow = width <= 680;
      const perspective = narrow ? width * .88 : Math.min(950, Math.max(505, width * .52));
      const gap = perspective * .46;
      const edge = width * (narrow ? .64 : .49);
      const firstDepth = perspective * (narrow ? 1.06 : .67);
      const frameWidth = Math.min(420, gap * 1.03);
      const frameHeight = Math.min(height * .5, frameWidth * (narrow ? 1.15 : .93));
      const y = height * (narrow ? .14 : .13);
      layout = { width, height, gap, firstDepth, perspective };
      studio.style.setProperty("--perspective", perspective + "px");

      frames.forEach((frame, index) => {
        const side = (index % 2 ? 1 : -1) * (arabic ? -1 : 1);
        const z = -firstDepth - index * gap;
        Object.assign(frame.style, {
          width: frameWidth + "px",
          height: frameHeight + "px",
          left: -frameWidth / 2 + "px",
          top: -frameHeight / 2 + "px",
          transform: `translate3d(${side * edge}px,${y}px,${z}px) rotateY(${-side * 86}deg)`
        });
      });
    }
    requestRender();
  }

  function renderVisibleFrames() {
    const near = (layout.perspective * .12 - layout.firstDepth) / layout.gap;
    const far = (layout.perspective * 5.6 - layout.firstDepth) / layout.gap;
    const first = Math.max(0, Math.ceil(camera + near));
    const last = Math.min(lastStop, Math.floor(camera + far));
    if (first === firstVisible && last === lastVisible) return;
    for (let i = firstVisible; i <= lastVisible; i += 1) {
      if (i < first || i > last) frames[i].classList.remove("is-in-view");
    }
    for (let i = first; i <= last; i += 1) {
      if (i >= firstVisible && i <= lastVisible) continue;
      const frame = frames[i];
      const photo = frame.firstElementChild;
      if (!photo.hasAttribute("src")) photo.src = photo.dataset.source;
      frame.classList.add("is-in-view");
    }
    firstVisible = first;
    lastVisible = last;
  }

  function showStop(stop) {
    if (stop === active) return;
    frames[active]?.classList.remove("is-current");
    active = stop;
    frames[active].classList.add("is-current");

    const { card, group } = stops[active];
    for (const [category, control] of categoryLinks) {
      if (category === group) control.setAttribute("aria-current", "location");
      else control.removeAttribute("aria-current");
    }
    detailsTitle.textContent = title(card);
    detailsTitle.dir = lang === "ar" ? "rtl" : "ltr";
    detailsTitle.setAttribute("aria-label", copy("Open certificate: ", "افتح الشهادة: ") + title(card));
    showMetadata(caption, card);
  }

  function renderCorridor(time) {
    frameId = 0;
    const previous = camera;
    const target = reducedMotion.matches ? staticStop :
      Math.min(lastStop, Math.max(0, (window.scrollY - startY) / scrollPerStop));
    const elapsed = lastTime ? Math.min(48, time - lastTime) : 16;
    const settled = reducedMotion.matches || Math.abs(target - camera) < .007;
    camera = settled ? target : camera + (target - camera) * (1 - Math.exp(-elapsed / 49));
    lastTime = settled ? 0 : time;

    const stop = Math.round(camera);
    const distance = camera * layout.gap;
    world.style.transform = `translate3d(0,0,${distance}px)`;
    // Project the same camera distance onto the floor and repeat every tile.
    const floorDistance = distance * floorPerspective / layout.perspective;
    const floorPhase = reducedMotion.matches ? 0 : floorDistance % tileDepth;
    floor.style.setProperty("--floor-phase", `${floorPhase}px`);
    renderVisibleFrames();
    showStop(stop);

    if (!settled && previous !== camera) requestRender();
  }

  function requestRender() {
    if (!frameId) frameId = requestAnimationFrame(renderCorridor);
  }

  detailsTitle.addEventListener("click", () => openViewer(active, detailsTitle));
  reducedMotion.addEventListener("change", () => {
    intro.classList.remove("mr-building");
    if (reducedMotion.matches) staticStop = Math.max(0, active);
    measureCorridor();
  });

  exhibit.style.setProperty("--travel-length", scrollLength + "px");
  exhibit.hidden = false;
  const floorStyle = getComputedStyle(floor);
  const floorPerspective = parseFloat(floorStyle.getPropertyValue("--floor-perspective"));
  const tileDepth = parseFloat(floorStyle.getPropertyValue("--floor-tile-depth"));
  showStop(0);
  measureCorridor();
  window.addEventListener("scroll", () => {
    if (!reducedMotion.matches) requestRender();
  }, { passive: true });
  window.addEventListener("resize", measureCorridor);
  if ("ResizeObserver" in window) {
    const resize = new ResizeObserver(measureCorridor);
    resize.observe(intro);
    resize.observe(studio);
  }
  if (location.hash === "#certificates") {
    window.scrollTo({ top: startY, behavior: "instant" });
  }
})();
