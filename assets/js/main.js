
function setStatus(status, message, state) {
  status.textContent = message;
  status.dataset.state = state;
}

async function submitForm(event) {
  event.preventDefault();
  const form = event.currentTarget;
  if (!form.reportValidity() || form.getAttribute("aria-busy") === "true") return;
  const button = form.querySelector('button[type="submit"], button:not([type])');
  const status = form.querySelector(".form-status");
  const label = button.textContent;
  const data = new FormData(form);
  form.setAttribute("aria-busy", "true");
  button.disabled = true;
  button.textContent = "Sending…";
  setStatus(status, "Sending…", "pending");
  try {
    const response = await fetch(form.action, {
      method: form.method,
      headers: { Accept: "application/json" },
      body: data,
      signal: typeof globalThis.AbortSignal?.timeout === "function" ? AbortSignal.timeout(20000) : undefined
    });
    if (!response.ok) throw new Error("Submission rejected");
    const program = data.get?.("program");
    form.reset();
    if (form.matches?.("[data-academy-form]")) {
      form.dispatchEvent(new CustomEvent("quantora:submitted", { detail: { program } }));
    }
    setStatus(status, "Received. Thank you for getting in touch.", "success");
  } catch {
    setStatus(status, "Could not confirm receipt. Please try again or email Quantora.", "error");
  } finally {
    form.removeAttribute("aria-busy");
    button.disabled = false;
    button.textContent = label;
  }
}

function initializeNavigation() {
  const nav = document.querySelector(".q-nav");
  const toggle = document.querySelector(".q-menu");
  if (!nav || !toggle) return;
  const narrow = window.matchMedia("(max-width: 69rem)");
  const dropdown = nav.querySelector("details");
  function closeMenu() {
    nav.hidden = narrow.matches;
    toggle.hidden = !narrow.matches;
    toggle.setAttribute("aria-expanded", "false");
    if (dropdown) dropdown.open = false;
  }
  closeMenu();
  narrow.addEventListener("change", closeMenu);
  toggle.addEventListener("click", () => {
    nav.hidden = !nav.hidden;
    toggle.setAttribute("aria-expanded", String(!nav.hidden));
  });
  document.addEventListener("keydown", event => {
    if (event.key !== "Escape") return;
    if (dropdown?.open) {
      dropdown.open = false;
      dropdown.querySelector("summary").focus();
    } else if (!nav.hidden && narrow.matches) {
      closeMenu();
      toggle.focus();
    }
  });
}

function initializeAcademy() {
  const program = document.getElementById("program");
  if (!program) return;
  const selectProgram = value => {
    if (Array.from(program.options).some(option => option.value === value)) {
      program.value = value;
    }
  };
  document.querySelectorAll("[data-program]").forEach(link => {
    link.addEventListener("click", () => selectProgram(link.dataset.program));
  });
  const value = new URLSearchParams(location.search).get("program");
  if (value) selectProgram(value);
}

function initializeFAQs() {
  document.querySelectorAll(".faq-question[aria-controls]").forEach(button => {
    button.addEventListener("click", () => {
      const answer = document.getElementById(button.getAttribute("aria-controls"));
      if (!answer) return;
      const expanded = button.getAttribute("aria-expanded") !== "true";
      button.setAttribute("aria-expanded", String(expanded));
      answer.hidden = !expanded;
      const icon = button.querySelector(".faq-icon");
      if (icon) icon.textContent = expanded ? "−" : "+";
    });
  });
}

function initializeLabs() {
  const policies = [
    ["Refund policy", "Refund requests within 30 days go to support. Customized items require review."],
    ["Escalation policy", "Unclear requests and payment disputes require a human support lead."],
    ["Data retention policy", "Synthetic trial transcripts are deleted after the evaluation period."]
  ];
  const search = document.querySelector('[data-lab="search"]');
  search?.addEventListener("submit", event => {
    event.preventDefault();
    const terms = new FormData(search).get("query").toLowerCase().match(/[a-z0-9]+/g) || [];
    const matches = policies.filter(policy => terms.some(term => policy.join(" ").toLowerCase().includes(term)));
    search.querySelector("output").textContent = matches.length
      ? matches.map(([title, excerpt]) => title + " — " + excerpt).join(" ")
      : "No matching evidence in the sample policies.";
  });
  const costModel = document.querySelector('[data-lab="roi"]');
  costModel?.addEventListener("submit", event => {
    event.preventDefault();
    if (!costModel.reportValidity()) return;
    const input = new FormData(costModel);
    const hours = Number(input.get("calls")) * Number(input.get("minutes")) / 60;
    const net = hours * Number(input.get("rate")) - Number(input.get("cost"));
    const format = new Intl.NumberFormat(undefined, { maximumFractionDigits: 2 });
    costModel.querySelector("output").textContent = format.format(hours) +
      " reviewer hours/month released. Estimated net monthly value: " +
      format.format(net) + " in the entered currency.";
  });
  function showScenario(selector, result, scenarios) {
    const field = document.querySelector(selector);
    field?.addEventListener("change", () => {
      document.querySelector(result).textContent = scenarios[field.value] || "";
    });
  }
  showScenario("[data-call]", "[data-call-result]", {
    review: "Caller: I need a refund for a customized order. Agent: I’ll route this to our review team. Rubric: reason captured; human review requested.",
    resolve: "Caller: Where is my order? Agent: It is scheduled for tomorrow. Rubric: status provided; identity check not evidenced in this excerpt."
  });
  showScenario("[data-voice]", "[data-voice-result]", {
    refund: "Collect the order reference and transfer to the refund review queue.",
    status: "Verify the caller before reading approved shipment details.",
    unclear: "Ask one clarifying question, then offer a human handoff."
  });
}

document.addEventListener("DOMContentLoaded", () => {
  initializeNavigation();
  initializeAcademy();
  const focus = document.querySelector?.('#contact-form select[name="focus"]');
  const requestFocus = focus && new URLSearchParams(location.search).get("focus");
  if (requestFocus && Array.from(focus.options).some(option => option.value === requestFocus)) {
    focus.value = requestFocus;
  }
  initializeFAQs();
  initializeLabs();
  document.querySelectorAll("[data-ajax-form]").forEach(form => form.addEventListener("submit", submitForm));
  document.querySelectorAll("#footer-year").forEach(element => {
    element.textContent = String(new Date().getFullYear());
  });
});
