import type { BudgetSubmissionBlocker as BudgetSubmissionBlockerData } from "./lydo-connect-data";

export type { BudgetSubmissionBlocker } from "./lydo-connect-data";

const formatStatus = (status: string) =>
  status.replaceAll("_", " ").replace(/\b\w/g, (letter) => letter.toUpperCase());

export const getBudgetSubmissionBlockerCopy = (blocker: BudgetSubmissionBlockerData) => {
  const title = blocker.activityTitle.trim() || "your current activity";
  const semester = blocker.semesterLabel?.trim() || "this semester";

  if (blocker.kind === "draft") {
    return {
      heading: "Continue your saved draft",
      description: `You already have a saved budget request draft for “${title}”. Continue that draft instead of creating another one.`,
      actionLabel: "Continue Draft",
    };
  }

  if (blocker.blockReason === "semester_released") {
    return {
      heading: "This semester’s budget has already been released",
      description: `A budget for ${semester} has already been released. Your organization can submit another request next semester. Liquidation can continue separately.`,
      actionLabel: "View Released Budget",
    };
  }

  if (blocker.blockReason === "approved_for_semester") {
    return {
      heading: "A budget has been approved for this semester",
      description: `Your request for “${title}” has been approved for ${semester}. You can submit another budget request next semester.`,
      actionLabel: "View Current Request",
    };
  }

  if (blocker.kind === "pending_liquidation") {
    const status = blocker.liquidationStatus ? ` Its current status is ${formatStatus(blocker.liquidationStatus)}.` : "";
    return {
      heading: "Complete the pending liquidation first",
      description: `The released budget for “${title}” is not fully liquidated yet.${status} Complete the liquidation and wait until PCYDO marks it fully liquidated before creating a new budget request.`,
      actionLabel: "Open Liquidation",
    };
  }

  if (blocker.budgetStatus === "needs_revision") {
    return {
      heading: "Revise your current budget request",
      description: `Your request for “${title}” needs revision. Update and resubmit that request instead of creating another one for ${semester}.`,
      actionLabel: "View Current Request",
    };
  }

  if (["submitted", "under_review"].includes(blocker.budgetStatus)) {
    return {
      heading: "Your budget request is being reviewed",
      description: `Your request for “${title}” is ${formatStatus(blocker.budgetStatus)}. If it is rejected, you can submit another request for ${semester}; if it is approved, you can submit again next semester.`,
      actionLabel: "View Current Request",
    };
  }

  return {
    heading: "Resolve your current budget request first",
    description: `Your budget request for “${title}” is still ${formatStatus(blocker.budgetStatus)}. Continue that request, or submit another after it is rejected.`,
    actionLabel: "View Current Request",
  };
};
