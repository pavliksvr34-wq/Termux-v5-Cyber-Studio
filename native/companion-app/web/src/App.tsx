import { useCallback, useEffect, useState } from "react";
import type { ReactNode } from "react";
import { getTranslations } from "./i18n";
import type { AppLanguage, TranslationKey } from "./i18n";

type DashboardState = {
  nativeHost: boolean;
  termuxInstalled: boolean | null;
  termuxVersionName: string | null;
  runCommandPermissionGranted: boolean | null;
};

type PlaceholderResult = {
  status: string;
};

type SetupStepState = "done" | "pending" | "manual" | "unknown";
type TranslationDictionary = ReturnType<typeof getTranslations>;

const EMPTY_STATE: DashboardState = {
  nativeHost: false,
  termuxInstalled: null,
  termuxVersionName: null,
  runCommandPermissionGranted: null,
};

const INITIAL_CONNECTION_RESULT: PlaceholderResult = {
  status: "NOT_IMPLEMENTED",
};

const STEP_LABEL_KEYS: Record<SetupStepState, TranslationKey> = {
  done: "stepDetected",
  pending: "stepNeeded",
  manual: "stepManual",
  unknown: "stepUnknown",
};

function Glyph({ kind }: { kind: "spark" | "refresh" | "check" | "shield" | "terminal" | "arrow" }) {
  const common = {
    fill: "none",
    stroke: "currentColor",
    strokeWidth: 1.8,
    strokeLinecap: "round" as const,
    strokeLinejoin: "round" as const,
    viewBox: "0 0 24 24",
    "aria-hidden": true as const,
  };

  if (kind === "refresh") {
    return <svg {...common}><path d="M20 7v5h-5" /><path d="M4.9 9a7.5 7.5 0 0 1 12.6-2L20 12M4 17v-5h5" /><path d="M19.1 15a7.5 7.5 0 0 1-12.6 2L4 12" /></svg>;
  }
  if (kind === "check") {
    return <svg {...common}><path d="m5 12 4 4L19 6" /></svg>;
  }
  if (kind === "shield") {
    return <svg {...common}><path d="M12 22s8-4 8-11V5l-8-3-8 3v6c0 7 8 11 8 11Z" /><path d="m9 12 2 2 4-4" /></svg>;
  }
  if (kind === "terminal") {
    return <svg {...common}><rect x="3" y="4" width="18" height="16" rx="2" /><path d="m7 9 3 3-3 3M13 15h4" /></svg>;
  }
  if (kind === "arrow") {
    return <svg {...common}><path d="M7 17 17 7M8 7h9v9" /></svg>;
  }
  return <svg {...common}><path d="m12 3 1.4 5.6L19 10l-5.6 1.4L12 17l-1.4-5.6L5 10l5.6-1.4L12 3Z" /><path d="m19 16 .7 2.3L22 19l-2.3.7L19 22l-.7-2.3L16 19l2.3-.7L19 16Z" /></svg>;
}

function StatusPill({ tone, children }: { tone: "good" | "warn" | "muted"; children: ReactNode }) {
  return <span className={`status-pill status-pill--${tone}`}><span className="status-dot" />{children}</span>;
}

function SetupStep({
  number,
  title,
  description,
  state,
  t,
}: {
  number: string;
  title: string;
  description: ReactNode;
  state: SetupStepState;
  t: TranslationDictionary;
}) {
  return (
    <div className={`setup-step setup-step--${state}`}>
      <div className="step-number">{state === "done" ? <Glyph kind="check" /> : number}</div>
      <div className="step-copy">
        <div className="step-heading"><h3>{title}</h3><span className="step-state">{t[STEP_LABEL_KEYS[state]]}</span></div>
        <p>{description}</p>
      </div>
    </div>
  );
}

export default function App({ language }: { language: AppLanguage }) {
  const t = getTranslations(language);
  const [dashboard, setDashboard] = useState<DashboardState>(EMPTY_STATE);
  const [connectionResult, setConnectionResult] = useState<PlaceholderResult>(INITIAL_CONNECTION_RESULT);
  const [connectionHasRun, setConnectionHasRun] = useState(false);
  const [connectionMessageOverride, setConnectionMessageOverride] = useState<TranslationKey | null>(null);
  const [noticeKey, setNoticeKey] = useState<"permissionPromptNotice" | "nativeStatusReadError" | null>(null);

  const refreshDashboard = useCallback(() => {
    const bridge = window.CyberStudioHost;
    if (!bridge) {
      setDashboard(EMPTY_STATE);
      return;
    }

    try {
      const state = JSON.parse(bridge.getDashboardState()) as Partial<DashboardState>;
      setDashboard({ ...EMPTY_STATE, ...state, nativeHost: true });
      setNoticeKey(null);
    } catch {
      setDashboard(EMPTY_STATE);
      setNoticeKey("nativeStatusReadError");
    }
  }, []);

  useEffect(() => {
    refreshDashboard();
    const handleStateChange = () => refreshDashboard();
    window.addEventListener("cyberstudio:state-changed", handleStateChange);
    return () => window.removeEventListener("cyberstudio:state-changed", handleStateChange);
  }, [refreshDashboard]);

  const requestPermission = () => {
    const bridge = window.CyberStudioHost;
    if (!bridge || !dashboard.termuxInstalled) return;
    bridge.requestRunCommandPermission();
    setNoticeKey("permissionPromptNotice");
  };

  const runPlaceholderCheck = () => {
    setConnectionHasRun(true);
    setConnectionMessageOverride(null);
    const bridge = window.CyberStudioHost;
    if (!bridge) {
      setConnectionResult({ status: "HOST_UNAVAILABLE" });
      return;
    }
    try {
      setConnectionResult(JSON.parse(bridge.getConnectionCheckPlaceholderResult()) as PlaceholderResult);
    } catch {
      setConnectionResult({ status: "NOT_IMPLEMENTED" });
      setConnectionMessageOverride("connectionResponseError");
    }
  };

  const termuxInstalled = dashboard.termuxInstalled === true;
  const permissionGranted = dashboard.runCommandPermissionGranted === true;
  const termuxTone = !dashboard.nativeHost ? "muted" : termuxInstalled ? "good" : "warn";
  const permissionTone = !dashboard.nativeHost
    ? "muted"
    : !termuxInstalled
      ? "warn"
      : permissionGranted ? "good" : "warn";
  const permissionLabelKey: TranslationKey = !dashboard.nativeHost
    ? "unknown"
    : !termuxInstalled
      ? "termuxRequired"
      : permissionGranted ? "granted" : "notGranted";
  const permissionPillLabelKey: TranslationKey = !dashboard.nativeHost
    ? "unavailable"
    : !termuxInstalled
      ? "termuxMissing"
      : permissionGranted ? "granted" : "actionNeeded";
  const connectionStatusKey: TranslationKey = connectionResult.status === "NOT_IMPLEMENTED"
    ? "statusNotImplemented"
    : connectionResult.status === "HOST_UNAVAILABLE"
      ? "statusHostUnavailable"
      : "statusUnknown";
  const connectionMessageKey: TranslationKey = connectionMessageOverride ?? (!connectionHasRun
    ? "connectionNotRun"
    : connectionResult.status === "HOST_UNAVAILABLE"
      ? "connectionNoHost"
      : connectionResult.status === "NOT_IMPLEMENTED"
        ? "connectionPlaceholderResult"
        : "connectionResponseError");

  return (
    <div className="app-shell">
      <div className="ambient ambient--one" />
      <div className="ambient ambient--two" />
      <header className="topbar">
        <a className="brand" href="#dashboard" aria-label={t.dashboardAria}>
          <span className="brand-mark"><Glyph kind="terminal" /></span>
          <span className="brand-copy"><strong>CYBER STUDIO</strong><small>{t.brandSubtitle}</small></span>
        </a>
        <div className="topbar-right">
          <span className="build-label"><span />{t.stageLabel}</span>
          <span className="avatar-mark">CS</span>
        </div>
      </header>

      <main id="dashboard" className="page-content">
        <section className="hero">
          <div className="hero-copy">
            <div className="eyebrow"><span className="eyebrow-line" />{t.heroEyebrow}</div>
            <h1>{t.heroTitleFirst}<br /><span>{t.heroTitleSecond}</span></h1>
            <p className="hero-lede">{t.heroDescription}</p>
            <div className="hero-actions">
              <button className="button button--primary" onClick={refreshDashboard}>
                <Glyph kind="refresh" />{t.refreshStatus}
              </button>
              <span className="offline-note"><span className="offline-dot" />{t.offlineBadge}</span>
            </div>
          </div>
          <div className="hero-orbit" aria-hidden="true">
            <div className="orbit-ring orbit-ring--outer" />
            <div className="orbit-ring orbit-ring--inner" />
            <div className="orbit-core"><Glyph kind="spark" /></div>
            <span className="orbit-node orbit-node--a" />
            <span className="orbit-node orbit-node--b" />
            <span className="orbit-node orbit-node--c" />
            <div className="orbit-caption">{t.orbitCaptionTop}<br />{t.orbitCaptionBottom}</div>
          </div>
        </section>

        {!dashboard.nativeHost && (
          <div className="preview-banner" role="status">
            <span className="preview-banner-icon"><Glyph kind="shield" /></span>
            <span><strong>{t.browserPreviewTitle}</strong><small>{t.browserPreviewDescription}</small></span>
          </div>
        )}

        <section className="overview-grid" aria-label={t.connectionOverviewAria}>
          <article className="overview-card">
            <div className="card-topline"><span className="card-label">{t.termuxCardLabel}</span><span className="card-index">01</span></div>
            <div className="metric-row"><span className="metric-icon"><Glyph kind="terminal" /></span><div className="metric-value">{!dashboard.nativeHost ? t.preview : termuxInstalled ? t.detected : t.notFound}</div></div>
            <div className="card-bottom"><span>{dashboard.nativeHost && termuxInstalled && dashboard.termuxVersionName ? `${t.versionPrefix} ${dashboard.termuxVersionName}` : `${t.packageVisibilityPrefix} com.termux`}</span><StatusPill tone={termuxTone}>{!dashboard.nativeHost ? t.noHost : termuxInstalled ? t.termuxPresent : t.termuxMissing}</StatusPill></div>
          </article>

          <article className="overview-card overview-card--accent">
            <div className="card-topline"><span className="card-label">{t.permissionCardLabel}</span><span className="card-index">02</span></div>
            <div className="metric-row"><span className="metric-icon"><Glyph kind="shield" /></span><div className="metric-value">{t[permissionLabelKey]}</div></div>
            <div className="card-bottom"><span>{t.permissionStateOnly}</span><StatusPill tone={permissionTone}>{t[permissionPillLabelKey]}</StatusPill></div>
          </article>
        </section>

        <section className="content-grid">
          <article className="panel setup-panel">
            <div className="section-heading">
              <div><div className="eyebrow eyebrow--small">{t.startHere}</div><h2>{t.setupChecklist}</h2></div>
              <span className="panel-tag">{t.setupTag}</span>
            </div>
            <p className="section-intro">{t.setupIntro}</p>
            <div className="setup-list">
              <SetupStep
                t={t}
                number="01"
                title={t.installTermuxTitle}
                description={t.installTermuxDescription}
                state={!dashboard.nativeHost ? "unknown" : termuxInstalled ? "done" : "pending"}
              />
              <SetupStep
                t={t}
                number="02"
                title={t.reviewPermissionTitle}
                description={t.reviewPermissionDescription}
                state={!dashboard.nativeHost || !termuxInstalled || dashboard.runCommandPermissionGranted === null ? "unknown" : permissionGranted ? "done" : "pending"}
              />
              <SetupStep
                t={t}
                number="03"
                title={t.enableExternalAppsTitle}
                description={<>{t.externalAppsLead}<code>allow-external-apps=true</code>{t.externalAppsIn}<code>~/.termux/termux.properties</code>{t.externalAppsTail}</>}
                state="manual"
              />
            </div>
            <div className="setup-footer">
              <div className="setup-footnote"><span className="tiny-lock"><Glyph kind="shield" /></span><span>{t.permissionFootnote}</span></div>
              <button className="button button--secondary" onClick={requestPermission} disabled={!dashboard.nativeHost || !termuxInstalled || permissionGranted}>
                {t.requestPermission}<Glyph kind="arrow" />
              </button>
            </div>
            {noticeKey && <p className="inline-notice" role="status">{t[noticeKey]}</p>}
          </article>

          <article className="panel connection-panel">
            <div className="section-heading">
              <div><div className="eyebrow eyebrow--small">{t.connectionEyebrow}</div><h2>{t.connectionCheck}</h2></div>
              <span className="placeholder-icon"><Glyph kind="spark" /></span>
            </div>
            <p className="section-intro">{t.connectionDescription}</p>
            <div className={`result-box ${connectionResult.status === "NOT_IMPLEMENTED" ? "result-box--pending" : ""}`} role="status">
              <div className="result-indicator"><span /></div>
              <div><span className="result-kicker">{t.resultLabel} · {t[connectionStatusKey]}</span><p>{t[connectionMessageKey]}</p></div>
            </div>
            <button className="button button--outline" onClick={runPlaceholderCheck}>
              {t.showPlaceholderResult}<Glyph kind="arrow" />
            </button>
            <div className="no-execution"><span className="no-execution-line" /><span>{t.intentNotSent}</span><span className="no-execution-line" /></div>
          </article>
        </section>

        <section className="scope-note">
          <div className="scope-icon"><Glyph kind="shield" /></div>
          <div><strong>{t.scopeTitle}</strong><p>{t.scopeDescription}</p></div>
          <span className="scope-status">{t.scopeBadge}</span>
        </section>

        <footer className="page-footer">
          <span>CYBER STUDIO <span className="footer-separator">/</span> {t.footerBrandSubtitle}</span>
          <span>{t.footerDescription}</span>
        </footer>
      </main>
    </div>
  );
}
