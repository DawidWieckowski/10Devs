# Cancel and replace approved invoices — plan brief

## What and why

Implement S-07 / FR-008 by retaining cancelled approved invoices and creating explicitly linked replacements for the same period. The human chose to copy the approved snapshot into an unapproved replacement; existing edit/regenerate/approve operations then apply normally.

## Starting point and desired result

Base 0717b2d includes completed S-06. Whole-period uniqueness currently forbids replacements. Replace it with one root and one active invoice per period, and one successor per cancelled predecessor. Atomic confirmation retains the original business snapshot and approval, records cancellation attribution, and redirects to the new editable invoice. Contract history remains rooted at the original with navigable replacement links.

## Phases

1. Database migration, typed repository and persistence regression tests.
2. Same-origin confirmation UI, history navigation, HTTP and presentation tests.
3. Built workflow smoke, browser verification and complete implementation review.

## Constraints and success

Work locally in the isolated session worktree. Never reset retained stacks, modify archives, publish or deploy. Verify exact snapshot copying, same-period linkage, one active record, retry/concurrency safety, cancelled read-only history, scheduler compatibility and replacement corrections. Use session-labelled disposable containers. Baseline unit tests, build, Astro check and lint passed before implementation.
