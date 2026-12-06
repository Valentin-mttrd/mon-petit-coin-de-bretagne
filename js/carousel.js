/* Mon Petit Coin de Bretagne — carrousels de photos
 *
 * Les carrousels s'ajoutent et se modifient depuis l'espace d'administration (/admin/).
 * Structure enregistrée dans les pages :
 *   <div class="carousel" data-carousel>
 *     <div class="carousel__track">
 *       <figure class="carousel__slide"><img src="…" alt="…"><figcaption>…</figcaption></figure>
 *       …
 *     </div>
 *   </div>
 * Sans JavaScript, la bande de photos reste défilable au doigt ou à la souris.
 * Ce script ajoute les flèches, les points, le clavier et l'agrandissement plein écran.
 */
(function () {
  "use strict";

  var ARROW_L = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M15 18l-6-6 6-6"/></svg>';
  var ARROW_R = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M9 18l6-6-6-6"/></svg>';

  function setup(root, index) {
    var track = root.querySelector(".carousel__track");
    if (!track || root.hasAttribute("data-carousel-ready")) return;
    var slides = Array.prototype.slice.call(track.querySelectorAll(".carousel__slide"));
    if (!slides.length) return;
    root.setAttribute("data-carousel-ready", "");
    root.setAttribute("role", "region");
    root.setAttribute("aria-roledescription", "carrousel");
    if (!root.hasAttribute("aria-label")) root.setAttribute("aria-label", "Photos");
    track.setAttribute("tabindex", "0");

    slides.forEach(function (s, i) {
      s.setAttribute("aria-label", (i + 1) + " sur " + slides.length);
      var img = s.querySelector("img");
      if (img) img.addEventListener("click", function () { openLightbox(slides, i); });
    });

    if (slides.length < 2) return;

    var prev = document.createElement("button");
    prev.type = "button"; prev.className = "carousel__btn carousel__btn--prev";
    prev.setAttribute("aria-label", "Photo précédente"); prev.innerHTML = ARROW_L;
    var next = document.createElement("button");
    next.type = "button"; next.className = "carousel__btn carousel__btn--next";
    next.setAttribute("aria-label", "Photo suivante"); next.innerHTML = ARROW_R;
    var dots = document.createElement("div");
    dots.className = "carousel__dots";
    slides.forEach(function (s, i) {
      var d = document.createElement("button");
      d.type = "button"; d.setAttribute("aria-label", "Aller à la photo " + (i + 1));
      d.addEventListener("click", function () { go(i); });
      dots.appendChild(d);
    });
    root.appendChild(prev); root.appendChild(next); root.appendChild(dots);

    function left(i) { return slides[i].offsetLeft - track.offsetLeft - (track.clientWidth - slides[i].offsetWidth) / 2; }
    function current() {
      var center = track.scrollLeft + track.clientWidth / 2, best = 0, dist = Infinity;
      slides.forEach(function (s, i) {
        var c = s.offsetLeft - track.offsetLeft + s.offsetWidth / 2, d = Math.abs(c - center);
        if (d < dist) { dist = d; best = i; }
      });
      return best;
    }
    function go(i) {
      i = Math.max(0, Math.min(slides.length - 1, i));
      track.scrollTo({ left: Math.max(0, left(i)), behavior: matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth" });
    }
    function update() {
      var c = current(), max = track.scrollWidth - track.clientWidth - 2;
      prev.disabled = track.scrollLeft <= 2;
      next.disabled = track.scrollLeft >= max;
      Array.prototype.forEach.call(dots.children, function (d, i) { d.setAttribute("aria-current", i === c ? "true" : "false"); });
    }
    prev.addEventListener("click", function () { go(current() - 1); });
    next.addEventListener("click", function () { go(current() + 1); });
    track.addEventListener("keydown", function (e) {
      if (e.key === "ArrowRight") { e.preventDefault(); go(current() + 1); }
      if (e.key === "ArrowLeft") { e.preventDefault(); go(current() - 1); }
    });
    var t;
    track.addEventListener("scroll", function () { clearTimeout(t); t = setTimeout(update, 60); }, { passive: true });
    window.addEventListener("resize", update);
    Array.prototype.forEach.call(track.querySelectorAll("img"), function (img) { if (!img.complete) img.addEventListener("load", update); });
    update();
  }

  /* ---- Agrandissement plein écran ---- */
  var box, boxImg, boxCap, boxCount, list = [], pos = 0, lastFocus;
  function buildBox() {
    box = document.createElement("div");
    box.className = "lightbox";
    box.setAttribute("role", "dialog");
    box.setAttribute("aria-modal", "true");
    box.setAttribute("aria-label", "Photo agrandie");
    box.innerHTML = '<button type="button" class="lightbox__close" aria-label="Fermer">×</button>' +
      '<button type="button" class="lightbox__nav lightbox__nav--prev" aria-label="Photo précédente">' + ARROW_L + "</button>" +
      '<figure class="lightbox__figure"><img alt=""><figcaption></figcaption></figure>' +
      '<button type="button" class="lightbox__nav lightbox__nav--next" aria-label="Photo suivante">' + ARROW_R + "</button>" +
      '<p class="lightbox__count"></p>';
    boxImg = box.querySelector("img"); boxCap = box.querySelector("figcaption"); boxCount = box.querySelector(".lightbox__count");
    box.querySelector(".lightbox__close").addEventListener("click", closeBox);
    box.querySelector(".lightbox__nav--prev").addEventListener("click", function () { show(pos - 1); });
    box.querySelector(".lightbox__nav--next").addEventListener("click", function () { show(pos + 1); });
    box.addEventListener("click", function (e) { if (e.target === box || e.target.classList.contains("lightbox__figure")) closeBox(); });
    var x0 = null;
    box.addEventListener("touchstart", function (e) { x0 = e.touches[0].clientX; }, { passive: true });
    box.addEventListener("touchend", function (e) {
      if (x0 == null) return;
      var dx = e.changedTouches[0].clientX - x0; x0 = null;
      if (Math.abs(dx) > 50) show(pos + (dx < 0 ? 1 : -1));
    });
    document.body.appendChild(box);
  }
  function onKey(e) {
    if (e.key === "Escape") closeBox();
    if (e.key === "ArrowRight") show(pos + 1);
    if (e.key === "ArrowLeft") show(pos - 1);
  }
  function show(i) {
    pos = (i + list.length) % list.length;
    var el = list[pos], img = el.tagName === "IMG" ? el : el.querySelector("img"), cap = el.querySelector && el.querySelector("figcaption");
    boxImg.src = img.currentSrc || img.src;
    boxImg.alt = img.alt || "";
    boxCap.textContent = cap ? cap.textContent : "";
    boxCap.hidden = !cap || !cap.textContent.trim();
    boxCount.textContent = list.length > 1 ? (pos + 1) + " / " + list.length : "";
    Array.prototype.forEach.call(box.querySelectorAll(".lightbox__nav"), function (b) { b.hidden = list.length < 2; });
  }
  function openLightbox(slides, i) {
    if (!box) buildBox();
    list = slides; lastFocus = document.activeElement;
    show(i);
    box.classList.add("is-open");
    document.documentElement.style.overflow = "hidden";
    document.addEventListener("keydown", onKey);
    box.querySelector(".lightbox__close").focus();
  }
  function closeBox() {
    box.classList.remove("is-open");
    document.documentElement.style.overflow = "";
    document.removeEventListener("keydown", onKey);
    if (lastFocus && lastFocus.focus) lastFocus.focus();
  }

  function init() {
    Array.prototype.forEach.call(document.querySelectorAll("[data-carousel]"), setup);
    /* Les galeries en mosaïque (.gallery) s'agrandissent aussi au clic. */
    Array.prototype.forEach.call(document.querySelectorAll(".gallery"), function (g) {
      var imgs = Array.prototype.slice.call(g.querySelectorAll("img"));
      imgs.forEach(function (img, i) { img.addEventListener("click", function () { openLightbox(imgs, i); }); });
    });
  }
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", init); else init();
})();
