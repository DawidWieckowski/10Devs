import type {
  Breadcrumb,
  ErrorEvent,
  ExhaustiveDataCollection,
  Log,
  StackFrame,
  StreamedSpanJSON,
  TransactionEvent,
} from "@sentry/core";

export const privateDataCollection = {
  userInfo: false,
  cookies: false,
  httpHeaders: { request: false, response: false },
  httpBodies: [],
  urlQueryParams: false,
  graphQL: { document: false, variables: false },
  genAI: { inputs: false, outputs: false },
  mcp: { inputs: false, outputs: false },
  databaseQueryData: false,
  queues: false,
  stackFrameVariables: false,
  frameContextLines: 0,
} satisfies ExhaustiveDataCollection;

type Runtime = "browser" | "server";
export type SentryEnvironment = "development" | "local-setup" | "test" | "preview" | "production";
const environments: readonly string[] = ["development", "local-setup", "test", "preview", "production"];
const categories: readonly string[] = ["rpc_error", "transport_error", "invalid_response", "unexpected_exception"];
const stages: readonly string[] = ["rpc", "result", "callback"];

export function sentryEnvironment(value: unknown, production: boolean): SentryEnvironment {
  return typeof value === "string" && environments.includes(value)
    ? (value as SentryEnvironment)
    : production
      ? "production"
      : "development";
}

function replacementDiagnostic(message: unknown) {
  if (typeof message !== "string") return null;
  try {
    const value: unknown = JSON.parse(message);
    if (!value || typeof value !== "object") return null;
    const record = value as Record<string, unknown>;
    if (
      record.event !== "invoice_replacement_failed" ||
      record.operation !== "cancel_and_replace_invoice" ||
      typeof record.stage !== "string" ||
      !stages.includes(record.stage) ||
      typeof record.category !== "string" ||
      !categories.includes(record.category)
    )
      return null;
    const status = record.upstream_status;
    return {
      operation: "cancel_and_replace_invoice",
      stage: record.stage,
      category: record.category,
      upstream_status:
        typeof status === "number" && Number.isInteger(status) && (status === 0 || (status >= 100 && status <= 599))
          ? status
          : 0,
    };
  } catch {
    return null;
  }
}

function safeFrames(frames: StackFrame[] | undefined): StackFrame[] {
  return (frames ?? []).flatMap((frame) => {
    const filename = frame.filename?.replaceAll("\\", "/").split(/[?#]/, 1)[0] ?? "";
    const source = /\/(src\/(?:[A-Za-z_-]+\/)*[A-Za-z_[\]-]+\.(?:ts|js|astro))$/.exec(filename)?.[1];
    const asset = /\/((?:_astro|chunks|pages)\/[A-Za-z0-9_./[\]@-]+\.(?:mjs|js))$/.exec(filename)?.[1];
    const path = source ?? asset;
    if (!path || path.split("/").some((part) => part === "." || part === "..")) return [];
    return [
      {
        filename: "app:///" + path,
        lineno: frame.lineno,
        colno: frame.colno,
        in_app: true,
      },
    ];
  });
}

function internalId(value: unknown, length: number): string | undefined {
  return typeof value === "string" && value.length === length && /^[a-f0-9]+$/i.test(value) ? value : undefined;
}

export function sentryPrivacy(runtime: Runtime, environment: SentryEnvironment, release = "10devs@" + environment) {
  const safeRelease = /^10devs@[a-zA-Z0-9_.-]{1,80}$/.test(release) ? release : "10devs@" + environment;
  function safeMessage(value: unknown): string {
    if (replacementDiagnostic(value)) return "Invoice replacement failed";
    if (environment === "local-setup" && typeof value === "string") {
      const setup = /\bSentry setup (server|browser) error [0-9]{13}\b/.exec(value)?.[0];
      if (setup) return setup;
    }
    return "Application error";
  }

  function beforeBreadcrumb(breadcrumb: Breadcrumb): Breadcrumb | null {
    if (breadcrumb.category === "navigation")
      return { category: "navigation", message: "Page navigation", level: "info" };
    if (breadcrumb.category === "console")
      return { category: "console", message: safeMessage(breadcrumb.message), level: "error" };
    return null;
  }

  function beforeSend(event: ErrorEvent): ErrorEvent {
    const input = event.message ?? event.logentry?.message ?? event.exception?.values?.[0]?.value;
    const message = safeMessage(input);
    const diagnostic = replacementDiagnostic(input);
    const trace = event.contexts?.trace;
    const traceId = internalId(trace?.trace_id, 32);
    const spanId = internalId(trace?.span_id, 16);
    return {
      type: undefined,
      event_id: event.event_id,
      timestamp: event.timestamp,
      platform: "javascript",
      // Retain explicit inference prevention after rebuilding the event allowlist.
      sdk: { settings: { infer_ip: "never" } },
      user: { ip_address: null },
      environment,
      release: safeRelease,
      level: event.level === "warning" ? "warning" : "error",
      message,
      exception: event.exception?.values?.length
        ? {
            values: event.exception.values.map((value) => ({
              type: "Error",
              value: message,
              stacktrace: { frames: safeFrames(value.stacktrace?.frames) },
              mechanism: { type: "generic", handled: value.mechanism?.handled !== false },
            })),
          }
        : undefined,
      tags: { application: "10devs", runtime, ...diagnostic },
      contexts:
        traceId && spanId
          ? {
              trace: {
                trace_id: traceId,
                span_id: spanId,
                op: "application",
              },
            }
          : undefined,
      breadcrumbs: event.breadcrumbs?.flatMap((breadcrumb) => {
        const safe = beforeBreadcrumb(breadcrumb);
        return safe ? [safe] : [];
      }),
    };
  }

  function beforeSendLog(log: Log): Log {
    return {
      level: log.level === "warn" ? "warn" : "error",
      message: safeMessage(log.message),
      attributes: {
        application: "10devs",
        runtime,
        release: safeRelease,
        environment,
        ...replacementDiagnostic(log.message),
      },
    };
  }

  function beforeSendSpan(span: StreamedSpanJSON): StreamedSpanJSON {
    return {
      trace_id: span.trace_id,
      span_id: span.span_id,
      parent_span_id: internalId(span.parent_span_id, 16),
      name: "Application request",
      start_timestamp: span.start_timestamp,
      end_timestamp: span.end_timestamp,
      status: span.status,
      is_segment: span.is_segment,
      attributes: {
        "sentry.op": "application",
        "app.runtime": runtime,
        "sentry.release": safeRelease,
        "sentry.environment": environment,
      },
    };
  }

  function beforeSendTransaction(event: TransactionEvent): TransactionEvent {
    const traceId = internalId(event.contexts?.trace?.trace_id, 32);
    const spanId = internalId(event.contexts?.trace?.span_id, 16);
    return {
      type: "transaction",
      sdk: { settings: { infer_ip: "never" } },
      user: { ip_address: null },
      event_id: event.event_id,
      transaction: "Application request",
      transaction_info: { source: "custom" },
      start_timestamp: event.start_timestamp,
      timestamp: event.timestamp,
      environment,
      release: safeRelease,
      contexts: traceId && spanId ? { trace: { trace_id: traceId, span_id: spanId, op: "application" } } : undefined,
      tags: { application: "10devs", runtime },
      spans: event.spans?.map((span) => ({
        trace_id: span.trace_id,
        span_id: span.span_id,
        parent_span_id: internalId(span.parent_span_id, 16),
        start_timestamp: span.start_timestamp,
        timestamp: span.timestamp,
        op: "application",
        description: "Application request",
        data: {},
        status: span.status === "ok" ? "ok" : "unknown_error",
      })),
    };
  }

  return {
    sendDefaultPii: false,
    dataCollection: privateDataCollection,
    tracesSampleRate: environment === "production" ? 0.1 : 1,
    tracePropagationTargets: [],
    beforeSend,
    beforeBreadcrumb,
    beforeSendLog,
    beforeSendSpan,
    beforeSendTransaction,
  };
}
