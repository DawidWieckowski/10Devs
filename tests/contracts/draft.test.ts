import assert from "node:assert/strict";
import { test } from "node:test";
import {
  activateDraftUser,
  clearContractDraft,
  readContractDraft,
  saveContractDraft,
  type DraftStorage,
} from "../../src/lib/contracts/draft.js";

function storage(): DraftStorage {
  const entries = new Map<string, string>();
  return {
    get length(): number {
      return entries.size;
    },
    key: (index) => [...entries.keys()][index] ?? null,
    getItem: (key) => entries.get(key) ?? null,
    setItem: (key, value) => {
      entries.set(key, value);
    },
    removeItem: (key) => {
      entries.delete(key);
    },
  };
}
const user = "12345678-1234-4234-8234-123456789abc";
const other = "12345678-1234-4234-8234-123456789def";
const draft = {
  submission_id: "12345678-1234-4234-8234-123456789aaa",
  customer_name: "Draft customer",
  customer_address: "Address\nSecond line",
  customer_email: "person@example.com",
  customer_phone: "+48 123",
  customer_tax_id: "TAX-123",
  policy_number: "POL-1",
  insurance_category: "Vehicle",
  insured_subject: "Vehicle ABC",
  amount: "1200,50",
  start_date: "2020-01-01",
  end_date: "2020-01-01",
  payment_cycle: "semiannual",
  currency: "PLN",
};

void test("refresh recovers every entered value and the original retry identity", () => {
  const tab = storage();
  activateDraftUser(tab, user);
  assert.equal(saveContractDraft(tab, user, draft), true);
  assert.deepEqual(readContractDraft(tab, user), draft);
  assert.equal(
    readContractDraft(tab, user, true),
    null,
    "A server error response takes precedence over older stored values",
  );
  assert.equal(readContractDraft(storage(), user), null, "Another tab has no draft");
});

void test("another employee cannot recover a draft, and switching employees removes the old draft", () => {
  const tab = storage();
  activateDraftUser(tab, user);
  saveContractDraft(tab, user, draft);
  assert.equal(readContractDraft(tab, other), null);
  activateDraftUser(tab, other);
  assert.equal(readContractDraft(tab, user), null);
  assert.equal(readContractDraft(tab, other), null);
});

void test("successful save clears only its matching draft; discard and signout clear it explicitly", () => {
  const tab = storage();
  tab.setItem("unrelated-setting", "keep");
  activateDraftUser(tab, user);
  saveContractDraft(tab, user, draft);
  clearContractDraft(tab, user, "12345678-1234-4234-8234-123456789bbb");
  assert.deepEqual(readContractDraft(tab, user), draft, "Opening another saved contract retains this draft");
  clearContractDraft(tab, user, draft.submission_id);
  assert.equal(readContractDraft(tab, user), null);
  saveContractDraft(tab, user, draft);
  clearContractDraft(tab, user);
  assert.equal(readContractDraft(tab, user), null);
  saveContractDraft(tab, user, draft);
  activateDraftUser(tab, null);
  assert.equal(readContractDraft(tab, user), null);
  assert.equal(tab.getItem("unrelated-setting"), "keep");
});

void test("unavailable storage never throws or pretends that a draft was saved", () => {
  const denied: DraftStorage = {
    get length(): number {
      throw new Error("Storage unavailable");
    },
    key() {
      throw new Error("Storage unavailable");
    },
    getItem() {
      throw new Error("Storage unavailable");
    },
    setItem() {
      throw new Error("Storage unavailable");
    },
    removeItem() {
      throw new Error("Storage unavailable");
    },
  };
  assert.equal(saveContractDraft(denied, user, draft), false);
  assert.equal(readContractDraft(denied, user), null);
  assert.doesNotThrow(() => {
    activateDraftUser(denied, user);
  });
  assert.doesNotThrow(() => {
    clearContractDraft(denied, user);
  });
  assert.equal(saveContractDraft(null, user, draft), false);
  assert.equal(readContractDraft(null, user), null);
});

void test("corrupt stored data is ignored and cannot inject arbitrary field names", () => {
  const tab = storage();
  activateDraftUser(tab, user);
  saveContractDraft(tab, user, draft);
  const key = [...Array(tab.length).keys()].map((i) => tab.key(i)).find((key) => key?.includes(user));
  assert.ok(key);
  tab.setItem(key, "{broken");
  assert.equal(readContractDraft(tab, user), null);
  saveContractDraft(tab, user, { ...draft, unwanted: "not a contract field" });
  assert.deepEqual(readContractDraft(tab, user), draft);
});

void test("ordinary and per-source copy drafts remain isolated through refresh, cancel and successful save", () => {
  const tab = storage();
  activateDraftUser(tab, user);
  const firstCopy = { ...draft, submission_id: other, customer_name: "First source copy" };
  const secondCopy = { ...draft, submission_id: user, customer_name: "Second source copy" };
  saveContractDraft(tab, user, draft);
  saveContractDraft(tab, user, firstCopy, "source-one");
  saveContractDraft(tab, user, secondCopy, "source-two");
  assert.deepEqual(readContractDraft(tab, user), draft);
  assert.deepEqual(readContractDraft(tab, user, false, "source-one"), firstCopy);
  assert.deepEqual(readContractDraft(tab, user, false, "source-two"), secondCopy);
  assert.equal(readContractDraft(tab, user, true, "source-one"), null);
  clearContractDraft(tab, user, undefined, "source-one");
  assert.equal(readContractDraft(tab, user, false, "source-one"), null);
  assert.deepEqual(readContractDraft(tab, user), draft);
  assert.deepEqual(readContractDraft(tab, user, false, "source-two"), secondCopy);
  clearContractDraft(tab, user, secondCopy.submission_id);
  assert.equal(readContractDraft(tab, user, false, "source-two"), null);
  assert.deepEqual(readContractDraft(tab, user), draft);
  saveContractDraft(tab, user, firstCopy, "source-one");
  activateDraftUser(tab, other);
  assert.equal(readContractDraft(tab, user, false, "source-one"), null);
  assert.equal(readContractDraft(tab, other, false, "source-one"), null);
});
