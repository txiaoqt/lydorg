import { describe, expect, it } from "vitest";
import { getBudgetSubmissionBlockerCopy } from "./budget-submission-blocker";
import type { BudgetSubmissionBlocker } from "./lydo-connect-data";

const blocker = (patch: Partial<BudgetSubmissionBlocker>): BudgetSubmissionBlocker => ({
  kind: "ongoing_budget_request",
  budgetRequestId: "request-1",
  activityTitle: "Youth Leadership Camp",
  budgetStatus: "submitted",
  liquidationReportId: null,
  liquidationStatus: null,
  ...patch,
});

describe("budget semester submission blocker copy", () => {
  it("keeps a released semester locked regardless of liquidation status", () => {
    const copy = getBudgetSubmissionBlockerCopy(blocker({
      blockReason: "semester_released",
      budgetStatus: "budget_released",
      semesterKey: "2026-2",
      semesterLabel: "2026 Second Semester",
      liquidationStatus: "completed_liquidated",
    }));

    expect(copy.heading).toContain("already been released");
    expect(copy.description).toContain("2026 Second Semester");
    expect(copy.description).toContain("next semester");
    expect(copy.description).not.toContain("complete the liquidation");
  });

  it("allows a new request next semester after approval", () => {
    const copy = getBudgetSubmissionBlockerCopy(blocker({
      blockReason: "approved_for_semester",
      budgetStatus: "awaiting_release",
      semesterLabel: "2026 First Semester",
    }));

    expect(copy.heading).toContain("approved");
    expect(copy.description).toContain("next semester");
  });

  it("explains that rejection allows another request in the same semester", () => {
    const copy = getBudgetSubmissionBlockerCopy(blocker({
      blockReason: "request_in_progress",
      budgetStatus: "under_review",
      semesterLabel: "2026 Second Semester",
    }));

    expect(copy.description).toContain("If it is rejected");
    expect(copy.description).toContain("2026 Second Semester");
  });

  it("routes a needs-revision request back to its existing request", () => {
    const copy = getBudgetSubmissionBlockerCopy(blocker({
      budgetStatus: "needs_revision",
      semesterLabel: "2026 Second Semester",
    }));

    expect(copy.heading).toBe("Revise your current budget request");
    expect(copy.description).toContain("Update and resubmit that request");
  });

  it("preserves the legacy liquidation message while old server responses roll out", () => {
    const copy = getBudgetSubmissionBlockerCopy(blocker({
      kind: "pending_liquidation",
      budgetStatus: "budget_released",
      liquidationStatus: "submitted",
    }));

    expect(copy.heading).toBe("Complete the pending liquidation first");
  });
});
