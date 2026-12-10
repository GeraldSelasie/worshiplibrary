const switchButtons = document.querySelectorAll("[data-lang-choice]");
const translations = [];
const languageKey = "crew-christmas-language";
const englishTitle = document.title;

for (const [suffix, attr] of [["", null], ["-label", "aria-label"], ["-alt", "alt"], ["-lang", "lang"], ["-href", "href"]]) {
  for (const element of document.querySelectorAll(`[data-ko${suffix}]`)) {
    translations.push({
      element,
      attr,
      en: attr ? element.getAttribute(attr) : element.textContent,
      ko: element.getAttribute(`data-ko${suffix}`),
    });
  }
}

export function currentLanguage() {
  return document.documentElement.lang === "ko" ? "ko" : "en";
}

export function chooseText(en, ko) {
  return currentLanguage() === "ko" ? ko : en;
}

function setLanguage(language) {
  document.documentElement.lang = language;
  document.title = chooseText(englishTitle, document.body.dataset.koTitle || "2026 크리스마스 · CREW Club DGIST");
  for (const { element, attr, en, ko } of translations) {
    const text = chooseText(en, ko);
    if (attr) element.setAttribute(attr, text);
    else element.textContent = text;
  }
  for (const button of switchButtons) {
    button.setAttribute("aria-pressed", String(button.dataset.langChoice === language));
  }
  document.dispatchEvent(new Event("crewlanguagechange"));
}

export function initializeLanguage() {
  let language = "en";
  try {
    if (localStorage.getItem(languageKey) === "ko") language = "ko";
  } catch {
    // The switch still applies when browser storage is unavailable.
  }
  for (const button of switchButtons) {
    button.addEventListener("click", () => {
      const selection = button.dataset.langChoice;
      setLanguage(selection);
      try {
        localStorage.setItem(languageKey, selection);
      } catch {
        // This selection applies to the current page.
      }
    });
  }
  setLanguage(language);
}
