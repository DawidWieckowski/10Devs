# Approved history and atomic rollback — plan brief

> Full plan: [plan.md](plan.md) · Source evidence: [research.md](research.md)

## What & Why

Preserve the human-approved invoice snapshot when the contract has since been amended, and prove that failure after cancellation's earlier mutation leaves no partial business state. Canonical Phase 2 already names these R1/R4 obligations; the proposal strengthens existing persistence coverage rather than introducing another layer.

## Starting Point

The existing successful replacement case checks snapshot copying, original metadata and history. The existing rollback case really rejects successor insertion after cancellation, but has no positive execution witness and observes less related state. Neither replacement fixture currently combines an independent approved vector with a real current-contract amendment.

## Desired End State

The same two tests distinguish creation C, approved A and amended B, prove A is copied, and compare complete fixture state after a witnessed post-update failure. Meaningful valid SQL mutants turn the intended assertions red, exact definitions restore, and the cases/gates return green with clean owned data.

## Key Decisions Made

| Decision         | Choice and reason                                                                                                     | Source                                     |
| ---------------- | --------------------------------------------------------------------------------------------------------------------- | ------------------------------------------ |
| Copy authority   | Approved saved invoice A; current B belongs to deliberate regeneration                                                | Human S-07/S-05 decisions                  |
| Layer            | Real persistence/RPC tests; no new browser or transaction mock                                                        | Canonical guide and research               |
| Reuse            | Extend cases at persistence :1091 and :1208, preserve related regressions                                             | Research                                   |
| Oracle           | Literal A/B before writes plus direct raw full-state observations                                                     | R1/R4 risk guidance                        |
| Fault provenance | Targeted successor insert trigger after checking earlier cancellation; rollback-surviving witness requires validation | Existing seam plus proposed execution gate |
| Infrastructure   | Fresh labelled owned backend, correct temp project config, real local Auth and asserted cleanup                       | Existing reviewed helper; research         |

## Scope

In scope later: one persistence test file, narrow local helpers, owned fixtures/probes, mutation evidence and a proposed cookbook/Phase 2 ledger update. Out of scope: implementation today, production changes, new migrations/frameworks/E2E, Phase 3 race/timeout-retry expansion, Phase 4 CI enforcement, retained/hosted writes, real email, publication, integration and archives.

## Phases at a Glance

| Phase                  | Deliverable                                                                                      | Main gate                                               |
| ---------------------- | ------------------------------------------------------------------------------------------------ | ------------------------------------------------------- |
| 1. Setup/reuse         | Owned fresh migrations/API/DB identity and existing baseline cases; observer/witness feasibility | Wrong target or unproved witness stops execution        |
| 2. Strengthen          | Independent amended-copy oracle and complete witnessed rollback in the two existing cases        | No duplicate rollback test or derived expected snapshot |
| 3. Sensitivity/closure | Valid mutants red, exact restore green, full gates, clean residue and bounded ledger proposal    | No false closure from prevalidation or cleanup masking  |

## Open Risks & Assumptions

Sequence rollback semantics and helper privileges must be validated on the actual disposable target. This planning task did not execute SQL or tests. Failure to establish the witness leaves R4 pending. Existing persistence helpers need an explicit owned-project config override; loopback plus an empty database does not establish ownership. Runtime duration is not estimated before this setup gate.

## Success Criteria

- Approved A survives amendment and is copied while current B/history/siblings remain unchanged.
- A witnessed failure after earlier cancellation leaves the complete original fixture state unchanged and no successor/orphan.
- Valid meaningful mutants are caught, restored exactly and followed by green/cleanup evidence; Phase 3/4 remain separate.

The plan is ready for separately authorized implementation, not permission to start it. Canonical Phase 2 remains unchanged and pending. Serial plan review provides no independent/native/provider approval.

## Authorized execution outcome

The human subsequently authorized local implementation. All ten plan criteria now have evidence: both existing cases are strengthened, both valid SQL mutants are detected and restored exactly with fresh green reruns, full regression/static/build/smoke gates pass, and the final owned target has zero residue and is removed. See [execution.md](execution.md) and [full serial implementation review](reviews/impl-review.md). The earlier planning-only statements above describe that earlier stage. Canonical guide changes, integration and publication remain unauthorized; no independent approval is claimed.
