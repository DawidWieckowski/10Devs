// Operational categories only: provider data and invoice/customer identifiers never enter this boundary.
export function reportInvoiceDeletionFailure(
  category: "rpc_error" | "transport_error" | "invalid_response" | "unexpected_exception",
): void {
  // eslint-disable-next-line no-console -- Bounded error-level Worker diagnostic; no provider payload is accepted.
  console.error(JSON.stringify({ event: "invoice_deletion_failed", operation: "set_invoice_deleted", category }));
}
