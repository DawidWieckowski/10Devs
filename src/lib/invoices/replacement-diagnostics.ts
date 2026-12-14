type Stage = "rpc" | "result" | "callback";
type Category = "rpc_error" | "transport_error" | "invalid_response" | "unexpected_exception";

// Accept only operational literals and a bounded status, never provider/Error fields.
export function reportReplacementFailure(stage: Stage, category: Category, status = 0): void {
  const upstreamStatus = Number.isInteger(status) && status >= 100 && status <= 599 ? status : 0;
  // eslint-disable-next-line no-console -- Error-level Worker log with an explicit privacy allowlist.
  console.error(
    JSON.stringify({
      event: "invoice_replacement_failed",
      operation: "cancel_and_replace_invoice",
      stage,
      category,
      upstream_status: upstreamStatus,
    }),
  );
}
