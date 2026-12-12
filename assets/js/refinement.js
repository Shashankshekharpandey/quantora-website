
function setupLearningJourney(story) {
  const stages = Array.from(story.querySelectorAll("[data-vr-stage]"));
  const nodes = Array.from(story.querySelectorAll("[data-vr-node]"));
  const position = story.querySelector("[data-vr-position]");
  const title = story.querySelector("[data-vr-title]");
  const flow = story.querySelector("[data-vr-flow]");
  let current = -1;

  function activate(index) {
    if (current === index || !stages[index]) return;
    current = index;
    stages.forEach((stage, i) => stage.toggleAttribute("data-active", i === index));
    nodes.forEach((node, i) => node.toggleAttribute("data-active", i <= index));
    position.textContent = String(index + 1).padStart(2, "0") + " / " + String(stages.length).padStart(2, "0");
    title.textContent = stages[index].dataset.title;
    flow.textContent = stages[index].dataset.flow;
    story.style.setProperty("--vr-circuit-offset", String(100 - index * 100 / (stages.length - 1)));
  }

  activate(0);
  if ("IntersectionObserver" in window) {
    const observer = new IntersectionObserver(entries => {
      const visible = entries.filter(entry => entry.isIntersecting);
      if (visible.length) {
        visible.sort((a, b) => Math.abs(a.boundingClientRect.top - innerHeight * .35) -
          Math.abs(b.boundingClientRect.top - innerHeight * .35));
        activate(stages.indexOf(visible[0].target));
      }
    }, { rootMargin: "-25% 0px -48% 0px" });
    stages.forEach(stage => observer.observe(stage));
  }
  stages.forEach((stage, index) => stage.addEventListener("focusin", () => activate(index)));
}

function setupMonthNavigation() {
  const nav = document.querySelector(".vr-syllabus-nav");
  if (!nav) return;
  function openTarget(hash) {
    const match = /^#month-(\d+)$/.exec(hash);
    if (!match) return;
    const target = document.getElementById("month-" + match[1]);
    if (!target) return;
    target.open = true;
    nav.querySelectorAll("a").forEach(link => {
      if (link.hash === hash) link.setAttribute("aria-current", "location");
      else link.removeAttribute("aria-current");
    });
  }
  nav.addEventListener("click", event => {
    const link = event.target.closest("a");
    if (link) openTarget(link.hash);
  });
  window.addEventListener("hashchange", () => openTarget(window.location.hash));
  openTarget(window.location.hash);
}

function setupArchitectureMotion() {
  if (!("IntersectionObserver" in window) || matchMedia("(prefers-reduced-motion: reduce)").matches) return;
  const observer = new IntersectionObserver(entries => {
    entries.filter(entry => entry.isIntersecting).forEach(({ target }) => {
      target.setAttribute("data-flow-active", "");
      observer.unobserve(target);
    });
  }, { threshold: 0.4 });
  document.querySelectorAll(".q-diagram").forEach(diagram => observer.observe(diagram));
}

document.addEventListener("DOMContentLoaded", () => {
  setupArchitectureMotion();
  document.querySelectorAll("[data-vr-story]").forEach(setupLearningJourney);
  setupMonthNavigation();
});
