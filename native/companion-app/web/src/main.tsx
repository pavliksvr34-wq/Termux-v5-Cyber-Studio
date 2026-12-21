import React from "react";
import { createRoot } from "react-dom/client";
import App from "./App";
import { getTranslations, resolveAppLanguage } from "./i18n";
import "./styles.css";

const language = resolveAppLanguage();
const translations = getTranslations(language);
document.documentElement.lang = language;
document.title = translations.documentTitle;

const rootElement = document.getElementById("root");

if (!rootElement) {
  throw new Error(translations.rootElementMissing);
}

createRoot(rootElement).render(
  <React.StrictMode>
    <App language={language} />
  </React.StrictMode>,
);
