import i18next from "i18next";
import de from "./de.json";
import en from "./en.json";
import $ from "jquery"

export async function initI18n(): Promise<typeof i18next> {
  const savedLang = localStorage.getItem("language") || "en";

  await i18next.init({
    lng: savedLang,
    fallbackLng: "en",
    resources: {
      en: { translation: en },
      de: { translation: de },
    },
  });

  updatePageTranslations();

  return i18next;
}

export function changeLanguage(lang: string): void {
  i18next.changeLanguage(lang);
  localStorage.setItem("language", lang);
  updatePageTranslations();
}

export function t(key: string): string {
  return i18next.t(key);
}

export function updatePageTranslations(): void {
  $<HTMLInputElement>("[data-i18n]").each((_,el) => {
    const key = $(el).attr("data-i18n");
    if (key) {
      const translated = t(key);
      if (el.tagName === "INPUT" || el.tagName === "TEXTAREA") {
        el.placeholder = translated;
      } else {
        el.textContent = translated;
      }
    }
  })

  $<HTMLInputElement>("[data-i18n-placeholder]").each((_, el) => {
    const key = $(el).attr("data-i18n-placeholder")
    if (key) {
      el.placeholder = t(key)
    }
  })
}

export { i18next };
