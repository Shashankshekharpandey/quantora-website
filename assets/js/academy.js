
const academyPath = "/internship/";
const programFiles = {
  "3month": "syllabus-3month.html",
  "6month": "syllabus-6month.html",
  "1year": "syllabus-1year.html"
};
const programNames = { "3month": "3-month", "6month": "6-month", "1year": "12-month" };
const emitted = new Set();

// The queue is local. A consent-managed publisher can consume it after configuration.
function trackAcademy(name, fields = {}) {
  window.dataLayer = window.dataLayer || [];
  window.dataLayer.push({ event: name, ...fields });
}
function trackOnce(name, fields) {
  if (emitted.has(name)) return;
  emitted.add(name);
  trackAcademy(name, fields);
}
function referrerSource() {
  try {
    const host = new URL(document.referrer).hostname.toLowerCase();
    if (/(^|\.)google\.[a-z.]+$/.test(host)) return "google";
    if (/(^|\.)linkedin\.com$/.test(host)) return "linkedin";
    if (/(^|\.)instagram\.com$/.test(host)) return "instagram";
    if (host === location.hostname) return "internal";
    return "referral";
  } catch {
    return "direct";
  }
}
function rememberAttribution(form) {
  const params = new URLSearchParams(location.search);
  const fields = {};
  for (const key of ["utm_source", "utm_medium", "utm_campaign"]) {
    const value = params.get(key);
    if (value && /^[a-z0-9_.-]{1,64}$/i.test(value)) fields[key] = value;
  }
  fields.attribution = fields.utm_source || referrerSource();
  try {
    if (params.has("utm_source") || !sessionStorage.getItem("quantora.academy-source")) {
      sessionStorage.setItem("quantora.academy-source", JSON.stringify(fields));
    }
    Object.assign(fields, JSON.parse(sessionStorage.getItem("quantora.academy-source") || "{}"));
  } catch {
    // The inquiry still works when storage is disabled.
  }
  if (form) for (const [key, value] of Object.entries(fields)) {
    const field = form.elements.namedItem(key);
    if (field) field.value = value;
  }
}

function setupExplorer() {
  const explorer = document.querySelector("[data-explorer]");
  if (!explorer) return;
  const controls = [...explorer.querySelectorAll("[data-plan]")];
  const panels = [...explorer.querySelectorAll("[data-panel]")];
  function select(program) {
    panels.forEach(panel => { panel.hidden = panel.dataset.panel !== program; });
    controls.forEach(control => {
      if (control.dataset.plan === program) control.setAttribute("aria-current", "true");
      else control.removeAttribute("aria-current");
    });
  }
  const requested = new URLSearchParams(location.search).get("program");
  const anchor = location.hash.replace("#plan-", "");
  select(Object.hasOwn(programFiles, anchor) ? anchor : Object.hasOwn(programFiles, requested) ? requested : "3month");
  controls.forEach(control => control.addEventListener("click", event => {
    event.preventDefault();
    select(control.dataset.plan);
    trackAcademy("program_selected", { program: control.dataset.plan, location: "explorer" });
  }));
}

function setupInquiry(form) {
  const number = form.elements.namedItem("phone");
  const selection = form.elements.namedItem("program");
  const whatsapp = document.querySelector("[data-academy-whatsapp]");
  const confirmation = document.getElementById("application-confirmation");
  function validatePhone() {
    const digits = number.value.replace(/\D/g, "");
    const accepted = !number.value || (/^\+?[0-9 ()-]+$/.test(number.value) && digits.length >= 7 && digits.length <= 15);
    number.setCustomValidity(accepted ? "" : "Enter a mobile number with 7 to 15 digits.");
  }
  function updateWhatsApp() {
    if (!whatsapp) return;
    const duration = programNames[selection.value];
    const message = "Hello Quantora Analytics, I am interested in " +
      (duration ? "the " + duration + " AI internship program." : "your AI internship programs.") +
      " Please share the enrollment details.";
    const url = new URL(whatsapp.href);
    url.searchParams.set("text", message);
    whatsapp.href = url.href;
  }
  number.addEventListener("input", validatePhone);
  number.addEventListener("blur", validatePhone);
  selection.addEventListener("change", () => {
    updateWhatsApp();
    if (Object.hasOwn(programFiles, selection.value)) trackAcademy("program_selected", { program: selection.value, location: "form" });
  });
  form.addEventListener("focusin", event => {
    if (event.target.matches("input,select,textarea")) trackOnce("application_started");
  });
  document.querySelectorAll("[data-program]").forEach(link => link.addEventListener("click", () => {
    updateWhatsApp();
    trackAcademy("program_selected", { program: link.dataset.program, location: "apply_cta" });
  }));
  whatsapp?.addEventListener("click", () => trackAcademy("whatsapp_inquiry_clicked"));
  form.addEventListener("quantora:submitted", event => {
    const program = event.detail.program;
    if (!Object.hasOwn(programFiles, program)) return;
    trackAcademy("application_submitted", { program });
    confirmation.querySelector("[data-confirmation-syllabus]").href = academyPath + programFiles[program];
    confirmation.hidden = false;
    confirmation.focus();
    rememberAttribution(form);
    updateWhatsApp();
  });
  rememberAttribution(form);
  updateWhatsApp();
}

function setupSamples() {
  const search = document.querySelector("[data-lesson-search]");
  const lessons = Array.from(document.querySelectorAll("[data-lesson]"));
  search?.addEventListener("input", () => {
    const term = search.value.trim().toLowerCase();
    let visible = 0;
    lessons.forEach(lesson => {
      lesson.hidden = !lesson.textContent.toLowerCase().includes(term);
      if (!lesson.hidden) visible++;
    });
    document.querySelector("[data-lesson-count]").textContent = visible + (visible === 1 ? " sample" : " samples");
  });
  document.querySelectorAll("[data-copy]").forEach(button => {
    button.hidden = !navigator.clipboard;
    button.addEventListener("click", async () => {
      const label = button.nextElementSibling;
      try {
        await navigator.clipboard.writeText(button.parentElement.querySelector("code").textContent);
        label.textContent = "Copied.";
      } catch {
        label.textContent = "Copy unavailable. Select the code to copy it.";
      }
    });
  });
}

document.addEventListener("DOMContentLoaded", () => {
  const form = document.querySelector("[data-academy-form]");
  if (form) trackOnce("internship_page_view");
  else rememberAttribution();
  if (document.querySelector("[data-full-syllabus]")) trackOnce("syllabus_viewed");
  if (document.querySelector("[data-lesson]")) trackOnce("study_material_previewed");
  document.querySelector(".qa-cert-details")?.addEventListener("toggle", event => {
    if (event.currentTarget.open) trackOnce("certificate_previewed");
  });
  document.querySelectorAll('[data-track="academy-apply"]').forEach(link => link.addEventListener("click", () => trackAcademy("internship_cta_clicked")));
  document.querySelectorAll("[data-syllabus-download]").forEach(link => link.addEventListener("click", () => trackAcademy("syllabus_downloaded")));
  if (form) {
    setupInquiry(form);
    if ("IntersectionObserver" in window) {
      const bar = document.querySelector(".qa-mobile-apply");
      new IntersectionObserver(([entry]) => bar?.toggleAttribute("data-near-form", entry.isIntersecting)).observe(document.getElementById("apply"));
    }
  }
  setupExplorer();
  setupSamples();

});
