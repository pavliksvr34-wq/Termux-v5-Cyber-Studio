export type AppLanguage = "ru" | "en";

export interface CompanionHostBridge {
  getPreferredLanguage?: () => string;
  getDashboardState: () => string;
  requestRunCommandPermission: () => void;
  getConnectionCheckPlaceholderResult: () => string;
}

declare global {
  interface Window {
    CyberStudioHost?: CompanionHostBridge;
  }
}

const english = {
  documentTitle: "Cyber Studio Companion",
  rootElementMissing: "Cyber Studio root element is missing.",
  brandSubtitle: "COMPANION HOST",
  stageLabel: "STAGE 06 · LOCAL DASHBOARD",
  heroEyebrow: "INDEPENDENT ANDROID COMPANION",
  heroTitleFirst: "Your workspace.",
  heroTitleSecond: "One clear status.",
  heroDescription: "Cyber Studio opens on its own. This first-stage dashboard checks whether Termux is present and shows the permission state—without starting a terminal or running commands.",
  refreshStatus: "Refresh status",
  offlineBadge: "Bundled UI · no network access",
  orbitCaptionTop: "LOCAL",
  orbitCaptionBottom: "HOST",
  browserPreviewTitle: "Browser preview",
  browserPreviewDescription: "Native Android status is available only inside the Companion app.",
  connectionOverviewAria: "Connection overview",
  termuxCardLabel: "TERMUX APP",
  permissionCardLabel: "RUN_COMMAND PERMISSION",
  preview: "Preview",
  detected: "Detected",
  notFound: "Not found",
  versionPrefix: "Version",
  packageVisibilityPrefix: "Package visibility:",
  termuxPresent: "Present",
  termuxMissing: "Missing",
  noHost: "No host",
  permissionStateOnly: "Permission state only · no command execution",
  unknown: "Unknown",
  termuxRequired: "Termux required",
  notGranted: "Not granted",
  granted: "Granted",
  unavailable: "Unavailable",
  actionNeeded: "Action needed",
  startHere: "START HERE",
  setupChecklist: "Setup checklist",
  setupTag: "USER-LED",
  setupIntro: "The dashboard can open without Termux. These steps are prerequisites for a future, separately reviewed integration.",
  stepDetected: "Detected",
  stepNeeded: "Needed",
  stepManual: "Manual",
  stepUnknown: "Unknown",
  installTermuxTitle: "Install and open Termux",
  installTermuxDescription: "Install the official Termux app separately. Open it once and complete its first-run setup.",
  reviewPermissionTitle: "Review RUN_COMMAND permission",
  reviewPermissionDescription: "If Termux is detected, you may request its Android permission below. Granting it does not run anything in this stage.",
  enableExternalAppsTitle: "Enable external apps in Termux",
  externalAppsLead: "Manual step only: set ",
  externalAppsIn: " in ",
  externalAppsTail: ". Cyber Studio does not read or edit that file.",
  permissionFootnote: "Permission request is user initiated and cannot execute a command.",
  requestPermission: "Request permission",
  permissionPromptNotice: "Android was asked to show the RUN_COMMAND permission prompt. Refresh after responding.",
  nativeStatusReadError: "The native status response could not be read. Try refreshing.",
  connectionEyebrow: "SAFE PLACEHOLDER",
  connectionCheck: "Connection check",
  connectionDescription: "The real RUN_COMMAND flow is not part of this stage. This button returns a fixed placeholder result only.",
  resultLabel: "RESULT",
  statusNotImplemented: "NOT IMPLEMENTED",
  statusHostUnavailable: "HOST UNAVAILABLE",
  statusUnknown: "UNKNOWN STATUS",
  connectionNotRun: "Not run. This stage does not send an Intent or execute a command.",
  connectionNoHost: "No Android host is attached in this browser preview. No command was sent.",
  connectionPlaceholderResult: "Placeholder only. No Intent was sent and no command was executed.",
  connectionResponseError: "The placeholder response could not be read. No command was sent.",
  showPlaceholderResult: "Show placeholder result",
  intentNotSent: "No Intent sent",
  scopeTitle: "Stage 6 is host scaffolding only.",
  scopeDescription: "No embedded Termux runtime, bootstrap, PREFIX or APT; no terminal UI; no shell bridge; no command dispatch. The callback receiver and task interfaces are inert scaffolds.",
  scopeBadge: "LOCAL ONLY",
  footerBrandSubtitle: "COMPANION HOST",
  footerDescription: "Independent launcher · bundled React/Vite · reviewed local-only WebView",
  dashboardAria: "Cyber Studio dashboard",
} as const;

const russian: { [Key in keyof typeof english]: string } = {
  documentTitle: "Cyber Studio — приложение-компаньон",
  rootElementMissing: "Не удалось запустить Cyber Studio: не найден корневой элемент интерфейса.",
  brandSubtitle: "ПРИЛОЖЕНИЕ-КОМПАНЬОН",
  stageLabel: "ЭТАП 06 · ЛОКАЛЬНАЯ ПАНЕЛЬ",
  heroEyebrow: "НЕЗАВИСИМОЕ ПРИЛОЖЕНИЕ ДЛЯ ANDROID",
  heroTitleFirst: "Ваша среда.",
  heroTitleSecond: "Всё важное — на виду.",
  heroDescription: "Cyber Studio запускается самостоятельно. Панель показывает, установлен ли Termux и выдано ли разрешение — без открытия терминала и выполнения команд.",
  refreshStatus: "Обновить статус",
  offlineBadge: "Локальный интерфейс · без сети",
  orbitCaptionTop: "ЛОКАЛЬНЫЙ",
  orbitCaptionBottom: "ХОСТ",
  browserPreviewTitle: "Предпросмотр в браузере",
  browserPreviewDescription: "Статус Android доступен только в приложении-компаньоне.",
  connectionOverviewAria: "Обзор подключения",
  termuxCardLabel: "ПРИЛОЖЕНИЕ TERMUX",
  permissionCardLabel: "РАЗРЕШЕНИЕ RUN_COMMAND",
  preview: "Предпросмотр",
  detected: "Обнаружен",
  notFound: "Не найден",
  versionPrefix: "Версия",
  packageVisibilityPrefix: "Видимость пакета:",
  termuxPresent: "Установлен",
  termuxMissing: "Не найден",
  noHost: "Нет хоста",
  permissionStateOnly: "Только статус разрешения · команды не выполняются",
  unknown: "Неизвестно",
  termuxRequired: "Нужен Termux",
  notGranted: "Не выдано",
  granted: "Выдано",
  unavailable: "Недоступно",
  actionNeeded: "Требуется действие",
  startHere: "НАЧНИТЕ ЗДЕСЬ",
  setupChecklist: "Настройка",
  setupTag: "УПРАВЛЯЕТ ПОЛЬЗОВАТЕЛЬ",
  setupIntro: "Панель открывается и без Termux. Эти шаги нужны для будущей интеграции, которая будет проверена отдельно.",
  stepDetected: "Обнаружено",
  stepNeeded: "Нужно",
  stepManual: "Вручную",
  stepUnknown: "Неизвестно",
  installTermuxTitle: "Установите и откройте Termux",
  installTermuxDescription: "Установите официальное приложение Termux отдельно. Откройте его один раз и завершите первоначальную настройку.",
  reviewPermissionTitle: "Проверьте разрешение RUN_COMMAND",
  reviewPermissionDescription: "Если Termux найден, ниже можно запросить разрешение Android. Сам запрос ничего не запускает.",
  enableExternalAppsTitle: "Разрешите внешние приложения в Termux",
  externalAppsLead: "Вручную задайте ",
  externalAppsIn: " в файле ",
  externalAppsTail: ". Cyber Studio не читает и не изменяет этот файл.",
  permissionFootnote: "Запрос запускается только вами и не может выполнить команду.",
  requestPermission: "Запросить разрешение",
  permissionPromptNotice: "Android покажет запрос разрешения RUN_COMMAND. После ответа обновите статус.",
  nativeStatusReadError: "Не удалось прочитать ответ Android. Попробуйте обновить статус.",
  connectionEyebrow: "БЕЗОПАСНАЯ ЗАГЛУШКА",
  connectionCheck: "Проверка связи",
  connectionDescription: "Настоящий вызов RUN_COMMAND в этом этапе не реализован. Кнопка показывает только заранее заданный результат.",
  resultLabel: "РЕЗУЛЬТАТ",
  statusNotImplemented: "НЕ РЕАЛИЗОВАНО",
  statusHostUnavailable: "ХОСТ НЕДОСТУПЕН",
  statusUnknown: "НЕИЗВЕСТНЫЙ СТАТУС",
  connectionNotRun: "Проверка не запускалась. Intent не отправляется, команды не выполняются.",
  connectionNoHost: "В этом предпросмотре нет Android-хоста. Команда не отправлена.",
  connectionPlaceholderResult: "Это только заглушка. Intent не отправлялся, команда не выполнялась.",
  connectionResponseError: "Не удалось прочитать ответ-заглушку. Команда не отправлена.",
  showPlaceholderResult: "Показать результат-заглушку",
  intentNotSent: "Intent не отправлен",
  scopeTitle: "Этап 6 — только каркас хоста.",
  scopeDescription: "В приложение не встроены Termux, bootstrap, PREFIX или APT; нет терминального интерфейса, shell-моста или запуска команд. Получатель обратных вызовов и интерфейсы задач пока неактивны.",
  scopeBadge: "ТОЛЬКО ЛОКАЛЬНО",
  footerBrandSubtitle: "ПРИЛОЖЕНИЕ-КОМПАНЬОН",
  footerDescription: "Самостоятельный запуск · локальный React/Vite · WebView только с локальными ресурсами",
  dashboardAria: "Панель Cyber Studio",
};

export const translations = { en: english, ru: russian } as const;
export type TranslationKey = keyof typeof english;

export function selectLanguage(locales: readonly string[]): AppLanguage {
  for (const candidate of locales) {
    const language = candidate.trim().toLowerCase().split(/[-_]/, 1)[0];
    if (language === "ru" || language === "en") return language;
  }
  return "ru";
}

export function resolveAppLanguage(): AppLanguage {
  if (typeof window !== "undefined") {
    try {
      const nativeLanguage = window.CyberStudioHost?.getPreferredLanguage?.();
      if (nativeLanguage) return selectLanguage(nativeLanguage.split(","));
    } catch {
      // Fall through to the browser locale, then use Russian as the default.
    }
  }

  if (typeof navigator !== "undefined") {
    const browserLocales = navigator.languages?.length ? navigator.languages : [navigator.language];
    return selectLanguage(browserLocales);
  }
  return "ru";
}

export function getTranslations(language: AppLanguage) {
  return translations[language];
}
