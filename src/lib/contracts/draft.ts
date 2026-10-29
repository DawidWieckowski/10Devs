import type { ContractInput } from "./validation.js";
import { isUuid } from "./validation.js";

export type DraftValues = Partial<Record<keyof ContractInput, string>>;
export type DraftStorage = Pick<Storage, "length" | "key" | "getItem" | "setItem" | "removeItem">;
const prefix = "10devs:contract-draft:";
const activeUserKey = prefix + "active-user";
const fieldNames = [
  "submission_id",
  "customer_name",
  "customer_address",
  "customer_email",
  "customer_phone",
  "customer_tax_id",
  "policy_number",
  "insurance_category",
  "insured_subject",
  "amount",
  "currency",
  "start_date",
  "end_date",
  "payment_cycle",
] as const;

function draftValues(raw: unknown): DraftValues | null {
  if (typeof raw !== "object" || raw === null) return null;
  const source = raw as Record<string, unknown>;
  if (!isUuid(source.submission_id)) return null;
  const values: DraftValues = {};
  for (const field of fieldNames) {
    const value = source[field];
    if (value !== undefined && typeof value !== "string") return null;
    if (typeof value === "string") values[field] = value;
  }
  return values;
}

export function activateDraftUser(storage: DraftStorage | null, userId: string | null): void {
  if (!storage) return;
  try {
    if (userId && storage.getItem(activeUserKey) === userId) return;
    const keys: string[] = [];
    for (let index = 0; index < storage.length; index++) {
      const key = storage.key(index);
      if (key?.startsWith(prefix)) keys.push(key);
    }
    keys.forEach((key) => {
      storage.removeItem(key);
    });
    if (userId) storage.setItem(activeUserKey, userId);
  } catch {
    // Draft recovery is optional when browser storage is unavailable.
  }
}

export function readContractDraft(
  storage: DraftStorage | null,
  userId: string,
  hasServerResponse = false,
): DraftValues | null {
  if (!storage || hasServerResponse) return null;
  try {
    if (storage.getItem(activeUserKey) !== userId) return null;
    const raw = storage.getItem(prefix + userId);
    if (!raw) return null;
    const parsed: unknown = JSON.parse(raw);
    return draftValues(parsed);
  } catch {
    return null;
  }
}

export function saveContractDraft(storage: DraftStorage | null, userId: string, raw: unknown): boolean {
  const values = draftValues(raw);
  if (!storage || !values) return false;
  try {
    if (storage.getItem(activeUserKey) !== userId) return false;
    storage.setItem(prefix + userId, JSON.stringify(values));
    return true;
  } catch {
    return false;
  }
}

export function clearContractDraft(storage: DraftStorage | null, userId: string, submissionId?: string): void {
  if (!storage) return;
  try {
    if (!submissionId || readContractDraft(storage, userId)?.submission_id === submissionId)
      storage.removeItem(prefix + userId);
  } catch {
    // Saving contracts remains usable even when draft storage is blocked.
  }
}
