import { useCallback, useEffect, useState } from "react";
import type { ReactNode } from "react";
import { getTranslations } from "./i18n";
import type { AppLanguage, TranslationKey } from "./i18n";
import { isExternalAppsPolicyError } from "./taskDiagnostics";
import { isValidPackageName, isValidPackageSearchQuery, parsePackageNameList, trimPackageSearchSpaces } from "./packageInputValidation";

type DashboardState = {
  nativeHost: boolean;
  termuxInstalled: boolean | null;
  termuxVersionName: string | null;
  runCommandPermissionDeclared: boolean | null;
  runCommandPermissionGranted: boolean | null;
  runCommandServiceAvailable: boolean | null;
};

type TaskSnapshot = {
  taskId: string;
  scenarioId: string;
  actionSummary?: string;
  status: string;
  createdAtMillis: number;
  updatedAtMillis: number;
  stdout: string;
  stderr: string;
  exitCode: number | null;
  hasExitCode: boolean;
  termuxErrorCode: number;
  termuxErrorMessage: string;
  stdoutOriginalLength: number;
  stderrOriginalLength: number;
  truncated: boolean;
};

type PayloadInspection = {
  status: string;
  errorKey?: string;
  displayName?: string;
  declaredMimeType?: string;
  reportedSize?: number;
  bytesRead?: number;
  hashComplete?: boolean;
  limitReached?: boolean;
  sha256?: string;
  crc32?: string;
  detectedFormat?: string;
  headerHex?: string;
};

type SetupStepState = "done" | "pending" | "manual" | "unknown";
type TranslationDictionary = ReturnType<typeof getTranslations>;

const MAX_WAIT_MS = 45_000;

const EMPTY_STATE: DashboardState = {
  nativeHost: false,
  termuxInstalled: null,
  termuxVersionName: null,
  runCommandPermissionDeclared: null,
  runCommandPermissionGranted: null,
  runCommandServiceAvailable: null,
};

const TASK_NOT_FOUND: TaskSnapshot = {
  taskId: "",
  scenarioId: "",
  status: "NOT_FOUND",
  createdAtMillis: 0,
  updatedAtMillis: 0,
  stdout: "",
  stderr: "",
  exitCode: null,
  hasExitCode: false,
  termuxErrorCode: 0,
  termuxErrorMessage: "",
  stdoutOriginalLength: 0,
  stderrOriginalLength: 0,
  truncated: false,
};

const EMPTY_PAYLOAD_INSPECTION: PayloadInspection = { status: "NOT_RUN" };

const PACKAGE_SEARCH_SCENARIO_ID = "package_search";
const PACKAGE_DETAILS_SCENARIO_ID = "package_details";
const PACKAGE_ACTION_SCENARIOS: Record<string, TranslationKey> = {
  package_index_refresh: "packageActionRefreshTitle",
  package_upgrade: "packageActionUpgradeTitle",
  package_install: "packageActionInstallTitle",
  package_remove: "packageActionRemoveTitle",
};
const SCRIPT_ACTION_SCENARIOS: Record<string, TranslationKey> = {
  selected_script_python: "scriptRunPythonTitle",
  selected_script_node: "scriptRunNodeTitle",
};
const FILE_ACTION_SCENARIOS: Record<string, TranslationKey> = {
  termux_file_write: "fileWriteTitle",
  starter_project_create: "projectCreateTitle",
};

type PackageActionId = keyof typeof PACKAGE_ACTION_SCENARIOS;
type NativePackageActionState = {
  status: string;
  scenarioId?: string;
  summary?: string;
  taskId?: string | null;
  submissionStatus?: string | null;
  message?: string;
};

const EMPTY_PACKAGE_ACTION_STATE: NativePackageActionState = { status: "IDLE" };
type TermuxDestinationState = { status: string; displayName?: string; canCreate?: boolean; pickerPending?: boolean };
type NativeFileActionState = {
  status: string;
  summary?: string;
  taskId?: string | null;
  documentName?: string;
  errorKey?: string;
};
type SelectedTermuxScript = {
  status: string;
  errorKey?: string;
  displayName?: string;
  interpreter?: string;
  byteLength?: number;
  sha256?: string;
  preview?: string;
  previewTruncated?: boolean;
};
type NativeScriptRunState = {
  status: string;
  summary?: string;
  taskId?: string | null;
  submissionStatus?: string;
  message?: string;
};
const EMPTY_DESTINATION_STATE: TermuxDestinationState = { status: "NOT_SELECTED" };
const EMPTY_FILE_ACTION_STATE: NativeFileActionState = { status: "IDLE" };
const EMPTY_SELECTED_SCRIPT: SelectedTermuxScript = { status: "NOT_SELECTED" };
const EMPTY_SCRIPT_RUN_STATE: NativeScriptRunState = { status: "IDLE" };

const PACKAGE_ACTION_SUBMISSION_KEYS: Record<string, TranslationKey> = {
  INVALID_PACKAGE_LIST: "packageActionInvalidList",
  TERMUX_NOT_INSTALLED: "packageActionConnectionRequired",
  PERMISSION_UNAVAILABLE: "packageActionConnectionRequired",
  PERMISSION_REQUIRED: "packageActionConnectionRequired",
  SERVICE_UNAVAILABLE: "packageActionConnectionRequired",
  DISPATCH_FAILED: "packageActionDispatchFailed",
  UNSUPPORTED_SCENARIO: "packageActionUnavailable",
  CONFIRMATION_UNAVAILABLE: "packageActionConfirmationUnavailable",
};

const PACKAGE_SEARCH_SUBMISSION_KEYS: Record<string, TranslationKey> = {
  INVALID_QUERY: "packageSearchInvalidQuery",
  TERMUX_NOT_INSTALLED: "connectionTermuxMissing",
  PERMISSION_UNAVAILABLE: "connectionPermissionUnavailable",
  PERMISSION_REQUIRED: "connectionNeedsPermission",
  SERVICE_UNAVAILABLE: "connectionServiceMissing",
  UNSUPPORTED_SCENARIO: "packageSearchUnavailable",
  DISPATCH_FAILED: "connectionDispatchFailed",
};

const PACKAGE_DETAILS_SUBMISSION_KEYS: Record<string, TranslationKey> = {
  INVALID_PACKAGE_NAME: "packageDetailsInvalidName",
  TERMUX_NOT_INSTALLED: "connectionTermuxMissing",
  PERMISSION_UNAVAILABLE: "connectionPermissionUnavailable",
  PERMISSION_REQUIRED: "connectionNeedsPermission",
  SERVICE_UNAVAILABLE: "connectionServiceMissing",
  UNSUPPORTED_SCENARIO: "packageDetailsUnavailable",
  DISPATCH_FAILED: "connectionDispatchFailed",
};

const PAYLOAD_FORMAT_KEYS: Record<string, TranslationKey> = {
  bzip2: "payloadFormatBzip2",
  elf: "payloadFormatElf",
  gzip: "payloadFormatGzip",
  jpeg: "payloadFormatJpeg",
  pdf: "payloadFormatPdf",
  pe: "payloadFormatPe",
  png: "payloadFormatPng",
  webp: "payloadFormatWebp",
  zip: "payloadFormatZip",
  unknown: "payloadFormatUnknown",
};

type StarterTemplateId = "python-hello" | "node-hello" | "cpp-hello";
type StarterTemplate = {
  id: StarterTemplateId;
  titleKey: TranslationKey;
  descriptionKey: TranslationKey;
  fileName: string;
  content: string;
};

const STARTER_TEMPLATES: StarterTemplate[] = [
  {
    id: "python-hello",
    titleKey: "starterPythonTitle",
    descriptionKey: "starterPythonDescription",
    fileName: "hello.py",
    content: `def main() -> None:
    print("Hello from Cyber Studio!")

if __name__ == "__main__":
    main()
`,
  },
  {
    id: "node-hello",
    titleKey: "starterNodeTitle",
    descriptionKey: "starterNodeDescription",
    fileName: "index.js",
    content: `"use strict";

function main() {
  console.log("Hello from Cyber Studio!");
}

main();
`,
  },
  {
    id: "cpp-hello",
    titleKey: "starterCppTitle",
    descriptionKey: "starterCppDescription",
    fileName: "main.cpp",
    content: `#include <iostream>

int main() {
    std::cout << "Hello from Cyber Studio!\\n";
    return 0;
}
`,
  },
];

const STEP_LABEL_KEYS: Record<SetupStepState, TranslationKey> = {
  done: "stepDetected",
  pending: "stepNeeded",
  manual: "stepManual",
  unknown: "stepUnknown",
};

const STATUS_LABEL_KEYS: Record<string, TranslationKey> = {
  NOT_RUN: "statusNotRun",
  PENDING: "statusPending",
  SUCCEEDED: "statusSucceeded",
  COMMAND_FAILED: "statusCommandFailed",
  FILE_OPERATION_FAILED: "statusFileOperationFailed",
  FILE_OPERATION_PARTIAL: "statusFileOperationPartial",
  TERMUX_ERROR: "statusTermuxError",
  INVALID_RESULT: "statusInvalidResult",
  UNKNOWN: "statusUnknown",
  TERMUX_NOT_INSTALLED: "statusTermuxMissing",
  PERMISSION_UNAVAILABLE: "statusPermissionUnavailable",
  PERMISSION_REQUIRED: "statusPermissionRequired",
  SERVICE_UNAVAILABLE: "statusServiceUnavailable",
  UNSUPPORTED_SCENARIO: "statusUnsupportedScenario",
  DISPATCH_FAILED: "statusDispatchFailed",
  HOST_UNAVAILABLE: "statusHostUnavailable",
  NOT_FOUND: "statusNotFound",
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

function parseObject<T>(value: string, fallback: T): T {
  try {
    return JSON.parse(value) as T;
  } catch {
    return fallback;
  }
}

function displayTask(task: TaskSnapshot): TaskSnapshot {
  if (task.status === "PENDING" && task.createdAtMillis > 0 && Date.now() - task.createdAtMillis >= MAX_WAIT_MS) {
    return { ...task, status: "UNKNOWN" };
  }
  return task;
}

function formatTaskTime(timestamp: number, language: AppLanguage): string {
  if (!timestamp) return "";
  const locale = language === "ru" ? "ru-RU" : "en-US";
  return new Intl.DateTimeFormat(locale, { month: "short", day: "numeric", hour: "2-digit", minute: "2-digit" }).format(timestamp);
}

function formatFileSize(bytes: number, language: AppLanguage): string {
  if (!Number.isFinite(bytes) || bytes < 0) return "";
  const units = ["B", "KiB", "MiB", "GiB"];
  const unitIndex = Math.min(Math.floor(Math.log(bytes || 1) / Math.log(1024)), units.length - 1);
  const size = bytes / (1024 ** unitIndex);
  const locale = language === "ru" ? "ru-RU" : "en-US";
  return `${new Intl.NumberFormat(locale, { maximumFractionDigits: unitIndex === 0 ? 0 : 2 }).format(size)} ${units[unitIndex]}`;
}

function packageSearchResultNotice(result: TaskSnapshot): TranslationKey {
  if (result.status === "PENDING") return "packageSearchPending";
  if (result.status === "UNKNOWN") return "packageSearchUnknown";
  if (result.status === "SUCCEEDED") return result.stdout.trim() ? "packageSearchResultsFound" : "packageSearchNoMatches";
  if (result.status === "TERMUX_ERROR") return "packageSearchFailed";
  if (result.status === "COMMAND_FAILED" || result.status === "DISPATCH_FAILED" || result.status === "INVALID_RESULT") {
    return "packageSearchFailed";
  }
  return "packageSearchUnavailable";
}

function packageDetailsResultNotice(result: TaskSnapshot): TranslationKey {
  if (result.status === "PENDING") return "packageDetailsPending";
  if (result.status === "UNKNOWN") return "packageDetailsUnknown";
  if (result.status === "SUCCEEDED") return result.stdout.trim() ? "packageDetailsFound" : "packageDetailsNoMatches";
  if (result.status === "TERMUX_ERROR" || result.status === "COMMAND_FAILED"
    || result.status === "DISPATCH_FAILED" || result.status === "INVALID_RESULT") return "packageDetailsFailed";
  return "packageDetailsUnavailable";
}

function packageActionResultNotice(result: TaskSnapshot): TranslationKey {
  if (result.status === "PENDING") return "packageActionTaskPending";
  if (result.status === "UNKNOWN") return "packageActionTaskUnknown";
  if (result.status === "SUCCEEDED") return "packageActionTaskSucceeded";
  if (["TERMUX_ERROR", "COMMAND_FAILED", "DISPATCH_FAILED", "INVALID_RESULT"].includes(result.status)) {
    return "packageActionTaskFailed";
  }
  return "packageActionUnavailable";
}

function packageActionNativeStateNotice(state: NativePackageActionState): TranslationKey | null {
  if (state.status === "CONFIRMATION_PENDING") return "packageActionConfirmationPending";
  if (state.status === "CANCELLED") return "packageActionCancelled";
  if (state.status === "SUBMITTED") return "packageActionTaskPending";
  if (state.status === "BUSY") return "packageActionConfirmationBusy";
  return PACKAGE_ACTION_SUBMISSION_KEYS[state.status] ?? (state.status === "IDLE" ? null : "packageActionUnavailable");
}

function termuxDestinationNotice(state: TermuxDestinationState): TranslationKey {
  if (state.status === "SELECTED") return "fileDestinationSelected";
  if (state.status === "PICKER_REQUESTED") return "fileDestinationPickerOpening";
  if (state.status === "CANCELLED") return "fileDestinationCancelled";
  if (state.status === "INVALID_PROVIDER") return "fileDestinationNeedsTermuxProvider";
  if (state.status === "UNAVAILABLE") return "fileDestinationPickerUnavailable";
  if (state.status === "ERROR") return "fileDestinationUnavailable";
  return "fileDestinationNotSelected";
}

function fileActionNativeStateNotice(state: NativeFileActionState): TranslationKey | null {
  if (state.status === "CONFIRMATION_PENDING") return "fileActionConfirmationPending";
  if (state.status === "PENDING") return "fileActionPending";
  if (state.status === "SUCCEEDED") return "fileActionSucceeded";
  if (state.status === "FAILED" || state.status === "FILE_OPERATION_FAILED") return "fileActionFailed";
  if (state.status === "PARTIAL" || state.status === "FILE_OPERATION_PARTIAL") return "fileActionPartial";
  if (state.status === "CANCELLED") return "fileActionCancelled";
  return null;
}

function fileActionTaskNotice(task: TaskSnapshot): TranslationKey {
  if (task.status === "PENDING") return "fileActionPending";
  if (task.status === "UNKNOWN") return "fileActionUnknown";
  if (task.status === "SUCCEEDED") return "fileActionSucceeded";
  if (task.status === "FILE_OPERATION_PARTIAL") return "fileActionPartial";
  if (task.status === "FILE_OPERATION_FAILED") return "fileActionFailed";
  return "fileActionUnavailable";
}

function selectedScriptNotice(script: SelectedTermuxScript): TranslationKey {
  if (script.status === "PICKER_REQUESTED") return "scriptPickerOpening";
  if (script.status === "PROCESSING") return "scriptAnalyzing";
  if (script.status === "CANCELLED") return "scriptPickerCancelled";
  if (script.status === "UNAVAILABLE") return "scriptPickerUnavailable";
  if (script.status === "READY") return "scriptReady";
  if (script.status === "ERROR") {
    const errorKeys: Record<string, TranslationKey> = {
      UNSUPPORTED_PROVIDER: "scriptTermuxProviderRequired",
      SCRIPT_ACCESS_REVOKED: "scriptAccessError",
      SCRIPT_NOT_FOUND: "scriptFileUnavailable",
      SCRIPT_NOT_A_FILE: "scriptUnsupportedType",
      UNSUPPORTED_SCRIPT_TYPE: "scriptUnsupportedType",
      SCRIPT_TOO_LARGE: "scriptTooLarge",
      INVALID_SCRIPT_ENCODING: "scriptInvalidEncoding",
      UNSAFE_SCRIPT_TEXT: "scriptUnsafeText",
      SCRIPT_READ_FAILED: "scriptAccessError",
      PICKER_UNAVAILABLE: "scriptPickerUnavailable",
    };
    return errorKeys[script.errorKey ?? ""] ?? "scriptAccessError";
  }
  return "scriptNotSelected";
}

function scriptRunNativeStateNotice(state: NativeScriptRunState): TranslationKey | null {
  if (state.status === "CONFIRMATION_PENDING") return "scriptRunConfirmationPending";
  if (state.status === "CANCELLED") return "scriptRunCancelled";
  if (state.status === "PENDING") return "scriptRunPending";
  if (state.status === "FILE_CHANGED") return "scriptFileChanged";
  if (state.status === "SUBMITTED") return "scriptRunPending";
  if (state.status === "TERMUX_NOT_INSTALLED" || state.status === "PERMISSION_UNAVAILABLE"
    || state.status === "PERMISSION_REQUIRED" || state.status === "SERVICE_UNAVAILABLE") return "scriptRunConnectionRequired";
  if (state.status === "DISPATCH_FAILED") return "scriptRunDispatchFailed";
  if (state.status === "BUSY") return "scriptActionBusy";
  if (state.status === "INVALID_SCRIPT" || state.status === "SCRIPT_REQUIRED") return "scriptSelectFirst";
  if (state.status === "UNSUPPORTED_PROVIDER") return "scriptTermuxProviderRequired";
  if (state.status === "SCRIPT_ACCESS_REVOKED" || state.status === "SCRIPT_READ_FAILED") return "scriptAccessError";
  if (state.status === "SCRIPT_NOT_FOUND") return "scriptFileUnavailable";
  if (state.status === "SCRIPT_NOT_A_FILE" || state.status === "UNSUPPORTED_SCRIPT_TYPE") return "scriptUnsupportedType";
  if (state.status === "SCRIPT_TOO_LARGE") return "scriptTooLarge";
  if (state.status === "INVALID_SCRIPT_ENCODING") return "scriptInvalidEncoding";
  if (state.status === "UNSAFE_SCRIPT_TEXT") return "scriptUnsafeText";
  if (state.status === "PICKER_UNAVAILABLE") return "scriptPickerUnavailable";
  return null;
}

function scriptTaskNotice(task: TaskSnapshot): TranslationKey {
  if (task.status === "PENDING") return "scriptRunPending";
  if (task.status === "UNKNOWN") return "scriptRunUnknown";
  if (task.status === "SUCCEEDED") return "scriptRunSucceeded";
  if (["COMMAND_FAILED", "TERMUX_ERROR", "DISPATCH_FAILED", "INVALID_RESULT"].includes(task.status)) return "scriptRunFailed";
  return "scriptRunUnavailable";
}

function savedTaskTitle(task: TaskSnapshot, t: TranslationDictionary): string {
  if (task.actionSummary) return task.actionSummary;
  const key = task.scenarioId === PACKAGE_SEARCH_SCENARIO_ID
    ? "packageSearchTitle"
    : task.scenarioId === PACKAGE_DETAILS_SCENARIO_ID
      ? "packageDetailsTitle"
      : PACKAGE_ACTION_SCENARIOS[task.scenarioId]
        ?? FILE_ACTION_SCENARIOS[task.scenarioId]
        ?? SCRIPT_ACTION_SCENARIOS[task.scenarioId]
        ?? "connectionCheck";
  return t[key];
}

function resultTone(status: string): "good" | "warn" | "muted" {
  if (status === "SUCCEEDED") return "good";
  if (status === "PENDING" || status === "COMMAND_FAILED" || status === "TERMUX_ERROR" || status === "DISPATCH_FAILED"
    || status === "FILE_OPERATION_FAILED" || status === "FILE_OPERATION_PARTIAL") return "warn";
  return "muted";
}

export default function App({ language }: { language: AppLanguage }) {
  const t = getTranslations(language);
  const [dashboard, setDashboard] = useState<DashboardState>(EMPTY_STATE);
  const [task, setTask] = useState<TaskSnapshot | null>(null);
  const [recentTasks, setRecentTasks] = useState<TaskSnapshot[]>([]);
  const [payloadInspection, setPayloadInspection] = useState<PayloadInspection>(EMPTY_PAYLOAD_INSPECTION);
  const [selectedStarterTemplateId, setSelectedStarterTemplateId] = useState<StarterTemplateId>("python-hello");
  const [starterNoticeKey, setStarterNoticeKey] = useState<TranslationKey | null>(null);
  const [packageSearchQuery, setPackageSearchQuery] = useState("");
  const [packageSearchTask, setPackageSearchTask] = useState<TaskSnapshot | null>(null);
  const [packageSearchNoticeKey, setPackageSearchNoticeKey] = useState<TranslationKey | null>(null);
  const [packageDetailsName, setPackageDetailsName] = useState("");
  const [packageDetailsTask, setPackageDetailsTask] = useState<TaskSnapshot | null>(null);
  const [packageDetailsNoticeKey, setPackageDetailsNoticeKey] = useState<TranslationKey | null>(null);
  const [packageActionId, setPackageActionId] = useState<PackageActionId>("package_index_refresh");
  const [packageActionNames, setPackageActionNames] = useState("");
  const [packageActionTask, setPackageActionTask] = useState<TaskSnapshot | null>(null);
  const [packageActionNoticeKey, setPackageActionNoticeKey] = useState<TranslationKey | null>(null);
  const [nativePackageActionState, setNativePackageActionState] = useState<NativePackageActionState>(EMPTY_PACKAGE_ACTION_STATE);
  const [termuxDestination, setTermuxDestination] = useState<TermuxDestinationState>(EMPTY_DESTINATION_STATE);
  const [nativeFileActionState, setNativeFileActionState] = useState<NativeFileActionState>(EMPTY_FILE_ACTION_STATE);
  const [fileActionTask, setFileActionTask] = useState<TaskSnapshot | null>(null);
  const [fileActionNoticeKey, setFileActionNoticeKey] = useState<TranslationKey | null>(null);
  const [fileName, setFileName] = useState("notes.txt");
  const [fileContent, setFileContent] = useState("");
  const [projectName, setProjectName] = useState("my-project");
  const [selectedTermuxScript, setSelectedTermuxScript] = useState<SelectedTermuxScript>(EMPTY_SELECTED_SCRIPT);
  const [nativeScriptRunState, setNativeScriptRunState] = useState<NativeScriptRunState>(EMPTY_SCRIPT_RUN_STATE);
  const [scriptTask, setScriptTask] = useState<TaskSnapshot | null>(null);
  const [scriptNoticeKey, setScriptNoticeKey] = useState<TranslationKey | null>(null);
  const [directStatus, setDirectStatus] = useState<string | null>(null);
  const [noticeKey, setNoticeKey] = useState<TranslationKey | null>(null);

  const refreshDashboard = useCallback(() => {
    const bridge = window.CyberStudioHost;
    if (!bridge) {
      setDashboard(EMPTY_STATE);
      return;
    }

    try {
      const state = parseObject<Partial<DashboardState>>(bridge.getDashboardState(), {});
      setDashboard({ ...EMPTY_STATE, ...state, nativeHost: true });
      setNoticeKey(null);
    } catch {
      setDashboard(EMPTY_STATE);
      setNoticeKey("nativeStatusReadError");
    }
  }, []);

  const loadRecentTasks = useCallback(() => {
    const bridge = window.CyberStudioHost;
    if (!bridge) {
      setRecentTasks([]);
      return;
    }
    try {
      const items = parseObject<TaskSnapshot[]>(bridge.getRecentTaskSnapshots(), []);
      setRecentTasks(Array.isArray(items) ? items.map(displayTask) : []);
    } catch {
      setRecentTasks([]);
      setNoticeKey("connectionResponseError");
    }
  }, []);

  const loadNativePackageActionState = useCallback(() => {
    const bridge = window.CyberStudioHost;
    if (!bridge) {
      setNativePackageActionState(EMPTY_PACKAGE_ACTION_STATE);
      return;
    }
    try {
      const next = parseObject<NativePackageActionState>(
        bridge.getLatestPackageActionState(),
        { status: "INVALID_STATE" }
      );
      setNativePackageActionState(next);
      if (!next.taskId) {
        const notice = packageActionNativeStateNotice(next);
        if (notice) setPackageActionNoticeKey(notice);
      }
    } catch {
      setNativePackageActionState({ status: "INVALID_STATE" });
      setPackageActionNoticeKey("packageActionUnavailable");
    }
  }, []);

  const loadTermuxDestination = useCallback(() => {
    const bridge = window.CyberStudioHost;
    if (!bridge) {
      setTermuxDestination(EMPTY_DESTINATION_STATE);
      return;
    }
    try {
      setTermuxDestination(parseObject<TermuxDestinationState>(bridge.getTermuxDestinationState(), EMPTY_DESTINATION_STATE));
    } catch {
      setTermuxDestination({ status: "ERROR" });
    }
  }, []);

  const loadNativeFileActionState = useCallback(() => {
    const bridge = window.CyberStudioHost;
    if (!bridge) {
      setNativeFileActionState(EMPTY_FILE_ACTION_STATE);
      return;
    }
    try {
      const next = parseObject<NativeFileActionState>(bridge.getLatestFileActionState(), { status: "INVALID_STATE" });
      setNativeFileActionState(next);
      const notice = fileActionNativeStateNotice(next);
      if (notice) setFileActionNoticeKey(notice);
    } catch {
      setNativeFileActionState({ status: "INVALID_STATE" });
      setFileActionNoticeKey("fileActionUnavailable");
    }
  }, []);

  const loadSelectedTermuxScript = useCallback(() => {
    const bridge = window.CyberStudioHost;
    if (!bridge) {
      setSelectedTermuxScript(EMPTY_SELECTED_SCRIPT);
      return;
    }
    try {
      setSelectedTermuxScript(parseObject<SelectedTermuxScript>(bridge.getSelectedTermuxScript(), EMPTY_SELECTED_SCRIPT));
    } catch {
      setSelectedTermuxScript({ status: "ERROR", errorKey: "SCRIPT_READ_FAILED" });
    }
  }, []);

  const loadNativeScriptRunState = useCallback(() => {
    const bridge = window.CyberStudioHost;
    if (!bridge) {
      setNativeScriptRunState(EMPTY_SCRIPT_RUN_STATE);
      return;
    }
    try {
      setNativeScriptRunState(parseObject<NativeScriptRunState>(bridge.getLatestScriptRunState(), { status: "INVALID_STATE" }));
    } catch {
      setNativeScriptRunState({ status: "INVALID_STATE" });
    }
  }, []);

  const loadPayloadInspection = useCallback(() => {
    const bridge = window.CyberStudioHost;
    if (!bridge) {
      setPayloadInspection(EMPTY_PAYLOAD_INSPECTION);
      return;
    }
    try {
      const next = parseObject<PayloadInspection>(bridge.getLatestPayloadInspection(), { status: "ERROR", errorKey: "INVALID_RESPONSE" });
      setPayloadInspection(next);
    } catch {
      setPayloadInspection({ status: "ERROR", errorKey: "INVALID_RESPONSE" });
    }
  }, []);

  const loadTask = useCallback((taskId?: string) => {
    const bridge = window.CyberStudioHost;
    if (!bridge) return;
    try {
      const raw = taskId ? bridge.getTaskSnapshot(taskId) : bridge.getLatestTaskSnapshot();
      const next = displayTask(parseObject<TaskSnapshot>(raw, TASK_NOT_FOUND));
      if (next.status === "NOT_FOUND") {
        if (!taskId) {
          setTask(null);
          setPackageSearchTask(null);
          setPackageDetailsTask(null);
          setPackageActionTask(null);
          setFileActionTask(null);
          setScriptTask(null);
        }
        loadRecentTasks();
        return;
      }
      if (next.scenarioId === PACKAGE_SEARCH_SCENARIO_ID) {
        setPackageSearchTask(next);
        setPackageSearchNoticeKey(packageSearchResultNotice(next));
        loadRecentTasks();
        return;
      }
      if (next.scenarioId === PACKAGE_DETAILS_SCENARIO_ID) {
        setPackageDetailsTask(next);
        setPackageDetailsNoticeKey(packageDetailsResultNotice(next));
        loadRecentTasks();
        return;
      }
      if (PACKAGE_ACTION_SCENARIOS[next.scenarioId]) {
        setPackageActionTask(next);
        setPackageActionNoticeKey(packageActionResultNotice(next));
        loadRecentTasks();
        return;
      }
      if (FILE_ACTION_SCENARIOS[next.scenarioId]) {
        setFileActionTask(next);
        setFileActionNoticeKey(fileActionTaskNotice(next));
        loadRecentTasks();
        return;
      }
      if (SCRIPT_ACTION_SCENARIOS[next.scenarioId]) {
        setScriptTask(next);
        setScriptNoticeKey(scriptTaskNotice(next));
        loadRecentTasks();
        return;
      }
      setTask(next);
      setDirectStatus(null);
      loadRecentTasks();
    } catch {
      setNoticeKey("connectionResponseError");
    }
  }, [loadRecentTasks]);

  useEffect(() => {
    refreshDashboard();
    loadTask();
    loadPayloadInspection();
    loadNativePackageActionState();
    loadTermuxDestination();
    loadNativeFileActionState();
    loadSelectedTermuxScript();
    loadNativeScriptRunState();
    const handleStateChange = () => {
      refreshDashboard();
      loadTask();
      loadPayloadInspection();
      loadNativePackageActionState();
      loadTermuxDestination();
      loadNativeFileActionState();
      loadSelectedTermuxScript();
      loadNativeScriptRunState();
    };
    window.addEventListener("cyberstudio:state-changed", handleStateChange);
    return () => window.removeEventListener("cyberstudio:state-changed", handleStateChange);
  }, [refreshDashboard, loadTask, loadPayloadInspection, loadNativePackageActionState, loadTermuxDestination, loadNativeFileActionState, loadSelectedTermuxScript, loadNativeScriptRunState]);

  const activeTaskId = task?.status === "PENDING" ? task.taskId : null;
  useEffect(() => {
    if (!activeTaskId) return;
    let stopped = false;
    let timer: number | undefined;

    const poll = () => {
      if (stopped) return;
      const bridge = window.CyberStudioHost;
      if (!bridge) {
        setTask((current) => current && current.taskId === activeTaskId ? { ...current, status: "UNKNOWN" } : current);
        loadRecentTasks();
        return;
      }
      try {
        const next = displayTask(parseObject<TaskSnapshot>(bridge.getTaskSnapshot(activeTaskId), TASK_NOT_FOUND));
        if (next.status !== "PENDING") {
          if (next.status !== "NOT_FOUND") setTask(next);
          else setTask((current) => current && current.taskId === activeTaskId ? { ...current, status: "UNKNOWN" } : current);
          loadRecentTasks();
          return;
        }
        setTask(next);
        timer = window.setTimeout(poll, 900);
      } catch {
        setTask((current) => current && current.taskId === activeTaskId ? { ...current, status: "UNKNOWN" } : current);
        loadRecentTasks();
      }
    };

    timer = window.setTimeout(poll, 500);
    return () => {
      stopped = true;
      if (timer !== undefined) window.clearTimeout(timer);
    };
  }, [activeTaskId, loadRecentTasks]);

  const activePackageSearchId = packageSearchTask?.status === "PENDING" ? packageSearchTask.taskId : null;
  useEffect(() => {
    if (!activePackageSearchId) return;
    let stopped = false;
    let timer: number | undefined;

    const markUnknown = () => {
      setPackageSearchTask((current) => current && current.taskId === activePackageSearchId ? { ...current, status: "UNKNOWN" } : current);
      setPackageSearchNoticeKey("packageSearchUnknown");
      loadRecentTasks();
    };

    const poll = () => {
      if (stopped) return;
      const bridge = window.CyberStudioHost;
      if (!bridge) {
        markUnknown();
        return;
      }
      try {
        const next = displayTask(parseObject<TaskSnapshot>(bridge.getTaskSnapshot(activePackageSearchId), TASK_NOT_FOUND));
        if (next.status === "NOT_FOUND" || next.scenarioId !== PACKAGE_SEARCH_SCENARIO_ID) {
          markUnknown();
          return;
        }
        setPackageSearchTask(next);
        if (next.status !== "PENDING") {
          setPackageSearchNoticeKey(packageSearchResultNotice(next));
          loadRecentTasks();
          return;
        }
        timer = window.setTimeout(poll, 900);
      } catch {
        markUnknown();
      }
    };

    timer = window.setTimeout(poll, 500);
    return () => {
      stopped = true;
      if (timer !== undefined) window.clearTimeout(timer);
    };
  }, [activePackageSearchId, loadRecentTasks]);

  const activePackageDetailsId = packageDetailsTask?.status === "PENDING" ? packageDetailsTask.taskId : null;
  useEffect(() => {
    if (!activePackageDetailsId) return;
    let stopped = false;
    let timer: number | undefined;

    const markUnknown = () => {
      setPackageDetailsTask((current) => current && current.taskId === activePackageDetailsId ? { ...current, status: "UNKNOWN" } : current);
      setPackageDetailsNoticeKey("packageDetailsUnknown");
      loadRecentTasks();
    };

    const poll = () => {
      if (stopped) return;
      const bridge = window.CyberStudioHost;
      if (!bridge) {
        markUnknown();
        return;
      }
      try {
        const next = displayTask(parseObject<TaskSnapshot>(bridge.getTaskSnapshot(activePackageDetailsId), TASK_NOT_FOUND));
        if (next.status === "NOT_FOUND" || next.scenarioId !== PACKAGE_DETAILS_SCENARIO_ID) {
          markUnknown();
          return;
        }
        setPackageDetailsTask(next);
        if (next.status !== "PENDING") {
          setPackageDetailsNoticeKey(packageDetailsResultNotice(next));
          loadRecentTasks();
          return;
        }
        timer = window.setTimeout(poll, 900);
      } catch {
        markUnknown();
      }
    };

    timer = window.setTimeout(poll, 500);
    return () => {
      stopped = true;
      if (timer !== undefined) window.clearTimeout(timer);
    };
  }, [activePackageDetailsId, loadRecentTasks]);

  const activePackageActionId = packageActionTask?.status === "PENDING" ? packageActionTask.taskId : null;
  useEffect(() => {
    if (!activePackageActionId) return;
    let stopped = false;
    let timer: number | undefined;

    const markUnknown = () => {
      setPackageActionTask((current) => current && current.taskId === activePackageActionId ? { ...current, status: "UNKNOWN" } : current);
      setPackageActionNoticeKey("packageActionTaskUnknown");
      loadRecentTasks();
    };

    const poll = () => {
      if (stopped) return;
      const bridge = window.CyberStudioHost;
      if (!bridge) {
        markUnknown();
        return;
      }
      try {
        const next = displayTask(parseObject<TaskSnapshot>(bridge.getTaskSnapshot(activePackageActionId), TASK_NOT_FOUND));
        if (next.status === "NOT_FOUND" || !PACKAGE_ACTION_SCENARIOS[next.scenarioId]) {
          markUnknown();
          return;
        }
        setPackageActionTask(next);
        if (next.status !== "PENDING") {
          setPackageActionNoticeKey(packageActionResultNotice(next));
          loadRecentTasks();
          return;
        }
        timer = window.setTimeout(poll, 900);
      } catch {
        markUnknown();
      }
    };

    timer = window.setTimeout(poll, 500);
    return () => {
      stopped = true;
      if (timer !== undefined) window.clearTimeout(timer);
    };
  }, [activePackageActionId, loadRecentTasks]);

  const activeFileActionTaskId = fileActionTask?.status === "PENDING" ? fileActionTask.taskId : null;
  useEffect(() => {
    if (!activeFileActionTaskId) return;
    let stopped = false;
    let timer: number | undefined;

    const markUnknown = () => {
      setFileActionTask((current) => current && current.taskId === activeFileActionTaskId ? { ...current, status: "UNKNOWN" } : current);
      setFileActionNoticeKey("fileActionUnknown");
      loadRecentTasks();
    };
    const poll = () => {
      if (stopped) return;
      const bridge = window.CyberStudioHost;
      if (!bridge) { markUnknown(); return; }
      try {
        const next = displayTask(parseObject<TaskSnapshot>(bridge.getTaskSnapshot(activeFileActionTaskId), TASK_NOT_FOUND));
        if (next.status === "NOT_FOUND" || !FILE_ACTION_SCENARIOS[next.scenarioId]) { markUnknown(); return; }
        setFileActionTask(next);
        if (next.status !== "PENDING") {
          setFileActionNoticeKey(fileActionTaskNotice(next));
          loadRecentTasks();
          return;
        }
        timer = window.setTimeout(poll, 900);
      } catch { markUnknown(); }
    };
    timer = window.setTimeout(poll, 500);
    return () => { stopped = true; if (timer !== undefined) window.clearTimeout(timer); };
  }, [activeFileActionTaskId, loadRecentTasks]);

  const activeScriptTaskId = scriptTask?.status === "PENDING" ? scriptTask.taskId : null;
  useEffect(() => {
    if (!activeScriptTaskId) return;
    let stopped = false;
    let timer: number | undefined;

    const markUnknown = () => {
      setScriptTask((current) => current && current.taskId === activeScriptTaskId ? { ...current, status: "UNKNOWN" } : current);
      setScriptNoticeKey("scriptRunUnknown");
      loadRecentTasks();
    };
    const poll = () => {
      if (stopped) return;
      const bridge = window.CyberStudioHost;
      if (!bridge) { markUnknown(); return; }
      try {
        const next = displayTask(parseObject<TaskSnapshot>(bridge.getTaskSnapshot(activeScriptTaskId), TASK_NOT_FOUND));
        if (next.status === "NOT_FOUND" || !SCRIPT_ACTION_SCENARIOS[next.scenarioId]) { markUnknown(); return; }
        setScriptTask(next);
        if (next.status !== "PENDING") {
          setScriptNoticeKey(scriptTaskNotice(next));
          loadRecentTasks();
          return;
        }
        timer = window.setTimeout(poll, 900);
      } catch { markUnknown(); }
    };
    timer = window.setTimeout(poll, 500);
    return () => { stopped = true; if (timer !== undefined) window.clearTimeout(timer); };
  }, [activeScriptTaskId, loadRecentTasks]);

  const requestPermission = () => {
    const bridge = window.CyberStudioHost;
    if (!bridge || !dashboard.termuxInstalled || !dashboard.runCommandPermissionDeclared) return;
    bridge.requestRunCommandPermission();
    setNoticeKey("permissionPromptNotice");
  };

  const openTermux = () => {
    const bridge = window.CyberStudioHost;
    if (!bridge) {
      setDirectStatus("HOST_UNAVAILABLE");
      return;
    }
    const result = bridge.openTermux();
    if (result === "OPEN_REQUESTED") setNoticeKey("termuxLaunchRequested");
    else if (result === "TERMUX_NOT_INSTALLED") setNoticeKey("termuxNotInstalledNotice");
    else setNoticeKey("termuxLaunchUnavailable");
  };

  const copyExternalAppsSetting = () => {
    const bridge = window.CyberStudioHost;
    if (bridge) {
      try {
        const result = bridge.copyExternalAppsSetting();
        setNoticeKey(result === "COPY_REQUESTED" ? "settingCopiedNotice" : "copySettingUnavailable");
      } catch {
        setNoticeKey("copySettingUnavailable");
      }
      return;
    }
    if (!navigator.clipboard?.writeText) {
      setNoticeKey("copySettingUnavailable");
      return;
    }
    void navigator.clipboard.writeText("allow-external-apps=true")
      .then(() => setNoticeKey("settingCopiedNotice"))
      .catch(() => setNoticeKey("copySettingUnavailable"));
  };

  const shareTaskResult = (taskId: string) => {
    const bridge = window.CyberStudioHost;
    if (!bridge) {
      setNoticeKey("shareResultUnavailable");
      return;
    }
    try {
      const result = bridge.shareTaskResult(taskId);
      setNoticeKey(result === "SHARE_REQUESTED" ? "shareResultOpenedNotice" : "shareResultUnavailable");
    } catch {
      setNoticeKey("shareResultUnavailable");
    }
  };

  const requestClearSavedHistory = () => {
    const bridge = window.CyberStudioHost;
    if (!bridge) return;
    bridge.requestClearSavedHistory();
    setNoticeKey("clearHistoryPrompt");
  };

  const pickPayloadFile = () => {
    const bridge = window.CyberStudioHost;
    if (!bridge) {
      setPayloadInspection({ status: "UNAVAILABLE" });
      return;
    }
    setPayloadInspection({ status: "PICKER_REQUESTED" });
    try {
      const result = bridge.pickPayloadFile();
      if (result === "BUSY") loadPayloadInspection();
      else if (result !== "PICKER_REQUESTED") setPayloadInspection({ status: "ERROR", errorKey: "PICKER_UNAVAILABLE" });
    } catch {
      setPayloadInspection({ status: "ERROR", errorKey: "PICKER_UNAVAILABLE" });
    }
  };

  const copyStarterTemplate = (templateId: StarterTemplateId) => {
    const bridge = window.CyberStudioHost;
    if (!bridge) {
      setStarterNoticeKey("starterHostUnavailable");
      return;
    }
    try {
      const result = bridge.copyStarterTemplate(templateId);
      setStarterNoticeKey(result === "COPY_REQUESTED" ? "starterCopied" : "starterCopyFailed");
    } catch {
      setStarterNoticeKey("starterCopyFailed");
    }
  };

  const runPackageSearch = () => {
    const bridge = window.CyberStudioHost;
    if (!bridge) {
      setPackageSearchNoticeKey("packageSearchHostUnavailable");
      return;
    }
    if (!dashboard.nativeHost || !dashboard.termuxInstalled || !dashboard.runCommandPermissionDeclared
      || !dashboard.runCommandPermissionGranted || !dashboard.runCommandServiceAvailable) {
      setPackageSearchNoticeKey("packageSearchConnectionRequired");
      return;
    }
    const query = trimPackageSearchSpaces(packageSearchQuery);
    if (!isValidPackageSearchQuery(query)) {
      setPackageSearchNoticeKey("packageSearchInvalidQuery");
      return;
    }

    setPackageSearchTask(null);
    setPackageSearchNoticeKey("packageSearchPending");
    try {
      const submission = parseObject<{ status: string; taskId?: string }>(
        bridge.searchTermuxPackages(query),
        { status: "DISPATCH_FAILED" }
      );
      if (submission.status !== "SUBMITTED" || !submission.taskId) {
        setPackageSearchNoticeKey(PACKAGE_SEARCH_SUBMISSION_KEYS[submission.status] ?? "packageSearchUnavailable");
        if (submission.taskId) {
          const saved = displayTask(parseObject<TaskSnapshot>(bridge.getTaskSnapshot(submission.taskId), TASK_NOT_FOUND));
          if (saved.scenarioId === PACKAGE_SEARCH_SCENARIO_ID) {
            setPackageSearchTask(saved);
            setPackageSearchNoticeKey(packageSearchResultNotice(saved));
          }
        }
        loadRecentTasks();
        return;
      }

      const now = Date.now();
      setPackageSearchTask({
        taskId: submission.taskId,
        scenarioId: PACKAGE_SEARCH_SCENARIO_ID,
        status: "PENDING",
        createdAtMillis: now,
        updatedAtMillis: now,
        stdout: "",
        stderr: "",
        exitCode: null,
        hasExitCode: false,
        termuxErrorCode: 0,
        termuxErrorMessage: "",
        stdoutOriginalLength: 0,
        stderrOriginalLength: 0,
        truncated: false,
      });
      loadRecentTasks();
    } catch {
      setPackageSearchNoticeKey("connectionResponseError");
    }
  };

  const inspectPackageDetails = () => {
    const bridge = window.CyberStudioHost;
    if (!bridge) {
      setPackageDetailsNoticeKey("packageDetailsHostUnavailable");
      return;
    }
    if (!dashboard.nativeHost || !connectionReady) {
      setPackageDetailsNoticeKey("packageDetailsConnectionRequired");
      return;
    }
    if (!isValidPackageName(packageDetailsName)) {
      setPackageDetailsNoticeKey("packageDetailsInvalidName");
      return;
    }

    setPackageDetailsTask(null);
    setPackageDetailsNoticeKey("packageDetailsPending");
    try {
      const submission = parseObject<{ status: string; taskId?: string }>(
        bridge.inspectTermuxPackage(packageDetailsName),
        { status: "DISPATCH_FAILED" }
      );
      if (submission.status !== "SUBMITTED" || !submission.taskId) {
        setPackageDetailsNoticeKey(PACKAGE_DETAILS_SUBMISSION_KEYS[submission.status] ?? "packageDetailsUnavailable");
        if (submission.taskId) {
          const saved = displayTask(parseObject<TaskSnapshot>(bridge.getTaskSnapshot(submission.taskId), TASK_NOT_FOUND));
          if (saved.scenarioId === PACKAGE_DETAILS_SCENARIO_ID) {
            setPackageDetailsTask(saved);
            setPackageDetailsNoticeKey(packageDetailsResultNotice(saved));
          }
        }
        loadRecentTasks();
        return;
      }

      const now = Date.now();
      setPackageDetailsTask({
        taskId: submission.taskId,
        scenarioId: PACKAGE_DETAILS_SCENARIO_ID,
        status: "PENDING",
        createdAtMillis: now,
        updatedAtMillis: now,
        stdout: "",
        stderr: "",
        exitCode: null,
        hasExitCode: false,
        termuxErrorCode: 0,
        termuxErrorMessage: "",
        stdoutOriginalLength: 0,
        stderrOriginalLength: 0,
        truncated: false,
      });
      loadRecentTasks();
    } catch {
      setPackageDetailsNoticeKey("connectionResponseError");
    }
  };

  const requestPackageAction = () => {
    const bridge = window.CyberStudioHost;
    if (!bridge) {
      setPackageActionNoticeKey("packageActionHostUnavailable");
      return;
    }
    if (!dashboard.nativeHost || !connectionReady) {
      setPackageActionNoticeKey("packageActionConnectionRequired");
      return;
    }

    let names: string[] = [];
    if (packageActionId === "package_install" || packageActionId === "package_remove") {
      const parsed = parsePackageNameList(packageActionNames);
      if (!parsed) {
        setPackageActionNoticeKey("packageActionInvalidList");
        return;
      }
      names = parsed;
    }

    setPackageActionTask(null);
    setPackageActionNoticeKey("packageActionConfirmationPending");
    try {
      const result = bridge.requestPackageAction(packageActionId, JSON.stringify(names));
      if (result === "CONFIRMATION_PENDING") {
        setNativePackageActionState({ status: result, scenarioId: packageActionId });
        loadNativePackageActionState();
        return;
      }
      if (result === "BUSY") {
        setPackageActionNoticeKey("packageActionConfirmationBusy");
        loadNativePackageActionState();
        return;
      }
      setPackageActionNoticeKey(PACKAGE_ACTION_SUBMISSION_KEYS[result] ?? "packageActionUnavailable");
      loadNativePackageActionState();
    } catch {
      setPackageActionNoticeKey("connectionResponseError");
    }
  };

  const chooseTermuxDestination = () => {
    const bridge = window.CyberStudioHost;
    if (!bridge) {
      setTermuxDestination({ status: "UNAVAILABLE" });
      return;
    }
    try {
      const result = bridge.chooseTermuxDestination();
      if (result === "BUSY") setFileActionNoticeKey("fileActionBusy");
      loadTermuxDestination();
    } catch {
      setTermuxDestination({ status: "UNAVAILABLE" });
    }
  };

  const forgetTermuxDestination = () => {
    const bridge = window.CyberStudioHost;
    if (!bridge) return;
    try {
      const result = bridge.forgetTermuxDestination();
      if (result === "CLEARED") {
        setTermuxDestination(EMPTY_DESTINATION_STATE);
        setFileActionNoticeKey(null);
      } else setFileActionNoticeKey("fileActionBusy");
    } catch {
      setFileActionNoticeKey("fileDestinationUnavailable");
    }
  };

  const requestTermuxTextFileWrite = () => {
    const bridge = window.CyberStudioHost;
    if (!bridge) {
      setFileActionNoticeKey("fileActionHostUnavailable");
      return;
    }
    if (!termuxDestination.canCreate) {
      setFileActionNoticeKey("fileDestinationNotSelected");
      return;
    }
    setFileActionTask(null);
    setFileActionNoticeKey("fileActionConfirmationPending");
    try {
      const result = bridge.requestTermuxTextFileWrite(fileName, fileContent);
      if (result === "CONFIRMATION_PENDING") {
        loadNativeFileActionState();
        return;
      }
      const responseKeys: Record<string, TranslationKey> = {
        BUSY: "fileActionBusy",
        DESTINATION_REQUIRED: "fileDestinationNotSelected",
        INVALID_FILE_REQUEST: "fileWriteInvalidInput",
      };
      setFileActionNoticeKey(responseKeys[result] ?? "fileActionUnavailable");
    } catch {
      setFileActionNoticeKey("fileActionUnavailable");
    }
  };

  const requestStarterProjectCreate = () => {
    const bridge = window.CyberStudioHost;
    if (!bridge) {
      setFileActionNoticeKey("fileActionHostUnavailable");
      return;
    }
    if (!termuxDestination.canCreate) {
      setFileActionNoticeKey("fileDestinationNotSelected");
      return;
    }
    setFileActionTask(null);
    setFileActionNoticeKey("fileActionConfirmationPending");
    try {
      const result = bridge.requestStarterProjectCreate(projectName, selectedStarterTemplateId);
      if (result === "CONFIRMATION_PENDING") {
        loadNativeFileActionState();
        return;
      }
      const responseKeys: Record<string, TranslationKey> = {
        BUSY: "fileActionBusy",
        DESTINATION_REQUIRED: "fileDestinationNotSelected",
        INVALID_PROJECT_REQUEST: "projectCreateInvalidInput",
      };
      setFileActionNoticeKey(responseKeys[result] ?? "fileActionUnavailable");
    } catch {
      setFileActionNoticeKey("fileActionUnavailable");
    }
  };

  const pickTermuxScript = () => {
    const bridge = window.CyberStudioHost;
    if (!bridge) {
      setSelectedTermuxScript({ status: "UNAVAILABLE" });
      return;
    }
    try {
      const result = bridge.pickTermuxScript();
      if (result === "BUSY") setScriptNoticeKey("scriptActionBusy");
      else if (result === "PICKER_REQUESTED") setSelectedTermuxScript({ ...selectedTermuxScript, status: "PICKER_REQUESTED" });
      loadSelectedTermuxScript();
    } catch {
      setSelectedTermuxScript({ status: "UNAVAILABLE" });
    }
  };

  const requestRunSelectedTermuxScript = () => {
    const bridge = window.CyberStudioHost;
    if (!bridge) {
      setScriptNoticeKey("scriptHostUnavailable");
      return;
    }
    if (!connectionReady) {
      setScriptNoticeKey("scriptRunConnectionRequired");
      return;
    }
    if (selectedTermuxScript.status !== "READY") {
      setScriptNoticeKey("scriptSelectFirst");
      return;
    }
    setScriptTask(null);
    setScriptNoticeKey("scriptRunConfirmationPending");
    try {
      const result = bridge.requestRunSelectedTermuxScript();
      if (result === "CONFIRMATION_PENDING") {
        loadNativeScriptRunState();
        return;
      }
      const responseKeys: Record<string, TranslationKey> = {
        BUSY: "scriptActionBusy",
        SCRIPT_REQUIRED: "scriptSelectFirst",
        INVALID_SCRIPT: "scriptUnsupportedType",
      };
      setScriptNoticeKey(responseKeys[result] ?? "scriptRunUnavailable");
    } catch {
      setScriptNoticeKey("scriptRunUnavailable");
    }
  };

  const runConnectionCheck = () => {
    setNoticeKey(null);
    setTask(null);
    setDirectStatus(null);
    const bridge = window.CyberStudioHost;
    if (!bridge) {
      setDirectStatus("HOST_UNAVAILABLE");
      return;
    }
    if (!dashboard.termuxInstalled) {
      setDirectStatus("TERMUX_NOT_INSTALLED");
      return;
    }
    if (!dashboard.runCommandPermissionDeclared) {
      setDirectStatus("PERMISSION_UNAVAILABLE");
      return;
    }
    if (!dashboard.runCommandPermissionGranted) {
      setDirectStatus("PERMISSION_REQUIRED");
      return;
    }
    if (!dashboard.runCommandServiceAvailable) {
      setDirectStatus("SERVICE_UNAVAILABLE");
      return;
    }
    try {
      const submission = parseObject<{ status: string; taskId?: string }>(bridge.submitConnectionCheck(), { status: "DISPATCH_FAILED" });
      if (submission.status !== "SUBMITTED" || !submission.taskId) {
        setDirectStatus(submission.status || "DISPATCH_FAILED");
        return;
      }
      setNoticeKey("requestSubmitted");
      loadTask(submission.taskId);
    } catch {
      setDirectStatus("DISPATCH_FAILED");
      setNoticeKey("connectionResponseError");
    }
  };

  const refreshTask = () => {
    if (task?.taskId) loadTask(task.taskId);
    else loadTask();
  };

  const termuxInstalled = dashboard.termuxInstalled === true;
  const permissionDeclared = dashboard.runCommandPermissionDeclared === true;
  const permissionGranted = dashboard.runCommandPermissionGranted === true;
  const serviceAvailable = dashboard.runCommandServiceAvailable === true;
  const termuxTone = !dashboard.nativeHost ? "muted" : termuxInstalled ? "good" : "warn";
  const commandAccessTone = !dashboard.nativeHost
    ? "muted"
    : !termuxInstalled || !permissionDeclared || !permissionGranted || !serviceAvailable ? "warn" : "good";
  const commandAccessKey: TranslationKey = !dashboard.nativeHost
    ? "unknown"
    : !termuxInstalled
      ? "termuxRequired"
      : !permissionDeclared
        ? "permissionNotDeclared"
        : !permissionGranted
          ? "notGranted"
          : serviceAvailable ? "granted" : "serviceUnavailable";
  const commandPillKey: TranslationKey = !dashboard.nativeHost
    ? "unavailable"
    : !termuxInstalled
      ? "termuxMissing"
      : !permissionDeclared ? "unavailable" : !permissionGranted || !serviceAvailable ? "actionNeeded" : "granted";

  const shownStatus = directStatus ?? task?.status ?? "NOT_RUN";
  const statusKey = STATUS_LABEL_KEYS[shownStatus] ?? "statusUnknown";
  const messageKey: TranslationKey = directStatus === "HOST_UNAVAILABLE"
    ? "connectionNoHost"
    : directStatus === "TERMUX_NOT_INSTALLED"
      ? "connectionTermuxMissing"
      : directStatus === "PERMISSION_UNAVAILABLE"
        ? "connectionPermissionUnavailable"
        : directStatus === "PERMISSION_REQUIRED"
          ? "connectionNeedsPermission"
          : directStatus === "SERVICE_UNAVAILABLE"
            ? "connectionServiceMissing"
            : directStatus === "DISPATCH_FAILED"
            ? "connectionDispatchFailed"
            : task?.status === "PENDING"
              ? "connectionPending"
              : task?.status === "SUCCEEDED"
                ? "connectionSucceeded"
                : task?.status === "COMMAND_FAILED"
                  ? "connectionCommandFailed"
                  : task?.status === "TERMUX_ERROR"
                    ? isExternalAppsPolicyError(task.termuxErrorMessage)
                      ? "connectionExternalAppsDisabled"
                      : "connectionTermuxError"
                    : task?.status === "INVALID_RESULT"
                      ? "connectionInvalidResult"
                      : task?.status === "UNKNOWN"
                        ? "connectionUnknown"
                        : "connectionNotRun";
  const connectionReady = dashboard.nativeHost && termuxInstalled && permissionDeclared && permissionGranted && serviceAvailable;
  const isPending = shownStatus === "PENDING";
  const shareableTaskId = task && ["SUCCEEDED", "COMMAND_FAILED", "TERMUX_ERROR", "INVALID_RESULT", "DISPATCH_FAILED"].includes(task.status)
    ? task.taskId
    : null;
  const payloadFormatKey = PAYLOAD_FORMAT_KEYS[payloadInspection.detectedFormat ?? "unknown"] ?? "payloadFormatUnknown";
  const payloadNoticeKey: TranslationKey | null = !dashboard.nativeHost
    ? "payloadHostUnavailable"
    : payloadInspection.status === "NOT_RUN"
      ? "payloadNoFile"
      : payloadInspection.status === "PICKER_REQUESTED"
      ? "payloadPickerOpening"
      : payloadInspection.status === "PROCESSING"
        ? "payloadAnalyzing"
        : payloadInspection.status === "CANCELLED"
          ? "payloadCancelled"
          : payloadInspection.status === "UNAVAILABLE"
            ? "payloadHostUnavailable"
            : payloadInspection.status === "ERROR"
              ? payloadInspection.errorKey === "PICKER_UNAVAILABLE" ? "payloadPickerUnavailable" : "payloadFileReadError"
              : null;
  const payloadBusy = payloadInspection.status === "PICKER_REQUESTED" || payloadInspection.status === "PROCESSING";
  const payloadSizeText = payloadInspection.reportedSize !== undefined && payloadInspection.reportedSize >= 0
    ? formatFileSize(payloadInspection.reportedSize, language)
    : payloadInspection.limitReached
      ? `${t.payloadAtLeast} ${formatFileSize(payloadInspection.bytesRead ?? 0, language)}`
      : t.payloadUnknownSize;
  const selectedStarterTemplate = STARTER_TEMPLATES.find((template) => template.id === selectedStarterTemplateId) ?? STARTER_TEMPLATES[0];
  const packageSearchBusy = packageSearchTask?.status === "PENDING";
  const packageSearchDisplayNoticeKey = packageSearchNoticeKey
    ?? (packageSearchTask ? packageSearchResultNotice(packageSearchTask) : null);
  const packageDetailsBusy = packageDetailsTask?.status === "PENDING";
  const packageDetailsDisplayNoticeKey = packageDetailsNoticeKey
    ?? (packageDetailsTask ? packageDetailsResultNotice(packageDetailsTask) : null);
  const packageActionBusy = nativePackageActionState.status === "CONFIRMATION_PENDING"
    || packageActionTask?.status === "PENDING";
  const packageActionDisplayNoticeKey = packageActionTask
    ? packageActionResultNotice(packageActionTask)
    : packageActionNoticeKey ?? packageActionNativeStateNotice(nativePackageActionState);
  const fileActionBusy = nativeFileActionState.status === "CONFIRMATION_PENDING"
    || nativeFileActionState.status === "PENDING"
    || termuxDestination.status === "PICKER_REQUESTED"
    || termuxDestination.pickerPending === true
    || fileActionTask?.status === "PENDING";
  const fileActionDisplayNoticeKey = fileActionTask
    ? fileActionTaskNotice(fileActionTask)
    : fileActionNoticeKey ?? fileActionNativeStateNotice(nativeFileActionState);
  const destinationNoticeKey = termuxDestinationNotice(termuxDestination);
  const selectedScriptNoticeKey = selectedScriptNotice(selectedTermuxScript);
  const scriptRunBusy = nativeScriptRunState.status === "CONFIRMATION_PENDING"
    || nativeScriptRunState.status === "PENDING"
    || scriptTask?.status === "PENDING";
  const scriptRunDisplayNoticeKey = scriptTask
    ? scriptTaskNotice(scriptTask)
    : scriptNoticeKey ?? scriptRunNativeStateNotice(nativeScriptRunState);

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
              <button className="button button--primary" onClick={openTermux}>
                <Glyph kind="terminal" />{t.openTermux}
              </button>
              <button className="button button--secondary" onClick={refreshDashboard}>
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
            <div className="metric-row"><span className="metric-icon"><Glyph kind="shield" /></span><div className="metric-value metric-value--small">{t[commandAccessKey]}</div></div>
            <div className="card-bottom"><span>{dashboard.nativeHost && termuxInstalled ? (serviceAvailable ? t.serviceAvailable : t.serviceUnavailable) : t.permissionStateOnly}</span><StatusPill tone={commandAccessTone}>{t[commandPillKey]}</StatusPill></div>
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
                description={dashboard.nativeHost && termuxInstalled && dashboard.runCommandPermissionDeclared === false ? t.connectionPermissionUnavailable : t.reviewPermissionDescription}
                state={!dashboard.nativeHost || !termuxInstalled || dashboard.runCommandPermissionDeclared === null ? "unknown" : !permissionDeclared ? "unknown" : permissionGranted ? "done" : "pending"}
              />
              <SetupStep
                t={t}
                number="03"
                title={t.enableExternalAppsTitle}
                description={<>{t.externalAppsLead}<code>allow-external-apps=true</code>{t.externalAppsIn}<code>~/.termux/termux.properties</code>{t.externalAppsTail} <button type="button" className="inline-copy-button" onClick={copyExternalAppsSetting}>{t.copyExternalAppsSetting}</button></>}
                state="manual"
              />
            </div>
            <div className="setup-footer">
              <div className="setup-footnote"><span className="tiny-lock"><Glyph kind="shield" /></span><span>{t.permissionFootnote}</span></div>
              <button className="button button--secondary" onClick={requestPermission} disabled={!dashboard.nativeHost || !termuxInstalled || !permissionDeclared || permissionGranted}>
                {t.requestPermission}<Glyph kind="arrow" />
              </button>
            </div>
            {noticeKey && !["shareResultOpenedNotice", "shareResultUnavailable", "clearHistoryPrompt"].includes(noticeKey) && (
              <p className="inline-notice" role="status">{t[noticeKey]}</p>
            )}
          </article>

          <article className="panel connection-panel">
            <div className="section-heading">
              <div><div className="eyebrow eyebrow--small">{t.connectionEyebrow}</div><h2>{t.connectionCheck}</h2></div>
              <span className="placeholder-icon"><Glyph kind="spark" /></span>
            </div>
            <p className="section-intro">{t.connectionDescription}</p>
            <div className={`result-box result-box--${resultTone(shownStatus)}`} role="status">
              <div className="result-indicator"><span /></div>
              <div>
                <span className="result-kicker">{t.resultLabel} · {t[statusKey]}</span>
                <p>{t[messageKey]}</p>
                {task?.termuxErrorMessage && <p className="task-error-text">{t.termuxErrorMessageLabel} {task.termuxErrorMessage}</p>}
              </div>
            </div>
            {task && (task.stdout || task.stderr || task.hasExitCode || task.status === "TERMUX_ERROR") && (
              <div className="task-result-details">
                {task.stdout && <div className="task-output-block"><span>{t.stdoutLabel}</span><pre className="task-output">{task.stdout}</pre></div>}
                {task.stderr && <div className="task-output-block"><span>{t.stderrLabel}</span><pre className="task-output task-output--error">{task.stderr}</pre></div>}
                {task.hasExitCode && <p className="task-meta">{t.exitCodeLabel} <strong>{task.exitCode}</strong></p>}
                {task.status === "TERMUX_ERROR" && <p className="task-meta">{t.termuxErrorCodeLabel} <strong>{task.termuxErrorCode}</strong></p>}
                {task.truncated && <p className="task-truncated">{t.truncatedOutputNotice}</p>}
              </div>
            )}
            {task?.status === "UNKNOWN" && <p className="inline-notice">{t.waitingNote}</p>}
            <div className="connection-actions">
              <button className="button button--outline" onClick={runConnectionCheck} disabled={!connectionReady || isPending}>
                {t.checkConnection}<Glyph kind="arrow" />
              </button>
              {shareableTaskId && (
                <div className="connection-secondary-actions">
                  <button className="button button--secondary" onClick={refreshTask}>{t.refreshResult}<Glyph kind="refresh" /></button>
                  <button className="button button--secondary" onClick={() => shareTaskResult(shareableTaskId)}>{t.shareResult}</button>
                </div>
              )}
            </div>
            {(noticeKey === "shareResultOpenedNotice" || noticeKey === "shareResultUnavailable") && (
              <p className="inline-notice" role="status">{t[noticeKey]}</p>
            )}
            <section className="task-history" aria-label={t.recentTasksHeading}>
              <div className="task-history-header">
                <h3>{t.recentTasksHeading}</h3>
                <div className="task-history-controls">
                  <span>{recentTasks.length}</span>
                  <button
                    type="button"
                    className="task-history-clear"
                    onClick={requestClearSavedHistory}
                    disabled={!recentTasks.length || recentTasks.some((item) => item.status === "PENDING")}
                  >{t.clearHistory}</button>
                </div>
              </div>
              {noticeKey === "clearHistoryPrompt" && <p className="inline-notice" role="status">{t[noticeKey]}</p>}
              {recentTasks.length === 0 ? (
                <p className="task-history-empty">{t.recentTasksEmpty}</p>
              ) : (
                <ul className="task-history-list">
                  {recentTasks.map((saved) => {
                    const savedStatusKey = STATUS_LABEL_KEYS[saved.status] ?? "statusUnknown";
                    const timestamp = formatTaskTime(saved.createdAtMillis, language);
                    return (
                      <li key={saved.taskId} className={saved.taskId === task?.taskId || saved.taskId === packageSearchTask?.taskId || saved.taskId === packageDetailsTask?.taskId || saved.taskId === packageActionTask?.taskId || saved.taskId === fileActionTask?.taskId || saved.taskId === scriptTask?.taskId ? "is-current" : undefined}>
                        <button
                          className="task-history-item"
                          onClick={() => loadTask(saved.taskId)}
                          aria-label={`${t.openSavedTask} ${t[savedStatusKey]} ${timestamp}`}
                        >
                          <span className={`task-history-dot task-history-dot--${resultTone(saved.status)}`} />
                          <span className="task-history-status">{t[savedStatusKey]}</span>
                          <span className="task-history-type" title={saved.actionSummary || undefined}>{savedTaskTitle(saved, t)}</span>
                          <time>{timestamp}</time>
                          <span className="task-history-action">{t.openSavedTask}</span>
                        </button>
                      </li>
                    );
                  })}
                </ul>
              )}
            </section>
            <div className="no-execution"><span className="no-execution-line" /><span>{task ? task.status === "DISPATCH_FAILED" ? t.requestNotDispatched : t.requestSubmitted : directStatus === "DISPATCH_FAILED" ? t.requestNotDispatched : t.noCommandSent}</span><span className="no-execution-line" /></div>
          </article>
        </section>

        <section className="panel payload-panel" aria-labelledby="payload-inspector-title">
          <div className="section-heading">
            <div><div className="eyebrow eyebrow--small">{t.payloadEyebrow}</div><h2 id="payload-inspector-title">{t.payloadTitle}</h2></div>
            <span className="placeholder-icon"><Glyph kind="shield" /></span>
          </div>
          <p className="section-intro">{t.payloadDescription}</p>
          <div className="payload-controls">
            <button className="button button--secondary" onClick={pickPayloadFile} disabled={!dashboard.nativeHost || payloadBusy}>
              {t.payloadPickFile}<Glyph kind="arrow" />
            </button>
            {payloadNoticeKey && <p className={`payload-status payload-status--${payloadBusy ? "pending" : "muted"}`} role="status">{t[payloadNoticeKey]}</p>}
          </div>
          {payloadInspection.status === "READY" && (
            <div className="payload-results">
              <div className="payload-facts">
                <div className="payload-fact"><span>{t.payloadFileName}</span><strong>{payloadInspection.displayName || "—"}</strong></div>
                <div className="payload-fact"><span>{t.payloadReportedSize}</span><strong>{payloadSizeText}</strong></div>
                <div className="payload-fact"><span>{t.payloadReadBytes}</span><strong>{formatFileSize(payloadInspection.bytesRead ?? 0, language)}</strong></div>
                <div className="payload-fact"><span>{t.payloadMimeType}</span><strong>{payloadInspection.declaredMimeType || "—"}</strong></div>
                <div className="payload-fact"><span>{t.payloadDetectedFormat}</span><strong>{t[payloadFormatKey]}</strong></div>
              </div>
              <div className="payload-checksums">
                <div><span>{t.payloadSha256}</span><code>{payloadInspection.hashComplete ? payloadInspection.sha256 || "—" : t.payloadHashNotComputed}</code></div>
                <div><span>{t.payloadCrc32}</span><code>{payloadInspection.hashComplete ? payloadInspection.crc32 || "—" : t.payloadHashNotComputed}</code></div>
              </div>
              <div className="payload-header"><span>{t.payloadHeaderHex}</span><pre>{payloadInspection.headerHex || "—"}</pre></div>
              {payloadInspection.limitReached && <p className="payload-limit-notice">{t.payloadLimitNotice}</p>}
            </div>
          )}
          <p className="payload-privacy-note">{t.payloadFileScope}</p>
        </section>

        <section className="panel build-hub-panel" aria-labelledby="build-hub-title">
          <div className="section-heading">
            <div><div className="eyebrow eyebrow--small">{t.buildHubEyebrow}</div><h2 id="build-hub-title">{t.buildHubTitle}</h2></div>
            <span className="placeholder-icon"><Glyph kind="terminal" /></span>
          </div>
          <p className="section-intro">{t.buildHubDescription}</p>
          <div className="starter-template-options" role="group" aria-label={t.starterTemplateChoices}>
            {STARTER_TEMPLATES.map((template) => (
              <button
                type="button"
                key={template.id}
                className={`starter-template-option${template.id === selectedStarterTemplateId ? " is-selected" : ""}`}
                aria-pressed={template.id === selectedStarterTemplateId}
                onClick={() => { setSelectedStarterTemplateId(template.id); setStarterNoticeKey(null); }}
              >
                <strong>{t[template.titleKey]}</strong>
                <span>{t[template.descriptionKey]}</span>
                <code>{template.fileName}</code>
              </button>
            ))}
          </div>
          <div className="starter-template-preview">
            <div className="starter-template-preview-head">
              <div><span>{t.starterPreviewLabel}</span><code>{selectedStarterTemplate.fileName}</code></div>
              <button className="button button--secondary" type="button" onClick={() => copyStarterTemplate(selectedStarterTemplate.id)} disabled={!dashboard.nativeHost}>
                {t.starterCopyButton}
              </button>
            </div>
            <pre><code>{selectedStarterTemplate.content}</code></pre>
          </div>
          <p className="payload-privacy-note">{t.starterCopyNote}</p>
          {!dashboard.nativeHost && <p className="inline-notice" role="status">{t.starterHostUnavailable}</p>}
          {starterNoticeKey && <p className="inline-notice" role="status">{t[starterNoticeKey]}</p>}

          <div className="build-hub-divider" />
          <section className="termux-file-tools" aria-labelledby="termux-file-tools-title">
            <div className="package-search-heading">
              <div><div className="eyebrow eyebrow--small">{t.fileToolsEyebrow}</div><h3 id="termux-file-tools-title">{t.fileToolsTitle}</h3></div>
            </div>
            <p className="section-intro">{t.fileToolsDescription}</p>
            <div className="file-destination-card">
              <div className="file-destination-copy">
                <span>{t.fileDestinationLabel}</span>
                <strong>{termuxDestination.displayName || t.fileDestinationNotSelected}</strong>
                <small>{t[destinationNoticeKey]}</small>
              </div>
              <div className="file-destination-actions">
                <button type="button" className="button button--secondary" onClick={chooseTermuxDestination} disabled={!dashboard.nativeHost || fileActionBusy}>
                  {termuxDestination.canCreate ? t.fileDestinationChange : t.fileDestinationChoose}<Glyph kind="arrow" />
                </button>
                {termuxDestination.canCreate && (
                  <button type="button" className="button button--quiet" onClick={forgetTermuxDestination} disabled={fileActionBusy}>
                    {t.fileDestinationForget}
                  </button>
                )}
              </div>
            </div>
            <form className="file-write-form" onSubmit={(event) => { event.preventDefault(); requestTermuxTextFileWrite(); }}>
              <label className="package-search-field">
                <span>{t.fileWriteNameLabel}</span>
                <input type="text" value={fileName} maxLength={96} autoComplete="off" spellCheck={false} disabled={fileActionBusy}
                  onChange={(event) => { setFileName(event.target.value); setFileActionNoticeKey(null); }} />
              </label>
              <label className="package-search-field file-content-field">
                <span>{t.fileWriteContentLabel}</span>
                <textarea value={fileContent} maxLength={32768} rows={7} spellCheck={false} disabled={fileActionBusy}
                  placeholder={t.fileWriteContentPlaceholder}
                  onChange={(event) => { setFileContent(event.target.value); setFileActionNoticeKey(null); }} />
              </label>
              <button type="submit" className="button button--secondary" disabled={!dashboard.nativeHost || !termuxDestination.canCreate || fileActionBusy}>
                {t.fileWriteButton}<Glyph kind="arrow" />
              </button>
            </form>
            <p className="file-safety-note">{t.fileWriteSafetyNote}</p>
            <form className="project-create-form" onSubmit={(event) => { event.preventDefault(); requestStarterProjectCreate(); }}>
              <label className="package-search-field">
                <span>{t.projectCreateNameLabel}</span>
                <input type="text" value={projectName} maxLength={96} autoComplete="off" spellCheck={false} disabled={fileActionBusy}
                  onChange={(event) => { setProjectName(event.target.value); setFileActionNoticeKey(null); }} />
              </label>
              <div className="project-template-summary">
                <span>{t.projectTemplateLabel}</span>
                <strong>{t[selectedStarterTemplate.titleKey]}</strong>
                <code>{selectedStarterTemplate.fileName}</code> · <code>{t.projectReadmeFileName}</code>
              </div>
              <button type="submit" className="button button--secondary" disabled={!dashboard.nativeHost || !termuxDestination.canCreate || fileActionBusy}>
                {t.projectCreateButton}<Glyph kind="arrow" />
              </button>
            </form>
            {fileActionDisplayNoticeKey && <p className={`payload-status payload-status--${fileActionBusy ? "pending" : "muted"}`} role="status">{t[fileActionDisplayNoticeKey]}</p>}
            {nativeFileActionState.summary && nativeFileActionState.status === "CONFIRMATION_PENDING" && (
              <p className="package-action-summary"><span>{t.fileActionPendingSummary}</span> {nativeFileActionState.summary}</p>
            )}
            {nativeFileActionState.documentName && nativeFileActionState.status === "SUCCEEDED" && (
              <p className="file-created-name">{t.fileCreatedName} <strong>{nativeFileActionState.documentName}</strong></p>
            )}
            {fileActionTask && fileActionTask.status !== "PENDING" && (
              <div className="package-search-results">
                {fileActionTask.actionSummary && <p className="task-meta"><strong>{fileActionTask.actionSummary}</strong></p>}
                {fileActionTask.stdout && <pre className="package-search-output">{fileActionTask.stdout}</pre>}
                {fileActionTask.stderr && <pre className="package-search-output package-search-output--error">{fileActionTask.stderr}</pre>}
              </div>
            )}
          </section>

          <div className="build-hub-divider" />
          <section className="script-run-panel" aria-labelledby="script-run-title">
            <div className="package-search-heading">
              <div><div className="eyebrow eyebrow--small">{t.scriptRunEyebrow}</div><h3 id="script-run-title">{t.scriptRunTitle}</h3></div>
            </div>
            <p className="section-intro">{t.scriptRunDescription}</p>
            <div className="script-controls">
              <button type="button" className="button button--secondary" onClick={pickTermuxScript} disabled={!dashboard.nativeHost || scriptRunBusy}>
                {t.scriptPickButton}<Glyph kind="arrow" />
              </button>
              <p className={`payload-status payload-status--${selectedTermuxScript.status === "PROCESSING" || selectedTermuxScript.status === "PICKER_REQUESTED" ? "pending" : "muted"}`} role="status">
                {t[selectedScriptNoticeKey]}
              </p>
            </div>
            {selectedTermuxScript.status === "READY" && (
              <div className="script-selected-details">
                <div className="script-facts">
                  <div><span>{t.scriptSelectedFile}</span><strong>{selectedTermuxScript.displayName}</strong></div>
                  <div><span>{t.scriptInterpreterLabel}</span><strong>{selectedTermuxScript.interpreter === "python" ? t.scriptRunPythonTitle : t.scriptRunNodeTitle}</strong></div>
                  <div><span>{t.scriptSizeLabel}</span><strong>{formatFileSize(selectedTermuxScript.byteLength ?? 0, language)}</strong></div>
                  <div><span>{t.scriptShaLabel}</span><code>{selectedTermuxScript.sha256}</code></div>
                </div>
                <div className="script-preview">
                  <span>{t.scriptPreviewLabel}</span>
                  <pre>{selectedTermuxScript.preview || ""}</pre>
                </div>
                {selectedTermuxScript.previewTruncated && <p className="payload-limit-notice">{t.scriptPreviewTruncated}</p>}
              </div>
            )}
            <button type="button" className="button button--danger" onClick={requestRunSelectedTermuxScript}
              disabled={!dashboard.nativeHost || !connectionReady || selectedTermuxScript.status !== "READY" || scriptRunBusy}>
              {scriptRunBusy ? t.scriptRunWaitingButton : t.scriptRunButton}<Glyph kind="arrow" />
            </button>
            {dashboard.nativeHost && !connectionReady && <p className="inline-notice" role="status">{t.scriptRunConnectionRequired}</p>}
            {scriptRunDisplayNoticeKey && <p className={`payload-status payload-status--${scriptRunBusy ? "pending" : "muted"}`} role="status">{t[scriptRunDisplayNoticeKey]}</p>}
            {nativeScriptRunState.summary && nativeScriptRunState.status === "CONFIRMATION_PENDING" && (
              <p className="package-action-summary"><span>{t.scriptRunPendingSummary}</span> {nativeScriptRunState.summary}</p>
            )}
            {scriptTask && scriptTask.status !== "PENDING" && (
              <div className="package-search-results">
                {scriptTask.actionSummary && <p className="task-meta"><strong>{scriptTask.actionSummary}</strong></p>}
                {scriptTask.stdout && <pre className="package-search-output">{scriptTask.stdout}</pre>}
                {scriptTask.stderr && <pre className="package-search-output package-search-output--error">{scriptTask.stderr}</pre>}
                {scriptTask.termuxErrorMessage && <p className="task-error-text">{t.termuxErrorMessageLabel} {scriptTask.termuxErrorMessage}</p>}
                {scriptTask.hasExitCode && <p className="task-meta">{t.exitCodeLabel} <strong>{scriptTask.exitCode}</strong></p>}
                {scriptTask.truncated && <p className="payload-limit-notice">{t.scriptRunTruncated}</p>}
              </div>
            )}
          </section>

          <div className="build-hub-divider" />
          <section className="package-search-panel" aria-labelledby="package-search-title">
            <div className="package-search-heading">
              <div><div className="eyebrow eyebrow--small">{t.packageSearchEyebrow}</div><h3 id="package-search-title">{t.packageSearchTitle}</h3></div>
            </div>
            <p className="section-intro">{t.packageSearchDescription}</p>
            <form className="package-search-form" onSubmit={(event) => { event.preventDefault(); runPackageSearch(); }}>
              <label className="package-search-field">
                <span>{t.packageSearchInputLabel}</span>
                <input
                  type="search"
                  value={packageSearchQuery}
                  maxLength={64}
                  autoComplete="off"
                  autoCapitalize="none"
                  spellCheck={false}
                  disabled={packageSearchBusy}
                  placeholder={t.packageSearchPlaceholder}
                  onChange={(event) => {
                    setPackageSearchQuery(event.target.value);
                    setPackageSearchNoticeKey(null);
                    setPackageSearchTask((current) => current?.status === "PENDING" ? current : null);
                  }}
                />
              </label>
              <button className="button button--secondary" type="submit" disabled={!dashboard.nativeHost || !connectionReady || packageSearchBusy}>
                {t.packageSearchButton}<Glyph kind="arrow" />
              </button>
            </form>
            {!dashboard.nativeHost && <p className="inline-notice" role="status">{t.packageSearchHostUnavailable}</p>}
            {dashboard.nativeHost && !connectionReady && <p className="inline-notice" role="status">{t.packageSearchConnectionRequired}</p>}
            {packageSearchDisplayNoticeKey && <p className={`payload-status payload-status--${packageSearchBusy ? "pending" : "muted"}`} role="status">{t[packageSearchDisplayNoticeKey]}</p>}
            {packageSearchTask && packageSearchTask.status !== "PENDING" && (
              <div className="package-search-results">
                {packageSearchTask.stdout && <pre className="package-search-output">{packageSearchTask.stdout}</pre>}
                {packageSearchTask.stderr && <pre className="package-search-output package-search-output--error">{packageSearchTask.stderr}</pre>}
                {packageSearchTask.termuxErrorMessage && <p className="task-error-text">{t.termuxErrorMessageLabel} {packageSearchTask.termuxErrorMessage}</p>}
                {packageSearchTask.hasExitCode && <p className="task-meta">{t.exitCodeLabel} <strong>{packageSearchTask.exitCode}</strong></p>}
                {packageSearchTask.truncated && <p className="payload-limit-notice">{t.packageSearchTruncated}</p>}
              </div>
            )}

            <div className="build-hub-divider" />
            <section className="package-details-panel" aria-labelledby="package-details-title">
              <div className="package-search-heading">
                <div><div className="eyebrow eyebrow--small">{t.packageDetailsEyebrow}</div><h3 id="package-details-title">{t.packageDetailsTitle}</h3></div>
              </div>
              <p className="section-intro">{t.packageDetailsDescription}</p>
              <form className="package-search-form" onSubmit={(event) => { event.preventDefault(); inspectPackageDetails(); }}>
                <label className="package-search-field">
                  <span>{t.packageDetailsInputLabel}</span>
                  <input
                    type="text"
                    value={packageDetailsName}
                    maxLength={64}
                    autoComplete="off"
                    autoCapitalize="none"
                    spellCheck={false}
                    disabled={packageDetailsBusy}
                    placeholder={t.packageDetailsPlaceholder}
                    onChange={(event) => {
                      setPackageDetailsName(event.target.value);
                      setPackageDetailsNoticeKey(null);
                      setPackageDetailsTask((current) => current?.status === "PENDING" ? current : null);
                    }}
                  />
                </label>
                <button className="button button--secondary" type="submit" disabled={!dashboard.nativeHost || !connectionReady || packageDetailsBusy}>
                  {t.packageDetailsButton}<Glyph kind="arrow" />
                </button>
              </form>
              {!dashboard.nativeHost && <p className="inline-notice" role="status">{t.packageDetailsHostUnavailable}</p>}
              {dashboard.nativeHost && !connectionReady && <p className="inline-notice" role="status">{t.packageDetailsConnectionRequired}</p>}
              {packageDetailsDisplayNoticeKey && <p className={`payload-status payload-status--${packageDetailsBusy ? "pending" : "muted"}`} role="status">{t[packageDetailsDisplayNoticeKey]}</p>}
              {packageDetailsTask && packageDetailsTask.status !== "PENDING" && (
                <div className="package-search-results">
                  {packageDetailsTask.stdout && <pre className="package-search-output">{packageDetailsTask.stdout}</pre>}
                  {packageDetailsTask.stderr && <pre className="package-search-output package-search-output--error">{packageDetailsTask.stderr}</pre>}
                  {packageDetailsTask.termuxErrorMessage && <p className="task-error-text">{t.termuxErrorMessageLabel} {packageDetailsTask.termuxErrorMessage}</p>}
                  {packageDetailsTask.hasExitCode && <p className="task-meta">{t.exitCodeLabel} <strong>{packageDetailsTask.exitCode}</strong></p>}
                  {packageDetailsTask.truncated && <p className="payload-limit-notice">{t.packageDetailsTruncated}</p>}
                </div>
              )}
            </section>

            <div className="build-hub-divider" />
            <section className="package-action-panel" aria-labelledby="package-action-title">
              <div className="package-search-heading">
                <div><div className="eyebrow eyebrow--small">{t.packageActionEyebrow}</div><h3 id="package-action-title">{t.packageActionTitle}</h3></div>
              </div>
              <p className="section-intro">{t.packageActionDescription}</p>
              <form className="package-action-form" onSubmit={(event) => { event.preventDefault(); requestPackageAction(); }}>
                <label className="package-search-field">
                  <span>{t.packageActionSelectLabel}</span>
                  <select
                    value={packageActionId}
                    disabled={packageActionBusy}
                    onChange={(event) => {
                      setPackageActionId(event.target.value as PackageActionId);
                      setPackageActionNoticeKey(null);
                      setPackageActionTask((current) => current?.status === "PENDING" ? current : null);
                    }}
                  >
                    <option value="package_index_refresh">{t.packageActionRefreshTitle}</option>
                    <option value="package_upgrade">{t.packageActionUpgradeTitle}</option>
                    <option value="package_install">{t.packageActionInstallTitle}</option>
                    <option value="package_remove">{t.packageActionRemoveTitle}</option>
                  </select>
                </label>
                {(packageActionId === "package_install" || packageActionId === "package_remove") && (
                  <label className="package-search-field">
                    <span>{t.packageActionNamesLabel}</span>
                    <input
                      type="text"
                      value={packageActionNames}
                      maxLength={576}
                      autoComplete="off"
                      autoCapitalize="none"
                      spellCheck={false}
                      disabled={packageActionBusy}
                      placeholder={t.packageActionNamesPlaceholder}
                      onChange={(event) => {
                        setPackageActionNames(event.target.value);
                        setPackageActionNoticeKey(null);
                        setPackageActionTask((current) => current?.status === "PENDING" ? current : null);
                      }}
                    />
                  </label>
                )}
                <button
                  className={`button ${packageActionId === "package_remove" ? "button--danger" : "button--secondary"}`}
                  type="submit"
                  disabled={!dashboard.nativeHost || !connectionReady || packageActionBusy}
                >
                  {packageActionBusy ? t.packageActionWaiting : t.packageActionReviewButton}<Glyph kind="arrow" />
                </button>
              </form>
              <p className="package-action-caveat">{t.packageActionCaveat}</p>
              {!dashboard.nativeHost && <p className="inline-notice" role="status">{t.packageActionHostUnavailable}</p>}
              {dashboard.nativeHost && !connectionReady && <p className="inline-notice" role="status">{t.packageActionConnectionRequired}</p>}
              {packageActionDisplayNoticeKey && <p className={`payload-status payload-status--${packageActionBusy ? "pending" : "muted"}`} role="status">{t[packageActionDisplayNoticeKey]}</p>}
              {nativePackageActionState.summary && nativePackageActionState.status === "CONFIRMATION_PENDING" && (
                <p className="package-action-summary"><span>{t.packageActionPendingSummary}</span> {nativePackageActionState.summary}</p>
              )}
              {packageActionTask && packageActionTask.status !== "PENDING" && (
                <div className="package-search-results">
                  {packageActionTask.actionSummary && <p className="task-meta"><strong>{packageActionTask.actionSummary}</strong></p>}
                  {packageActionTask.stdout && <pre className="package-search-output">{packageActionTask.stdout}</pre>}
                  {packageActionTask.stderr && <pre className="package-search-output package-search-output--error">{packageActionTask.stderr}</pre>}
                  {packageActionTask.termuxErrorMessage && <p className="task-error-text">{t.termuxErrorMessageLabel} {packageActionTask.termuxErrorMessage}</p>}
                  {packageActionTask.hasExitCode && <p className="task-meta">{t.exitCodeLabel} <strong>{packageActionTask.exitCode}</strong></p>}
                  {packageActionTask.status === "TERMUX_ERROR" && <p className="task-meta">{t.termuxErrorCodeLabel} <strong>{packageActionTask.termuxErrorCode}</strong></p>}
                  {packageActionTask.truncated && <p className="payload-limit-notice">{t.packageActionTruncated}</p>}
                </div>
              )}
            </section>
          </section>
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
