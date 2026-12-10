import { backendReady, backendRequest } from "./backend.js";
import { chooseText, initializeLanguage } from "./language.js";
import { initializeVisitTools } from "./visit.js";

const menu = document.querySelector(".menu-button");
const nav = document.querySelector("#site-nav");
const header = document.querySelector(".site-header");
const motionPreference = matchMedia("(prefers-reduced-motion: reduce)");

function openEnclosingFold(target) {
  const fold = target?.closest("details");
  if (!fold || fold === target || fold.open) return false;
  fold.open = true;
  return true;
}

const wideLayout = matchMedia("(min-width: 961px) and (hover: hover)");
const desktopFolds = document.querySelectorAll("[data-desktop-open]");
function setFoldDefaults() {
  for (const fold of desktopFolds) {
    if (wideLayout.matches || !fold.contains(document.activeElement)) fold.open = wideLayout.matches;
  }
}

setFoldDefaults();
wideLayout.addEventListener("change", setFoldDefaults);
function revealHashTarget() {
  const target = document.getElementById(location.hash.slice(1));
  if (openEnclosingFold(target)) requestAnimationFrame(() => target.scrollIntoView());
}
window.addEventListener("hashchange", revealHashTarget);
revealHashTarget();

function setMenu(open) {
  menu.setAttribute("aria-expanded", String(open));
  nav.toggleAttribute("data-open", open);
}

menu.addEventListener("click", () => setMenu(!nav.hasAttribute("data-open")));
nav.addEventListener("click", (event) => {
  if (!event.target.closest("a")) return;
  const wasOpen = nav.hasAttribute("data-open");
  setMenu(false);
  if (wasOpen) {
    const target = document.getElementById(event.target.closest("a").hash.slice(1));
    if (target) {
      if (!target.hasAttribute("tabindex")) target.setAttribute("tabindex", "-1");
      target.focus({ preventScroll: true });
    }
  }
});
document.addEventListener("keydown", (event) => {
  if (event.key === "Escape" && nav.hasAttribute("data-open")) {
    setMenu(false);
    menu.focus();
  }
});
document.addEventListener("click", (event) => {
  if (!header.contains(event.target)) setMenu(false);
  const link = event.target.closest('a[href^="#"]');
  if (link) openEnclosingFold(document.getElementById(link.hash.slice(1)));
});
matchMedia("(max-width: 850px)").addEventListener("change", () => setMenu(false));

const revealItems = document.querySelectorAll(".reveal");
if (typeof IntersectionObserver !== "undefined" && !motionPreference.matches) {
  const observer = new IntersectionObserver((entries) => {
    for (const entry of entries) {
      if (!entry.isIntersecting) continue;
      entry.target.classList.remove("pending");
      observer.unobserve(entry.target);
    }
  }, { threshold: 0.075 });
  for (const item of revealItems) {
    if (!item.closest("details:not([open]) > .fold-panel") && item.getBoundingClientRect().top <= innerHeight) continue;
    item.classList.add("pending");
    observer.observe(item);
  }
}

const hero = document.querySelector(".hero");
const parallaxLayers = [
  [hero.querySelector(".hero-picture"), 72],
  [hero.querySelector(".hero-sky"), 40],
  [hero.querySelector(".hero-content"), 14],
];
let heroHeight = hero.offsetHeight;
let parallaxFrame = 0;

function queueParallax() {
  if (motionPreference.matches || parallaxFrame || scrollY > heroHeight + header.offsetHeight) return;
  parallaxFrame = requestAnimationFrame(() => {
    parallaxFrame = 0;
    if (motionPreference.matches) return;
    const progress = Math.min(1, Math.max(0, scrollY / heroHeight));
    for (const [layer, distance] of parallaxLayers) {
      layer.style.setProperty("--parallax-y", `${progress * distance}px`);
    }
  });
}

function measureHero() {
  heroHeight = hero.offsetHeight;
  queueParallax();
}

window.addEventListener("scroll", queueParallax, { passive: true });
window.addEventListener("resize", measureHero);
motionPreference.addEventListener("change", queueParallax);
if (typeof ResizeObserver !== "undefined") new ResizeObserver(measureHero).observe(hero);
queueParallax();

const form = document.querySelector("#message-form");
const submit = form.querySelector('button[type="submit"]');
const senderName = form.elements.senderName;
const anonymous = form.elements.anonymous;
const body = form.elements.body;
const messageLabel = document.querySelector("#message-label");
const status = document.querySelector("#form-status");
const feedback = {
  unavailable: ["The form will open when the private inbox is connected.", "비공개 받은 편지함 연결이 완료되면 보내실 수 있습니다."],
  sending: ["Sending…", "보내는 중…"],
  success: ["Your message was received. Thank you for sharing with us.", "보내주신 내용을 잘 받았습니다. 함께 나눠 주셔서 감사합니다."],
  error: ["We couldn’t confirm receipt. Your message is still here. Please try again.", "전송을 확인하지 못했습니다. 작성하신 내용은 그대로 있으니 다시 시도해 주세요."],
  empty: ["Please write a message before sending.", "보내실 내용을 적어 주세요."],
};
let feedbackKey = backendReady ? null : "unavailable";
let isSending = false;
let retry = null;

function updateForm() {
  const isPrayer = form.elements.kind.value === "prayer";
  messageLabel.textContent = isPrayer ? chooseText("Prayer request", "기도 제목") : chooseText("Message to CREW", "CREW에 보내는 메시지");
  senderName.disabled = anonymous.checked || isSending;
  submit.disabled = isSending || !backendReady;
  submit.textContent = isSending ? chooseText("Sending…", "보내는 중…") : chooseText("Send privately", "보내기");
  const note = feedbackKey ? chooseText(...feedback[feedbackKey]) : "";
  if (status.textContent !== note) status.textContent = note;
  status.dataset.state = feedbackKey === "empty" ? "error" : feedbackKey ?? "";
}

form.addEventListener("change", updateForm);
body.addEventListener("input", () => {
  body.setCustomValidity("");
  if (["empty", "success", "error"].includes(feedbackKey)) {
    feedbackKey = null;
    updateForm();
  }
});
body.addEventListener("invalid", () => {
  if (body.value.trim()) return;
  feedbackKey = "empty";
  body.setCustomValidity(chooseText(...feedback.empty));
  updateForm();
});
document.addEventListener("crewlanguagechange", () => {
  body.setCustomValidity(feedbackKey === "empty" ? chooseText(...feedback.empty) : "");
  updateForm();
});

form.addEventListener("submit", async (event) => {
  event.preventDefault();
  if (isSending || !backendReady) return;
  if (!body.value.trim()) {
    body.setCustomValidity(chooseText(...feedback.empty));
    body.reportValidity();
    return;
  }

  const submission = {
    category: form.elements.kind.value,
    name: anonymous.checked ? null : senderName.value.trim() || null,
    message: body.value.trim(),
  };
  const content = JSON.stringify(submission);
  const fields = form.querySelectorAll("fieldset, input, textarea");
  fields.forEach((field) => { field.disabled = true; });
  isSending = true;
  feedbackKey = "sending";
  updateForm();

  try {
    if (retry?.content !== content) retry = { content, id: crypto.randomUUID() };
    const result = await backendRequest("/rest/v1/rpc/crew_submit", {
      method: "POST",
      body: { submission: retry.id, ...submission },
    });
    if (!result.ok || await result.json() !== true) throw new Error("Storage did not confirm the submission.");
    retry = null;
    form.reset();
    feedbackKey = "success";
  } catch {
    feedbackKey = "error";
  } finally {
    isSending = false;
    fields.forEach((field) => { field.disabled = false; });
    updateForm();
  }
});

document.documentElement.classList.add("interactive");
initializeVisitTools();
initializeLanguage();
