// Quantora motion layer. Progressive enhancement: content is visible without it.
// Uses CSS scroll-driven animations where supported and IntersectionObserver otherwise.
(() => {
  const root = document.documentElement;
  const reduce = matchMedia("(prefers-reduced-motion: reduce)");
  const hasIO = "IntersectionObserver" in window;

  function revealAll() {
    document.querySelectorAll("[data-reveal], [data-reveal-lines], [data-observe]").forEach(el => el.classList.add("is-in"));
  }

  function setupReveals() {
    const targets = document.querySelectorAll("[data-reveal], [data-reveal-lines], [data-observe]");
    if (!hasIO || reduce.matches) return revealAll();
    // A target fully hidden by its own clip-path never reports as intersecting,
    // so clip/wipe reveals are observed through a proxy (their parent element).
    const proxies = new Map();
    const own = new Set();
    const observer = new IntersectionObserver(entries => {
      entries.forEach(entry => {
        if (!entry.isIntersecting) return;
        if (own.has(entry.target)) entry.target.classList.add("is-in");
        (proxies.get(entry.target) || []).forEach(el => {
          // Lazy images never start loading while fully clipped; release them now.
          el.querySelectorAll("img[loading='lazy']").forEach(img => { img.loading = "eager"; });
          el.classList.add("is-in");
        });
        observer.unobserve(entry.target);
      });
    }, { rootMargin: "0px 0px -12% 0px", threshold: 0 });
    targets.forEach(el => {
      const clipped = /^(clip|wipe)$/.test(el.dataset.reveal || "");
      const watch = clipped ? el.parentElement : el;
      if (clipped) proxies.set(watch, [...(proxies.get(watch) || []), el]);
      else own.add(el);
      observer.observe(watch);
    });
  }

  // Scroll progress fallback for browsers without scroll timelines.
  function setupProgress() {
    const bar = document.querySelector(".qx-progress");
    if (!bar || (window.CSS && CSS.supports("animation-timeline: scroll()"))) return;
    let frame = 0;
    const update = () => {
      frame = 0;
      const max = document.documentElement.scrollHeight - innerHeight;
      bar.style.setProperty("--qx-progress", max > 0 ? String(scrollY / max) : "0");
    };
    addEventListener("scroll", () => { if (!frame) frame = requestAnimationFrame(update); }, { passive: true });
    update();
  }

  // Sticky storytelling: topics on the right drive the scene on the left.
  function setupStory(story) {
    const topics = [...story.querySelectorAll("[data-topic]")];
    const scenes = [...story.querySelectorAll(".qx-stage-visual [data-scene]")];
    const count = story.querySelector("[data-stage-count]");
    const flow = story.querySelector("[data-stage-flow]");
    const bar = story.querySelector(".qx-stage-bar");
    let current = -1;
    function activate(index) {
      if (index === current || !topics[index]) return;
      current = index;
      topics.forEach((t, i) => t.classList.toggle("is-active", i === index));
      scenes.forEach((s, i) => s.classList.toggle("is-active", i === index));
      if (count) count.textContent = String(index + 1).padStart(2, "0");
      if (flow) {
        flow.replaceChildren(...topics[index].dataset.flow.split("→").map(step => {
          const span = document.createElement("span");
          span.textContent = step.trim();
          return span;
        }));
      }
      if (bar) bar.style.setProperty("--p", String((index + 1) / topics.length));
    }
    activate(0);
    if (!hasIO) return;
    const observer = new IntersectionObserver(entries => {
      const visible = entries.filter(e => e.isIntersecting);
      if (!visible.length) return;
      visible.sort((a, b) => b.intersectionRatio - a.intersectionRatio);
      activate(topics.indexOf(visible[0].target));
    }, { rootMargin: "-40% 0px -40% 0px", threshold: [0, 0.25, 0.5] });
    topics.forEach((t, i) => {
      observer.observe(t);
      t.addEventListener("focusin", () => activate(i));
    });
  }

  // Sliding pill behind the active syllabus tab.
  function setupTabs() {
    const tabs = document.querySelector(".qx .qa-tabs");
    if (!tabs) return;
    const pill = document.createElement("span");
    pill.className = "qx-tab-pill";
    pill.setAttribute("aria-hidden", "true");
    tabs.prepend(pill);
    const place = () => {
      const active = tabs.querySelector("[aria-current]") || tabs.querySelector("a");
      if (!active) return;
      pill.style.width = active.offsetWidth + "px";
      pill.style.transform = "translateX(" + active.offsetLeft + "px)";
    };
    new MutationObserver(place).observe(tabs, { attributes: true, subtree: true, attributeFilter: ["aria-current"] });
    addEventListener("resize", place, { passive: true });
    if (document.fonts) document.fonts.ready.then(place);
    place();
  }

  // Perspective tilt and moving highlight on the certificate.
  function setupTilt() {
    document.querySelectorAll("[data-tilt]").forEach(card => {
      if (reduce.matches || matchMedia("(hover: none)").matches) return;
      const area = card.closest(".qx-cert-wrap") || card;
      area.addEventListener("pointermove", event => {
        const box = card.getBoundingClientRect();
        const x = (event.clientX - box.left) / box.width;
        const y = (event.clientY - box.top) / box.height;
        card.style.setProperty("--ry", ((x - .5) * 14).toFixed(2) + "deg");
        card.style.setProperty("--rx", ((.5 - y) * 10).toFixed(2) + "deg");
        card.style.setProperty("--mx", (x * 100).toFixed(1) + "%");
        card.style.setProperty("--my", (y * 100).toFixed(1) + "%");
      });
      area.addEventListener("pointerleave", () => {
        ["--rx", "--ry"].forEach(p => card.style.setProperty(p, "0deg"));
        card.style.setProperty("--mx", "50%");
        card.style.setProperty("--my", "50%");
      });
    });
  }

  // Program panels: keyboard/touch toggle for the expanding layout.
  function setupPrograms() {
    const panels = [...document.querySelectorAll(".qx-program")];
    panels.forEach(panel => panel.addEventListener("click", event => {
      if (event.target.closest("a")) return;
      panels.forEach(p => p.classList.toggle("is-open", p === panel));
    }));
  }

  // Founder sub-navigation: mark the section in view.
  function setupSubnav() {
    const nav = document.querySelector(".qx-subnav");
    if (!nav || !hasIO) return;
    const links = [...nav.querySelectorAll("a[href^='#']")];
    const sections = links.map(l => document.querySelector(l.hash)).filter(Boolean);
    const observer = new IntersectionObserver(entries => {
      entries.filter(e => e.isIntersecting).forEach(entry => {
        links.forEach(l => l.toggleAttribute("aria-current", l.hash === "#" + entry.target.id));
      });
    }, { rootMargin: "-45% 0px -50% 0px" });
    sections.forEach(s => observer.observe(s));
  }

  // Pages that keep their original markup: stagger their blocks in as they enter.
  // Only blocks below the first screen are hidden, so nothing visible ever flashes.
  function setupLegacy() {
    if (!document.body.classList.contains("qx-legacy") || !hasIO || reduce.matches) return;
    const sel = ":is(.section, .q-section, .qa-section) :is(.section-header, .card, .tech-category, .faq-item, .qa-module, .cta-inner, .q-reading, .legal-content, h2, .q-lede, .q-editorial-image)";
    const fold = innerHeight * 0.92;
    const all = new Set(document.querySelectorAll("main " + sel));
    const nested = el => { for (let p = el.parentElement; p; p = p.parentElement) if (all.has(p)) return true; return false; };
    const items = [...all].filter(el => !nested(el) && el.getBoundingClientRect().top > fold);
    const observer = new IntersectionObserver(entries => {
      entries.filter(e => e.isIntersecting).forEach((entry, i) => {
        entry.target.style.transitionDelay = (i * 80) + "ms";
        entry.target.classList.remove("qx-pending");
        observer.unobserve(entry.target);
        setTimeout(() => { entry.target.style.transitionDelay = ""; }, 1400 + i * 80);
      });
    }, { rootMargin: "0px 0px -8% 0px" });
    items.forEach(el => { el.classList.add("qx-pending"); observer.observe(el); });
    reduce.addEventListener?.("change", () => items.forEach(el => el.classList.remove("qx-pending")));
  }

  document.addEventListener("DOMContentLoaded", () => {
    setupReveals();
    setupLegacy();
    setupProgress();
    document.querySelectorAll("[data-story]").forEach(setupStory);
    setupTabs();
    setupTilt();
    setupPrograms();
    setupSubnav();
  });
  reduce.addEventListener?.("change", () => { if (reduce.matches) revealAll(); });
  root.classList.add("qx-js");
  window.qxMotion = true;
})();
