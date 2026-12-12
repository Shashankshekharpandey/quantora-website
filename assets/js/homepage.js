
function createCarousel(carousel) {
  const track = carousel.querySelector(".qh-track");
  const cards = Array.from(track.children);
  const controls = carousel.querySelector("[data-controls]");
  const dots = Array.from(controls.querySelectorAll("[data-go]"));
  const arrows = Array.from(controls.querySelectorAll("[data-step]"));
  const status = controls.querySelector("[data-position]");
  const reduceMotion = matchMedia("(prefers-reduced-motion: reduce)");
  let positions = [];
  let active = -1;
  let requested = null;
  let frame = 0;

  function synchronize() {
    const max = Math.max(0, track.scrollWidth - track.clientWidth);
    positions = [];
    for (const card of cards) {
      const offset = Math.max(0, card.offsetLeft - cards[0].offsetLeft);
      const position = Math.min(offset, max);
      if (!positions.length || position - positions[positions.length - 1] > 2) positions.push(position);
    }
    dots.forEach((dot, index) => { dot.hidden = index >= positions.length; });
    controls.hidden = positions.length < 2;
    requested = null;
    update();
  }

  function update() {
    if (!positions.length) return;
    const index = positions.reduce((closest, position, i) =>
      Math.abs(track.scrollLeft - position) < Math.abs(track.scrollLeft - positions[closest]) ? i : closest, 0);
    if (requested !== null && Math.abs(track.scrollLeft - positions[requested]) < 3) requested = null;
    const position = String(index + 1).padStart(2, "0") + " / " + String(positions.length).padStart(2, "0");
    if (active !== index || status.textContent !== position) {
      active = index;
      status.textContent = position;
      dots.forEach((dot, i) => {
        if (i === active) dot.setAttribute("aria-current", "true");
        else dot.removeAttribute("aria-current");
      });
    }
    arrows[0].disabled = index === 0;
    arrows[1].disabled = index === positions.length - 1;
  }

  function goTo(index) {
    if (!positions.length) return;
    const target = Math.max(0, Math.min(index, positions.length - 1));
    requested = target;
    track.scrollTo({ left: positions[target], behavior: reduceMotion.matches ? "instant" : "smooth" });
  }

  controls.addEventListener("click", event => {
    const button = event.target.closest("button");
    if (!button) return;
    if (button.hasAttribute("data-go")) goTo(Number(button.dataset.go));
    else if (button.hasAttribute("data-step")) goTo((requested ?? active) + Number(button.dataset.step));
  });
  track.addEventListener("keydown", event => {
    if (event.target !== track || event.altKey || event.ctrlKey || event.metaKey) return;
    const keys = { ArrowLeft: (requested ?? active) - 1, ArrowRight: (requested ?? active) + 1, Home: 0, End: positions.length - 1 };
    if (!Object.hasOwn(keys, event.key)) return;
    event.preventDefault();
    goTo(keys[event.key]);
  });
  track.addEventListener("scroll", () => {
    if (frame) return;
    frame = requestAnimationFrame(() => { frame = 0; update(); });
  }, { passive: true });
  for (const event of ["pointerdown", "wheel"]) track.addEventListener(event, () => { requested = null; }, { passive: true });

  synchronize();
  if ("ResizeObserver" in window) new ResizeObserver(synchronize).observe(track);
  else window.addEventListener("resize", synchronize, { passive: true });
}

document.addEventListener("DOMContentLoaded", () => {
  document.querySelectorAll("[data-carousel]").forEach(createCarousel);
});
