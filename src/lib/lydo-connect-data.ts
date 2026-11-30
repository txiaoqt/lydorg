import { BarChart3, Bell, Building2, CalendarCheck, CalendarDays, ClipboardCheck, ClipboardList, FileCheck2, FileText, LayoutDashboard, Mail, Medal, Megaphone, PlaneTakeoff, RefreshCw, Wallet } from "lucide-react";
import type { ComponentType } from "react";

export type ProfileStatus =
  | "incomplete"
  | "pending_review"
  | "verified"
  | "needs_update"
  | "suspended_inactive";

export type RegistrationType = "new_organization" | "existing_urn";
export type UrnReviewStatus = "not_applicable" | "pending" | "verified" | "needs_correction" | "rejected";
export type VerificationMethod = "documents" | "urn" | null;

export type DocumentSubmissionStatus =
  | "not_started"
  | "draft"
  | "uploaded"
  | "ocr_processing"
  | "ready_for_review"
  | "submitted"
  | "under_admin_review"
  | "needs_revision"
  | "approved_green"
  | "rejected_red";

export type BudgetRequestStatus =
  | "draft"
  | "submitted"
  | "under_review"
  | "needs_revision"
  | "awaiting_release"
  | "rejected_red"
  | "budget_released";

export type BudgetSubmissionBlocker = {
  kind: "draft" | "ongoing_budget_request" | "pending_liquidation";
  blockReason?: "semester_released" | "approved_for_semester" | "request_in_progress";
  budgetRequestId: string;
  activityTitle: string;
  budgetStatus: string;
  semesterKey?: string;
  semesterLabel?: string;
  liquidationReportId: string | null;
  liquidationStatus: string | null;
};

/** Read-only labels for historical Budget Request statuses normalized by the database on write. */
export function getBudgetRequestStatusLabel(status: string): string | undefined {
  if (status === "completed" || status === "budget_released") return "Budget Released";
  if (["approved_for_ftf_green", "hard_copy_submitted", "approved", "approved_green"].includes(status)) {
    return "Awaiting Release";
  }
  return undefined;
}

export type LiquidationStatus =
  | "pending_activity_completion"
  | "not_started"
  | "draft"
  | "submitted"
  | "under_review"
  | "needs_revision"
  | "approved_for_ftf_green"
  | "rejected_red"
  | "hard_copy_submitted"
  | "completed_liquidated"
  | "overdue";

export type VisibilityStatus = "draft" | "published" | "hidden";

export type YPOPStatus =
  | "draft"
  | "submitted"
  | "under_review"
  | "needs_revision"
  | "qualified"
  | "not_qualified";

export type InquiryStatus = "pending_review" | "reviewed" | "closed";

export const normalizeInquiryStatus = (status?: string | null): InquiryStatus => {
  if (!status) return "pending_review";
  const normalized = status.trim().toLowerCase().replace(/[\s-]+/g, "_");
  if (normalized === "closed" || normalized === "resolved") {
    return "closed";
  }
  if (normalized === "reviewed" || normalized === "responded" || normalized === "in_review") {
    return "reviewed";
  }
  return "pending_review";
};

const getReferenceDateSegment = (value?: string) => {
  const date = value ? new Date(value) : new Date();
  const safeDate = Number.isNaN(date.getTime()) ? new Date() : date;
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Manila",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).formatToParts(safeDate);
  const year = parts.find((part) => part.type === "year")?.value ?? "0000";
  const month = parts.find((part) => part.type === "month")?.value ?? "00";
  const day = parts.find((part) => part.type === "day")?.value ?? "00";
  return `${year}-${month}-${day}`;
};

export const buildPublicRecordCode = <T extends { id: string; createdAt: string }>(
  prefix: string,
  record: T | null | undefined,
  records: T[],
) => {
  if (!record) return `${prefix}-PENDING`;
  const persistedCode = (record as T & { publicRecordCode?: string }).publicRecordCode;
  if (persistedCode) return persistedCode;
  const dateSegment = getReferenceDateSegment(record.createdAt);
  const sameDayRecords = [...records]
    .filter((item) => getReferenceDateSegment(item.createdAt) === dateSegment)
    .sort((left, right) => left.createdAt.localeCompare(right.createdAt) || left.id.localeCompare(right.id));
  const index = sameDayRecords.findIndex((item) => item.id === record.id);
  const suffix = sameDayRecords.length > 1 && index >= 0 ? `-${String(index + 1).padStart(2, "0")}` : "";
  return `${prefix}-${dateSegment}${suffix}`;
};

export const getInquiryReferenceCode = (
  inquiry: (Pick<InquiryRecord, "id" | "createdAt"> & { inquiryCode?: string }) | null | undefined,
  inquiries: Array<Pick<InquiryRecord, "id" | "createdAt">> = [],
): string => {
  if (!inquiry) return "INQ-PENDING";
  if (inquiry.inquiryCode) return inquiry.inquiryCode;
  return buildPublicRecordCode("INQ", inquiry, inquiries.length > 0 ? inquiries : [inquiry]);
};

export type YPOPEntry = {
  id: string;
  organizationId: string;
  submittedBy: string;
  semester: string;
  semesterLabel: string;
  pointsEarned: number;
  pointsRequired: number;
  totalPoints: number;
  status: YPOPStatus;
  adminRemarks: string;
  submissionNote: string;
  validationDeadline: string;
  submittedAt: string;
  validatedAt: string;
  revisionRequestedAt?: string | null;
  revisionDueAt?: string | null;
  revisionLockedAt?: string | null;
  revisionHistory?: Array<{ action: string; adminRemarks: string; changedAt: string; revisionDueAt?: string | null }>;
  orgLedProjectCount?: number;
  cityLedAttendance?: Array<{ activityId: string; attended: boolean }>;
  createdAt: string;
  updatedAt: string;
};

export type YPOPFile = {
  id: string;
  ypopEntryId: string;
  organizationId: string;
  fileName: string;
  fileUrl: string;
  fileType: string;
  uploadedAt: string;
};

export type YPOPEventParticipationStatus =
  | "draft"
  | "pending_evaluation"
  | "pending_verification"
  | "verified"
  | "needs_revision"
  | "rejected";

export type YPOPEventParticipation = {
  id: string;
  organizationId: string;
  activityId: string;
  activityName: string;
  activityDate: string;
  venue: string;
  status: YPOPEventParticipationStatus;
  adminRemarks: string;
  joinedAt: string;
  proofSubmittedAt: string;
  verifiedAt: string;
  revisionRequestedAt?: string | null;
  revisionDueAt?: string | null;
  revisionLocked?: boolean;
  revisionLockedAt?: string | null;
  revisionUnlockedAt?: string | null;
  revisionUnlockedBy?: string | null;
  revisionHistory?: Array<{ action: string; adminRemarks: string; changedAt: string; revisionDueAt?: string | null }>;
  createdAt: string;
  updatedAt: string;
};

export type YPOPEventFile = {
  id: string;
  participationId: string;
  organizationId: string;
  fileName: string;
  fileUrl: string;
  fileType: string;
  uploadedAt: string;
};

export type YPOPOrgActivityStatus =
  | "draft"
  | "pending_evaluation"
  | "submitted"
  | "under_review"
  | "needs_revision"
  | "approved"
  | "rejected";

export type YPOPOrgActivity = {
  id: string;
  ypopEntryId: string;
  organizationId: string;
  submittedBy: string;
  activityName: string;
  activityDate: string;
  venue: string;
  narrativeReport: string;
  totalAttendees?: number | null;
  girlsAttendees?: number | null;
  boysAttendees?: number | null;
  status: YPOPOrgActivityStatus;
  adminRemarks: string;
  submittedAt: string;
  approvedAt: string;
  revisionRequestedAt?: string | null;
  revisionDueAt?: string | null;
  revisionLocked?: boolean;
  revisionLockedAt?: string | null;
  revisionUnlockedAt?: string | null;
  revisionUnlockedBy?: string | null;
  revisionHistory?: Array<{ action: string; adminRemarks: string; changedAt: string; revisionDueAt?: string | null }>;
  createdAt: string;
  updatedAt: string;
};

export type YPOPOrgActivityFile = {
  id: string;
  orgActivityId: string;
  organizationId: string;
  fileName: string;
  fileUrl: string;
  fileType: string;
  uploadedAt: string;
};

export type YPOPCityActivityCategory = "mandatory" | "invitational" | "partnership";

export const YPOP_CITY_LED_CATEGORY_POINTS: Record<YPOPCityActivityCategory, number> = {
  mandatory: 4,
  invitational: 3,
  partnership: 2,
};

export const YPOP_CITY_LED_CATEGORY_LABELS: Record<YPOPCityActivityCategory, string> = {
  mandatory: "Mandatory",
  invitational: "Invitational",
  partnership: "Partnership",
};

export const YPOP_CITY_LED_CATEGORY_TAG_STYLES: Record<
  YPOPCityActivityCategory,
  {
    text: string;
    background: string;
    border: string;
    className: string;
  }
> = {
  mandatory: {
    text: "#8D69E3",
    background: "#F9F5FF",
    border: "#EEE1FE",
    className: "text-[#8D69E3] bg-[#F9F5FF] border-[#EEE1FE]",
  },
  invitational: {
    text: "#EA3FB8",
    background: "#FCF1FD",
    border: "#FAE1FA",
    className: "text-[#EA3FB8] bg-[#FCF1FD] border-[#FAE1FA]",
  },
  partnership: {
    text: "#10A79B",
    background: "#F0FDFA",
    border: "#CEF6F0",
    className: "text-[#10A79B] bg-[#F0FDFA] border-[#CEF6F0]",
  },
};

export const resolveYpopCityLedCategory = (
  category?: string | null,
  points?: number,
): YPOPCityActivityCategory => {
  if (category === "mandatory" || category === "invitational" || category === "partnership") {
    return category;
  }

  const normalizedPoints = Math.max(0, Number.isFinite(points) ? Number(points) : 0);
  if (normalizedPoints >= YPOP_CITY_LED_CATEGORY_POINTS.mandatory) {
    return "mandatory";
  }
  if (normalizedPoints >= YPOP_CITY_LED_CATEGORY_POINTS.invitational) {
    return "invitational";
  }
  return "partnership";
};

export const getYpopCityLedPoints = (
  category?: string | null,
  fallbackPoints?: number,
) => YPOP_CITY_LED_CATEGORY_POINTS[resolveYpopCityLedCategory(category, fallbackPoints)];

export type YPOPCityActivity = {
  id: string;
  semesterKey: string;
  name: string;
  date: string;
  startDate: string;
  endDate: string;
  venue: string;
  category?: YPOPCityActivityCategory;
  points: number;
  createdAt: string;
};

export const formatActivityDateRange = (startDate: string, endDate: string): string => {
  const start = startDate ? new Date(startDate) : null;
  const end = endDate ? new Date(endDate) : null;
  const isStartValid = Boolean(start && !Number.isNaN(start.getTime()));
  const isEndValid = Boolean(end && !Number.isNaN(end.getTime()));

  const formatOne = (date: Date) =>
    new Intl.DateTimeFormat("en-PH", { day: "numeric", month: "short", year: "numeric" }).format(date);

  if (isStartValid && isEndValid) {
    const startLabel = formatOne(start as Date);
    const endLabel = formatOne(end as Date);
    return startLabel === endLabel ? startLabel : `${startLabel} – ${endLabel}`;
  }
  if (isStartValid) return formatOne(start as Date);
  return startDate || endDate || "";
};

export type YPOPPeriodStatus = "draft" | "open" | "closed";

export type YPOPOrgLedTier = {
  minProjects: number;
  bonus: number;
};

export const YPOP_CITY_LED_MAX_POINTS = 4;
export const YPOP_SCORE_THRESHOLD = 70;
export const YPOP_BASE_TOTAL_POINTS = 100;

export const DEFAULT_ORG_LED_TIERS: YPOPOrgLedTier[] = [
  { minProjects: 1, bonus: 10 },
  { minProjects: 4, bonus: 15 },
  { minProjects: 7, bonus: 20 },
  { minProjects: 10, bonus: 25 },
];

export const normalizeYpopCityLedPoints = (value: number, category?: string | null) =>
  Math.min(YPOP_CITY_LED_MAX_POINTS, Math.max(0, getYpopCityLedPoints(category, value)));

export type YPOPPeriod = {
  id: string;
  semesterKey: string;
  semesterLabel: string;
  validationDeadline: string;
  status: YPOPPeriodStatus;
  orgLedTiers?: YPOPOrgLedTier[];
  createdAt: string;
  updatedAt: string;
};

export type BudgetRequestType = "regular" | "ypop_incentive";

export type RequiredDocumentType = {
  id: string;
  name: string;
  description: string;
  templateUrl: string;
  sortOrder: number;
  isRequired: boolean;
  isActive: boolean;
  scope?: "registration" | "renewal" | "both";
  templateScope: "document_submission" | "move" | "other" | "project_proposal";
  templateCategory?: string[];
  templateCategories?: string[];
};

export const templateScopeLabelMap: Record<RequiredDocumentType["templateScope"], string> = {
  document_submission: "Document Submissions",
  move: "Other Templates",
  other: "Other Templates",
  project_proposal: "Project Proposal Templates",
};

export const createTemplateLocalId = (name: string) =>
  name
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "") || "template";

export const legacyRemovedTemplateNames = new Set([
  "Additional Requirement 1 / Supporting Document",
  "Additional Requirement 2 / Supporting Document",
]);

export type PortalNavItem = {
  id: string;
  label: string;
  icon: ComponentType<{ className?: string; strokeWidth?: number }>;
  count?: number;
};

export type PortalNavGroup = {
  id: string;
  label: string;
  items: PortalNavItem[];
};

export function computeYpopScore(
  attendance: Array<{ activityId: string; attended: boolean }>,
  activities: YPOPCityActivity[],
  orgLedProjectCount: number,
  orgLedTiers?: YPOPOrgLedTier[],
): {
  cityLedEarned: number;
  cityLedMax: number;
  cityLedPercent: number;
  cityLedWeightedScore: number;
  orgLedBonus: number;
  totalScore: number;
} {
  const tiers = orgLedTiers?.length ? orgLedTiers : DEFAULT_ORG_LED_TIERS;
  const sorted = [...tiers].sort((a, b) => b.minProjects - a.minProjects);
  const matched = sorted.find((t) => orgLedProjectCount >= t.minProjects);
  const orgLedBonus = matched?.bonus ?? 0;
  const cityLedMax = activities.reduce(
    (sum, activity) => sum + normalizeYpopCityLedPoints(activity.points, activity.category),
    0,
  );
  const cityLedEarned = attendance
    .filter((a) => a.attended)
    .reduce((sum, attendanceItem) => {
      const activity = activities.find((item) => item.id === attendanceItem.activityId);
      return sum + normalizeYpopCityLedPoints(activity?.points ?? 0, activity?.category);
    }, 0);
  const cityLedPercent = cityLedMax > 0 ? Math.round((cityLedEarned / cityLedMax) * 100) : 0;
  const cityLedWeightedScore = cityLedPercent;
  return { cityLedEarned, cityLedMax, cityLedPercent, cityLedWeightedScore, orgLedBonus, totalScore: Math.round(cityLedPercent + orgLedBonus) };
}

export function buildVerifiedYpopAttendance(
  activities: YPOPCityActivity[],
  participations: Array<Pick<YPOPEventParticipation, "activityId" | "status">>,
  legacyAttendance: Array<{ activityId: string; attended: boolean }> = [],
) {
  return activities.map((activity) => {
    const participation = participations.find((item) => item.activityId === activity.id);
    return {
      activityId: activity.id,
      attended: participation
        ? participation.status === "verified"
        : Boolean(legacyAttendance.find((item) => item.activityId === activity.id)?.attended),
    };
  });
}

export function getApprovedYpopOrgActivityCount(
  activities: YPOPOrgActivity[],
  entryId: string,
  fallbackCount = 0,
) {
  const linkedActivities = activities.filter((activity) => activity.ypopEntryId === entryId);
  if (!linkedActivities.length) return fallbackCount;
  return linkedActivities.filter((activity) => activity.status === "approved").length;
}

export type YpopQualificationStatus = "pending_evaluation" | "qualified" | "not_qualified";

export interface DeriveYpopQualificationStatusParams {
  score: number;
  pointsRequired?: number;
  period?: Pick<YPOPPeriod, "status"> | null;
  entry?: Pick<YPOPEntry, "status" | "pointsRequired"> | null;
  participations?: Array<Pick<YPOPEventParticipation, "status">>;
  orgActivities?: Array<Pick<YPOPOrgActivity, "status">>;
  submittedCount?: number;
  unreviewedCount?: number;
  needsRevisionCount?: number;
}

/**
 * Authoritative shared helper for YPOP qualification status derivation.
 * Evaluates in strict order:
 * 1. Has score reached threshold (>= 70%)? -> Qualified
 * 2. Is period closed? -> Not Qualified (if below 70%)
 * 3. Is evaluation pending/incomplete (no submissions, unreviewed items, needs revision, draft)? -> Pending Evaluation
 * 4. All evaluation complete and below 70%? -> Not Qualified
 */
export function deriveYpopQualificationStatus(
  params: DeriveYpopQualificationStatusParams,
): YpopQualificationStatus {
  const threshold = params.pointsRequired ?? params.entry?.pointsRequired ?? YPOP_SCORE_THRESHOLD;
  const score = params.score;
  const isPeriodClosed = params.period?.status === "closed";

  const unreviewedCount =
    typeof params.unreviewedCount === "number"
      ? params.unreviewedCount
      : ((params.participations ?? []).filter((p) => p.status === "pending_evaluation" || p.status === "pending_verification").length +
         (params.orgActivities ?? []).filter((a) => a.status === "pending_evaluation" || a.status === "submitted" || a.status === "under_review").length);

  const needsRevisionCount =
    typeof params.needsRevisionCount === "number"
      ? params.needsRevisionCount
      : ((params.participations ?? []).filter((p) => p.status === "needs_revision").length +
         (params.orgActivities ?? []).filter((a) => a.status === "needs_revision").length);

  const submittedCount = typeof params.submittedCount === "number"
    ? params.submittedCount
    : (params.participations ?? []).filter((p) => p.status && p.status !== "draft").length +
      (params.orgActivities ?? []).length;

  if (score >= threshold) {
    return "qualified";
  }

  if (params.entry?.status === "qualified") {
    return "qualified";
  }

  if (isPeriodClosed) {
    return "not_qualified";
  }

  if (unreviewedCount > 0 || needsRevisionCount > 0) {
    return "pending_evaluation";
  }

  if (params.entry?.status === "not_qualified") {
    return "not_qualified";
  }

  if (
    submittedCount === 0 ||
    !params.entry ||
    params.entry.status === "draft" ||
    params.entry.status === "submitted" ||
    params.entry.status === "under_review" ||
    params.entry.status === "needs_revision"
  ) {
    return "pending_evaluation";
  }

  return "not_qualified";
}

export const majorClassificationOptions = ["Youth Organization", "Youth-Serving Organization"] as const;
export type MajorClassification = (typeof majorClassificationOptions)[number];

export const subClassificationOptions = ["community-based", "school-based", "faith-based", "consortium/federation"] as const;
export type SubClassification = (typeof subClassificationOptions)[number];
export const subClassificationLabelMap: Record<SubClassification, string> = {
  "community-based": "Community-based",
  "school-based": "School-based",
  "faith-based": "Faith-based",
  "consortium/federation": "Consortium/Federation",
};

export const formatSubClassificationLabel = (value: string) =>
  (value in subClassificationLabelMap ? subClassificationLabelMap[value as SubClassification] : value)
    .split("/")
    .map((part) =>
      part
        .split("-")
        .map((segment) => segment.charAt(0).toUpperCase() + segment.slice(1))
        .join("-"),
    )
    .join("/");

export const advocacyOptions = [
  "education",
  "environment",
  "health",
  "peace building and security",
  "governance",
  "active citizenship",
  "global mobility",
  "social inclusion and equity",
  "economic empowerment",
  "agriculture",
] as const;
export type Advocacy = (typeof advocacyOptions)[number];

export const formatAdvocacyLabel = (advocacy?: string | null): string => {
  if (!advocacy) return "";
  const key = advocacy.trim().replace(/\s+/g, " ").toLowerCase();
  const canonicalAdvocacy = advocacyOptions.find((option) => option === key);
  if (canonicalAdvocacy) {
    return canonicalAdvocacy
      .split(" ")
      .map((word) => word.charAt(0).toUpperCase() + word.slice(1))
      .join(" ");
  }
  return advocacy
    .split(/[\s_-]+/)
    .map((word) => (word ? word.charAt(0).toUpperCase() + word.slice(1).toLowerCase() : ""))
    .join(" ");
};

export const formatBudgetPurposeCategory = (category?: string | null): string => {
  if (!category) return "";
  const normalized = category.trim().replace(/\s+/g, " ").toLowerCase();
  const canonicalAdvocacy = advocacyOptions.find((advocacy) => advocacy === normalized);
  return canonicalAdvocacy ? formatAdvocacyLabel(canonicalAdvocacy) : category.trim();
};

export const requiredDocumentTypes: RequiredDocumentType[] = [
  {
    id: "constitution-bylaws",
    name: "Constitution and By-Laws",
    description: "The organization’s governing document outlining its constitution and by-laws.",
    templateUrl: "storage://template-files/71b2fc44-1e9a-4ac2-bfb9-46517e36edbf/1782457726429-Constitution-and-By-Laws.pdf",
    sortOrder: 1,
    isRequired: true,
    isActive: true,
    templateScope: "document_submission",
    templateCategories: ["yorp"],
  },
  {
    id: "yorp-form-b",
    name: "NYC YORP Registration Form (Form B)",
    description: "The official National Youth Commission (NYC) form required for YORP registration.",
    templateUrl: "storage://template-files/ccc94b3a-1f52-44bf-ac53-8b9934a4ec3b/1782457914472-2026-NYC-YORP-Registration-Form--Form-B-.docx.pdf",
    sortOrder: 2,
    isRequired: true,
    isActive: true,
    templateScope: "document_submission",
    templateCategories: ["yorp"],
  },
  {
    id: "yorp-officers-adviser",
    name: "YORP Directory of Officers and Adviser",
    description: "A document listing the organization’s officers and advisers for the current year.",
    templateUrl: "storage://template-files/0ca00e3b-4878-481b-9879-094e30971f29/1782457877767-YORP-Directory-of-Officers-and-Adviser.docx.pdf",
    sortOrder: 3,
    isRequired: true,
    isActive: true,
    templateScope: "document_submission",
    templateCategories: ["yorp"],
  },
  {
    id: "yorp-members",
    name: "YORP List of Members in Good Standing",
    description: "A document listing the organization’s members who are in good standing.",
    templateUrl: "storage://template-files/b1654a41-4952-4317-809d-dcb8468f2e5b/1782457784062-2026-YORP-List-of-Members-in-Good-Standing.xlsx",
    sortOrder: 4,
    isRequired: true,
    isActive: true,
    templateScope: "document_submission",
    templateCategories: ["yorp"],
  },
  {
    id: "pcydo-form-a",
    name: "Pasig City YORP Registration Form (Form A)",
    description: "The official Pasig City form required for YORP registration.",
    templateUrl: "storage://template-files/3c3266f9-eca2-4bd0-bf66-f9d81783a177/1782457831129-Pasig-City-YORP-Registration-Form--Form-A-.pdf",
    sortOrder: 5,
    isRequired: true,
    isActive: true,
    templateScope: "document_submission",
    templateCategories: ["yorp"],
  },
  {
    id: "pcydo-data-request",
    name: "PCYDO YORP Data Request Form",
    description: "A form for requesting data on organizations registered under the Youth Organization Registration Program (YORP).",
    templateUrl: "storage://template-files/c8cabd2b-b0b8-4cbc-9e1b-f5f4f3b4bb6f/1782457810343-PCYDO-YORP-Data-Request-Form.docx.pdf",
    sortOrder: 6,
    isRequired: true,
    isActive: true,
    scope: "registration",
    templateScope: "document_submission",
    templateCategories: ["data_form"],
  },
];

export const otherDocumentTypes: RequiredDocumentType[] = [
  {
    id: "move-guidelines",
    name: "MOVE Guidelines",
    description: "A document outlining the guidelines and requirements for participation in the Mobility Opportunity for Valuable Exchange (MOVE) Program.",
    templateUrl: "storage://template-files/fad7287a-2cd1-4d7a-a770-ff3f37a62ee1/1782360879920--COPY--MOVE-Guidelines-2026.pdf",
    sortOrder: 10,
    isRequired: false,
    isActive: true,
    templateScope: "other",
    templateCategories: ["move"],
  },
  {
    id: "move-registration-form",
    name: "MOVE Registration Form",
    description: "A form for individuals or organizations to register for participation in the Mobility Opportunity for Valuable Exchange (MOVE) Program.",
    templateUrl: "storage://template-files/af3763b1-1e81-4858-92c6-b6635b1ccc20/1782364656443-PCYDO_MOVE-Application-Form.pdf",
    sortOrder: 11,
    isRequired: false,
    isActive: true,
    templateScope: "other",
    templateCategories: ["move"],
  },
];

export const userNavigationGroups: PortalNavGroup[] = [
  {
    id: "getting-started",
    label: "Home",
    items: [{ id: "dashboard", label: "Dashboard", icon: LayoutDashboard }],
  },
  {
    id: "compliance-workflow",
    label: "Compliance",
    items: [
      { id: "document-submission", label: "YORP Registration", icon: FileText },
    ],
  },
  {
    id: "participation",
    label: "Participation",
    items: [{ id: "ypop", label: "YPOP Participation", icon: Medal }],
  },
  {
    id: "grants-incentives",
    label: "Grants & Incentives",
    items: [
      { id: "budget-request", label: "Budget Request", icon: ClipboardList },
      { id: "liquidation-reporting", label: "Liquidation Report", icon: CalendarDays },
    ],
  },
  {
    id: "information-resources",
    label: "Information & Resources",
    items: [
      { id: "templates", label: "Forms and Templates", icon: FileText },
      { id: "news-releases", label: "News Releases", icon: Megaphone },
    ],
  },
];

// Shown in Compliance only once the organization is verified (nothing to renew before that).
export const yorpRenewalNavItem = { id: "organization-renewal", label: "YORP Renewal", icon: RefreshCw };

export const userNavigation = userNavigationGroups.flatMap((group) => group.items);

export const userRouteMap: Record<string, string> = {
  dashboard: "/dashboard",
  "organization-profile": "/organization-profile",
  "document-submission": "/document-submission",
  "organization-renewal": "/organization-renewal",
  renewals: "/renewals",
  "budget-request": "/budget-request",
  "liquidation-reporting": "/liquidation-reporting",
  "news-releases": "/portal-news-releases",
  "compliance-status": "/compliance-status",
  notifications: "/notifications",
  ypop: "/ypop",
  templates: "/templates",
};

export const adminNavigationGroups: PortalNavGroup[] = [
  {
    id: "main",
    label: "",
    items: [
      { id: "overview", label: "Overview", icon: LayoutDashboard },
    ],
  },
  {
    id: "organizations",
    label: "Organizations",
    items: [
      { id: "registrations", label: "Registration Review", icon: ClipboardCheck },
      { id: "renewals", label: "Renewals", icon: RefreshCw },
      { id: "yorp-registry", label: "YORP Registry", icon: ClipboardList },
    ],
  },
  {
    id: "budget-finance",
    label: "Budget & Finance",
    items: [
      { id: "budget-utilization", label: "Budget Requests", icon: Wallet },
      { id: "liquidation-monitoring", label: "Liquidation Reports", icon: CalendarCheck },
      { id: "budget-monitoring", label: "Budget Tracking", icon: BarChart3 },
    ],
  },
  {
    id: "incentives",
    label: "Grants & Incentives",
    items: [
      { id: "ypop-validation", label: "YPOP Validation", icon: Medal },
    ],
  },
  {
    id: "content",
    label: "Content",
    items: [
      { id: "news-releases", label: "News Releases", icon: Megaphone },
      { id: "templates", label: "Templates", icon: FileText },
    ],
  },
  {
    id: "system",
    label: "System",
    items: [
      { id: "inquiries", label: "Inquiries", icon: Mail },
      { id: "notifications", label: "Notifications", icon: Bell },
      { id: "activity-logs", label: "Activity Logs", icon: FileCheck2 },
    ],
  },
];

export const adminNavigation = adminNavigationGroups.flatMap((group) => group.items);

export type AccreditationPersistedStatus = "active" | "superseded" | "revoked";
export type AccreditationDerivedStatus = "active" | "expiring_soon" | "expired" | "superseded" | "revoked";
export type AccreditationStatus = AccreditationDerivedStatus;

export type OrganizationAccreditationRecord = {
  id: string;
  organizationId: string;
  termNumber: number;
  startDate: string;
  endDate: string;
  certificateUrn: string;
  status: AccreditationPersistedStatus;
  isLegacyInferred: boolean;
  approvedBy: string | null;
  approvedAt: string;
  createdAt: string;
  revokedAt?: string | null;
  revocationReason?: string | null;
};

export type RenewalApplicationStatus =
  | "draft"
  | "submitted"
  | "under_review"
  | "needs_revision"
  | "resubmitted"
  | "approved"
  | "rejected";

export type OrganizationRenewalRecord = {
  id: string;
  organizationId: string;
  cycleNumber: number;
  currentAccreditationId: string;
  certificateUrn?: string | null;
  status: RenewalApplicationStatus;
  submittedAt: string | null;
  reviewedBy: string | null;
  reviewedAt: string | null;
  adminRemarks: string | null;
  revisionRequestedAt?: string | null;
  revisionDueAt?: string | null;
  revisionLocked?: boolean;
  revisionLockedAt?: string | null;
  revisionUnlockedAt?: string | null;
  revisionUnlockedBy?: string | null;
  createdAt: string;
  updatedAt: string;
};

export type YorpQuarterlyMetrics = {
  registered_verified_at_quarter_end: number;
  applications_received: number;
  applications_approved: number;
  approval_rate: number | null;
};

export type YorpMajorClassificationBreakdown = {
  label: string;
  count: number;
  percentage: number;
};

export type YorpSubClassificationBreakdown = {
  label: string;
  count: number;
  percentage: number;
};

export type YorpOrganizationalLevelBreakdown = {
  label: string;
  count: number;
  percentage: number;
};

export type YorpAdvocacyBreakdown = {
  theme: string;
  count: number;
  percentage: number;
};

export type YorpDistrictBreakdown = {
  district: string;
  count: number;
  percentage: number;
};

export type YorpBarangayBreakdown = {
  ordinal: string;
  barangay: string;
  district: string;
  count: number;
  percentage: number;
};

export type YorpGeographyBreakdown = {
  districts: YorpDistrictBreakdown[];
  barangays: YorpBarangayBreakdown[];
};

export type YorpQuarterlyDisaggregation = {
  major_classification: YorpMajorClassificationBreakdown[];
  sub_classification: YorpSubClassificationBreakdown[];
  organizational_level: YorpOrganizationalLevelBreakdown[];
  advocacy_themes: YorpAdvocacyBreakdown[];
  geography: YorpGeographyBreakdown;
};

export type YorpQuarterlyReportMetadata = {
  classification_note: string;
  organizational_level_note: string;
  advocacy_note: string;
  generated_at: string;
};

export type YorpQuarterlyReport = {
  year: number;
  quarter: number;
  timezone: string;
  quarter_start: string;
  quarter_end: string;
  quarter_end_date: string;
  metrics: YorpQuarterlyMetrics;
  disaggregation: YorpQuarterlyDisaggregation;
  metadata: YorpQuarterlyReportMetadata;
};

export type StructuredPersonName = {
  firstName: string;
  middleName?: string;
  lastName: string;
  suffix?: string;
};

export type StructuredAddress = {
  unitBuilding?: string;
  street: string;
  subdivision?: string;
  barangay: string;
  city: string;
  province: string;
  zipCode?: string;
};

export type OrganizationProfile = {
  id: string;
  referenceId: string;
  userId: string;
  organizationName: string;
  organizationEmail: string;
  additionalEmails?: string[];
  contactNumber: string;
  additionalContactNumbers?: string[];
  district: string;
  barangay: string;
  isExistingOrganization: boolean;
  organizationIdentifierNumber: string;
  registrationType: RegistrationType;
  urn: string;
  urnNormalized: string;
  urnReviewStatus: UrnReviewStatus;
  urnAdminRemarks: string;
  urnReviewedBy: string;
  urnReviewedAt: string;
  verificationMethod: VerificationMethod;
  majorClassification: MajorClassification | "";
  subClassification: SubClassification | "";
  advocacies: Advocacy[];
  // Structured Person Names
  representativeFirstName?: string;
  representativeMiddleName?: string;
  representativeLastName?: string;
  representativeSuffix?: string;
  adviserFirstName?: string;
  adviserMiddleName?: string;
  adviserLastName?: string;
  adviserSuffix?: string;
  // Legacy person name compatibility fields (auto-synchronized)
  adviserName: string;
  representativeName: string;
  // Structured Address
  addressUnitBuilding?: string;
  addressStreet?: string;
  addressSubdivision?: string;
  addressBarangay?: string;
  addressCity?: string;
  addressProvince?: string;
  addressZipCode?: string;
  // Legacy address compatibility field (auto-synchronized)
  address: string;
  facebookPageUrl: string;
  profileImageUrl?: string;
  directoryVisibility?: boolean;
  directoryShowRepresentative?: boolean;
  directoryShowAdviser?: boolean;
  profileStatus: ProfileStatus;
  verifiedAt: string;
  internalNotes: string;
  yorpRegisteredYear: number | null;
  yorpRenewedYear: number | null;
  currentAccreditationId?: string | null;
  accreditationStartDate?: string | null;
  accreditationExpiresAt?: string | null;
  accreditationStatus?: AccreditationStatus | null;
  isRenewalTestAccount?: boolean;
  isSeededSampleData?: boolean;
  seedBatch?: string | null;
  seedSourceYear?: number | null;
  seedSourceRecordNumber?: number | null;
  createdAt: string;
  updatedAt: string;
};

/**
 * Canonical Person-Name Display Formatter
 * Input: { firstName, middleName?, lastName, suffix? } | string | null
 * Produces clean display names:
 * - "Christopher Natada"
 * - "Christopher Miguel Natada"
 * - "Christopher Natada Jr."
 * - "Christopher Miguel Natada Jr."
 */
export function formatPersonName(
  person?:
    | {
        firstName?: string | null;
        middleName?: string | null;
        lastName?: string | null;
        suffix?: string | null;
      }
    | string
    | null,
  fallback = ""
): string {
  if (!person) return fallback;
  if (typeof person === "string") {
    const trimmed = person.trim();
    return trimmed || fallback;
  }
  const parts = [
    person.firstName?.trim(),
    person.middleName?.trim(),
    person.lastName?.trim(),
    person.suffix?.trim(),
  ].filter(Boolean) as string[];

  if (parts.length === 0) return fallback;
  return parts.join(" ");
}

/**
 * Canonical Address Formatter
 * Formats structured or legacy address into a single-line or multi-line address.
 * Omits missing components and prevents "undefined", "null", "N/A", or duplicate commas.
 */
export function formatAddress(
  address?:
    | {
        unitBuilding?: string | null;
        street?: string | null;
        subdivision?: string | null;
        barangay?: string | null;
        city?: string | null;
        province?: string | null;
        zipCode?: string | null;
      }
    | string
    | null,
  fallback = "",
  mode: "single-line" | "multi-line" = "single-line"
): string {
  if (!address) return fallback;
  if (typeof address === "string") {
    const trimmed = address.trim();
    return trimmed && trimmed.toUpperCase() !== "N/A" ? trimmed : fallback;
  }

  const parts: string[] = [];
  const add = (val?: string | null) => {
    if (!val) return;
    const clean = val.trim();
    if (clean && clean.toUpperCase() !== "N/A" && clean.toLowerCase() !== "null" && clean.toLowerCase() !== "undefined") {
      parts.push(clean);
    }
  };

  add(address.unitBuilding);
  add(address.street);
  add(address.subdivision);
  add(address.barangay);
  add(address.city);
  add(address.province);
  add(address.zipCode);

  if (parts.length === 0) return fallback;
  return mode === "multi-line" ? parts.join("\n") : parts.join(", ");
}

/**
 * Returns all organization contact emails (primary official email first, followed by additional emails).
 */
export function getAllOrganizationEmails(profile?: Partial<OrganizationProfile> | null): string[] {
  if (!profile) return [];
  const primary = profile.organizationEmail?.trim() || "";
  const additional = (profile.additionalEmails || []).map((e) => e.trim()).filter(Boolean);
  return primary ? [primary, ...additional.filter((e) => e.toLowerCase() !== primary.toLowerCase())] : additional;
}

/**
 * Returns all organization contact numbers (primary contact first, followed by additional numbers).
 */
export function getAllOrganizationContactNumbers(profile?: Partial<OrganizationProfile> | null): string[] {
  if (!profile) return [];
  const primary = profile.contactNumber?.trim() || "";
  const additional = (profile.additionalContactNumbers || []).map((c) => c.trim()).filter(Boolean);
  const primaryDigits = primary.replace(/\D/g, "");
  return primary
    ? [primary, ...additional.filter((c) => c.replace(/\D/g, "") !== primaryDigits)]
    : additional;
}

export function getRepresentativeDisplayName(
  profile?: Partial<OrganizationProfile> | null,
  fallback = "Unassigned Head of Organization"
): string {
  if (!profile) return fallback;
  if (profile.representativeFirstName?.trim() || profile.representativeLastName?.trim()) {
    return formatPersonName(
      {
        firstName: profile.representativeFirstName,
        middleName: profile.representativeMiddleName,
        lastName: profile.representativeLastName,
        suffix: profile.representativeSuffix,
      },
      fallback
    );
  }
  return formatPersonName(profile.representativeName, fallback);
}

export function getAdviserDisplayName(
  profile?: Partial<OrganizationProfile> | null,
  fallback = "Unassigned Adviser"
): string {
  if (!profile) return fallback;
  if (profile.adviserFirstName?.trim() || profile.adviserLastName?.trim()) {
    return formatPersonName(
      {
        firstName: profile.adviserFirstName,
        middleName: profile.adviserMiddleName,
        lastName: profile.adviserLastName,
        suffix: profile.adviserSuffix,
      },
      fallback
    );
  }
  return formatPersonName(profile.adviserName, fallback);
}

export function getOrganizationAddressDisplay(
  profile?: Partial<OrganizationProfile> | null,
  fallback = "Address not provided",
  mode: "single-line" | "multi-line" = "single-line"
): string {
  if (!profile) return fallback;
  if (profile.addressStreet?.trim() || profile.addressBarangay?.trim() || profile.addressUnitBuilding?.trim()) {
    return formatAddress(
      {
        unitBuilding: profile.addressUnitBuilding,
        street: profile.addressStreet,
        subdivision: profile.addressSubdivision,
        barangay: profile.addressBarangay || profile.barangay,
        city: profile.addressCity || "Pasig City",
        province: profile.addressProvince || "Metro Manila",
        zipCode: profile.addressZipCode,
      },
      fallback,
      mode
    );
  }
  return formatAddress(profile.address, fallback, mode);
}

export type SubmissionFile = {
  id: string;
  submissionId: string;
  documentTypeId: string;
  documentTypeName?: string;
  fileName: string;
  fileUrl: string;
  fileType: string;
  fileSize: number;
  validationStatus: "correct" | "needs_reupload" | "missing" | "mismatch";
  adminStatus: DocumentSubmissionStatus;
  adminRemarks: string;
  userRemarks?: string;
  revisionRequestedAt?: string | null;
  revisionDueAt?: string | null;
  revisionLocked?: boolean;
  revisionUnlockedAt?: string | null;
  revisionUnlockedBy?: string | null;
  revisionHistory?: Array<{
    action?: string;
    adminRemarks?: string;
    changedAt?: string;
    previousFileName?: string;
    previousFileType?: string;
    previousFileSize?: number;
    previousFileUrl?: string;
    previousStatus?: string;
    reviewedAt?: string;
    revisionDueAt?: string | null;
  }>;
  uploadedAt: string;
  reviewedAt: string;
  createdAt: string;
  updatedAt: string;
};

export type DocumentSubmission = {
  id: string;
  organizationId: string;
  submittedBy: string;
  status: DocumentSubmissionStatus;
  userConfirmed: boolean;
  submissionScope?: "registration" | "renewal";
  renewalId?: string | null;
  submittedAt: string;
  reviewedBy: string;
  reviewedAt: string;
  overallRemarks: string;
  revisionRequestedAt?: string | null;
  revisionDueAt?: string | null;
  revisionLocked?: boolean;
  revisionLockedAt?: string | null;
  revisionUnlockedAt?: string | null;
  revisionUnlockedBy?: string | null;
  createdAt: string;
  updatedAt: string;
};

export type BudgetRequestFileAdminStatus = "submitted" | "under_admin_review" | "approved_green" | "needs_revision" | "rejected_red";

export type BudgetRequestFile = {
  id: string;
  budgetRequestId: string;
  fileName: string;
  fileUrl: string;
  fileType: string;
  fileSize: number;
  uploadedAt: string;
  createdAt: string;
  adminStatus: BudgetRequestFileAdminStatus;
  adminRemarks: string;
};

export type BudgetRequest = {
  id: string;
  organizationId: string;
  submittedBy: string;
  activityTitle: string;
  activityDescription: string;
  activityDate: string;
  /** Saved answers of the YPOP Project Proposal template (see budget-proposal.ts). */
  proposalForm?: unknown;
  requestedAmount: number;
  approvedAmount: number;
  releasedAmount: number;
  releaseDate: string;
  purposeCategory: string;
  fiscalYear?: number;
  status: BudgetRequestStatus;
  remarks: string;
  adminRemarks: string;
  goSignalAt: string;
  hardCopySubmittedAt: string;
  revisionRequestedAt?: string | null;
  revisionDueAt?: string | null;
  revisionLocked?: boolean;
  revisionLockedAt?: string | null;
  revisionUnlockedAt?: string | null;
  revisionUnlockedBy?: string | null;
  createdAt: string;
  updatedAt: string;
  userNote?: string;
  revisionHistory?: Array<{ action: string; adminRemarks: string; changedAt: string; revisionDueAt?: string | null }>;
  budgetRequestType?: BudgetRequestType;
  ypopEntryId?: string;
  isSeededSampleData?: boolean;
  seedBatch?: string | null;
  publicRecordCode?: string;
};

export type AnnualBudgetAllocation = {
  id: string;
  fiscalYear: number;
  totalAmount: number;
  statutoryBaselineNotes?: string | null;
  isActive: boolean;
  createdAt?: string;
  updatedAt?: string;
};

export type BudgetPurposeCategory = {
  id: string;
  name: string;
  description?: string | null;
  sortOrder: number;
  isActive: boolean;
};

export type BudgetCategorySummary = {
  category: string;
  approvedAmount: number;
  releasedAmount: number;
  requestCount: number;
  isSeededSampleData?: boolean;
  seedBatch?: string | null;
};

export type BudgetMonitoringSummary = {
  fiscalYear: number;
  isConfigured: boolean;
  totalFyBudget: number | null;
  statutoryBaselineNotes: string | null;
  approvedBudget: number;
  releasedBudget: number;
  liquidatedBudget: number;
  pendingDisbursement: number;
  activeInField: number;
  remainingHeadroom: number | null;
  isDeficit: boolean;
  deficitAmount: number;
  totalRequests: number;
  releasedRequests: number;
  liquidatedRequests: number;
  categoryBreakdown: BudgetCategorySummary[];
};

export type PublicPurposeCategory = {
  category: string;
  amount: number;
  percentage: number;
};

export type PublicDistrictAllocation = {
  district: string;
  amount: number;
  percentage: number;
};

export type PublicBudgetBarangayAllocation = {
  barangay: string;
  district: "District I" | "District II";
  approvedAmount: number;
  releasedAmount: number;
  liquidatedAmount: number;
  organizationCount?: number;
  releasedBudgetCount?: number;
};

export type PublicBudgetSummary = {
  fiscalYear: number;
  isConfigured: boolean;
  annualBudget: number | null;
  approvedBudget: number;
  releasedBudget: number;
  liquidatedBudget: number;
  remainingHeadroom: number | null;
  isDeficit: boolean;
  deficitAmount: number;
  percentCommitted: number | null;
  percentReleased: number | null;
  percentLiquidated: number | null;
  purposeCategories: PublicPurposeCategory[];
  districtAllocations?: PublicDistrictAllocation[];
  /** Approved amounts whose purpose does not match the organization's selected CYP. */
  unmappedPurposeAmount?: number;
  /** Approved amounts without a canonical District I or District II profile mapping. */
  unassignedDistrictAmount?: number;
  availableFiscalYears?: number[];
  lastUpdated: string;
};

export type LiquidationReportFile = {
  id: string;
  liquidationReportId: string;
  fileName: string;
  fileUrl: string;
  fileType: string;
  fileSize: number;
  uploadedAt: string;
  createdAt: string;
  adminStatus: BudgetRequestFileAdminStatus;
  adminRemarks: string;
};

export type LiquidationReport = {
  id: string;
  certificateReference?: string | null;
  budgetRequestId: string;
  organizationId: string;
  submittedBy: string;
  status: LiquidationStatus;
  remarks: string;
  goSignalAt: string;
  deadlineAt: string;
  hardCopySubmittedAt: string;
  completedAt: string;
  revisionRequestedAt?: string | null;
  revisionDueAt?: string | null;
  revisionLocked?: boolean;
  revisionLockedAt?: string | null;
  revisionUnlockedAt?: string | null;
  revisionUnlockedBy?: string | null;
  createdAt: string;
  updatedAt: string;
  revisionHistory?: Array<{ action: string; adminRemarks: string; changedAt: string; revisionDueAt?: string | null }>;
  isSeededSampleData?: boolean;
  seedBatch?: string | null;
  publicRecordCode?: string;
};

export type PublicBudgetSource = {
  id: string;
  fiscalYear: number;
  amount: number;
  purpose: string;
  sortOrder: number;
  createdAt: string;
  updatedAt: string;
};

export type PublicBudgetSnapshotSettings = {
  defaultFiscalYear: number | null;
  allowFiscalYearSwitch: boolean;
  showUtilizationProgress: boolean;
  showTotalFyBudget: boolean;
  showApprovedBudget: boolean;
  showReleasedBudget: boolean;
  showLiquidatedBudget: boolean;
  showAllocationBreakdown: boolean;
  updatedAt: string;
};

export type NewsRelease = {
  id: string;
  title: string;
  description: string;
  facebookPostUrl: string;
  previewImageUrl?: string;
  datePosted: string;
  visibilityStatus: VisibilityStatus;
  category?: string | null;
  createdBy: string;
  createdAt: string;
  updatedAt: string;
};

export type TransparencyPost = {
  id: string;
  title: string;
  description: string;
  category: string;
  attachmentUrl: string;
  visibilityStatus: VisibilityStatus;
  postDate: string;
  createdBy: string;
  createdAt: string;
  updatedAt: string;
};

export type ComplianceRemark = {
  id: string;
  organizationId: string;
  relatedType: string;
  relatedId: string;
  remarkType: string;
  consequenceType: string;
  message: string;
  status: string;
  createdBy: string;
  resolvedBy: string;
  resolvedAt: string;
  createdAt: string;
  updatedAt: string;
};

export type NotificationRecord = {
  id: string;
  userId: string;
  organizationId: string;
  title: string;
  message: string;
  type: string;
  relatedType: string;
  relatedId: string;
  isRead: boolean;
  createdAt: string;
};

export type ActivityLog = {
  id: string;
  actorUserId: string;
  organizationId: string;
  action: string;
  relatedType: string;
  relatedId: string;
  description: string;
  createdAt: string;
  organizationName?: string;
  metadata?: Record<string, unknown>;
};

export type AdminRoleRecord = {
  id: number;
  code: string;
  label: string;
  permissionCodes: string[];
};

export type AdministratorRecord = {
  id: string;
  displayName: string;
  email: string;
  username: string;
  roleCode: string | null;
  roleLabel: string | null;
  unitCode: string | null;
  unitLabel: string | null;
  isActive: boolean;
  isPasswordSet: boolean;
  lastActiveAt: string | null;
};

export type PublicOrganizationDirectoryItem = {
  organizationId: string;
  organizationName: string;
  profileImageUrl: string;
  majorClassification: string;
  subClassification: string;
  district: string;
  barangay: string;
  advocacies: string[];
  facebookPageUrl: string;
  verifiedAt: string;
  yorpRegisteredYear: number | null;
  representativeName: string;
  adviserName: string;
};

export type PublicOrganizationActivity = {
  id: string;
  name: string;
  date: string;
  venue: string;
  kind: "city_led" | "organization_led";
};

export type InquiryRecord = {
  id: string;
  inquiryCode?: string;
  organizationId: string;
  submittedBy: string;
  submitterName: string;
  organizationName: string;
  email: string;
  subject: string;
  description: string;
  status: InquiryStatus;
  adminRemarks: string;
  reviewedAt: string;
  createdAt: string;
  updatedAt: string;
};

export const INQUIRY_CATEGORY_OPTIONS = ["YORP", "YPOP", "Budget Request", "Liquidation Report", "General"] as const;
export type InquiryCategory = (typeof INQUIRY_CATEGORY_OPTIONS)[number];

export const DEFAULT_NEWS_CATEGORIES = ["YORP", "YPOP", "MOVE"] as const;
export const NEWS_CATEGORY_OPTIONS = DEFAULT_NEWS_CATEGORIES;
export type NewsCategory = string;

export interface NewsCategoryRecord {
  id: string;
  name: string;
  normalizedName: string;
  isSystem: boolean;
  createdAt?: string;
  updatedAt?: string;
}

export const INITIAL_NEWS_CATEGORIES: NewsCategoryRecord[] = [
  { id: "system-cat-yorp", name: "YORP", normalizedName: "yorp", isSystem: true },
  { id: "system-cat-ypop", name: "YPOP", normalizedName: "ypop", isSystem: true },
  { id: "system-cat-move", name: "MOVE", normalizedName: "move", isSystem: true },
];

export const getNewsCategoryUsage = (
  categoryNameOrNormalized: string,
  newsReleases: Array<Pick<NewsRelease, "category">> = [],
): number => {
  const target = categoryNameOrNormalized.trim().toLowerCase().replace(/\s+/g, " ");
  if (!target) return 0;
  return newsReleases.filter((item) => {
    if (!item.category || typeof item.category !== "string") return false;
    const itemNorm = item.category.trim().toLowerCase().replace(/\s+/g, " ");
    return itemNorm === target;
  }).length;
};

export const buildAdminNewsCategoryOptions = (
  newsCategories: NewsCategoryRecord[] = [],
  newsReleases: Array<Pick<NewsRelease, "category">> = [],
): NewsCategoryRecord[] => {
  const seen = new Set<string>();
  const result: NewsCategoryRecord[] = [];

  // 1. Ensure system categories are present and first
  for (const sys of INITIAL_NEWS_CATEGORIES) {
    const existing = newsCategories.find((c) => c.normalizedName === sys.normalizedName);
    const cat = existing ?? sys;
    seen.add(cat.normalizedName);
    result.push(cat);
  }

  // 2. Add registered custom categories from persistent registry
  for (const cat of newsCategories) {
    if (!seen.has(cat.normalizedName)) {
      seen.add(cat.normalizedName);
      result.push(cat);
    }
  }

  // 3. Fallback: Any category present in newsReleases not yet registered
  for (const nr of newsReleases) {
    if (!nr.category) continue;
    const trimmed = nr.category.trim();
    const normalized = trimmed.toLowerCase().replace(/\s+/g, " ");
    if (normalized && !seen.has(normalized)) {
      seen.add(normalized);
      result.push({
        id: `legacy-${normalized}`,
        name: trimmed,
        normalizedName: normalized,
        isSystem: false,
      });
    }
  }

  return result;
};

export interface FacebookUrlValidationResult {
  isValid: boolean;
  error?: string;
}

export const validateFacebookPostUrl = (rawUrl?: string | null): FacebookUrlValidationResult => {
  if (!rawUrl || typeof rawUrl !== "string") {
    return { isValid: false, error: "Facebook post URL is required." };
  }

  const trimmed = rawUrl.trim();
  if (!trimmed) {
    return { isValid: false, error: "Facebook post URL is required." };
  }

  let parsed: URL;
  try {
    parsed = new URL(trimmed);
  } catch {
    return {
      isValid: false,
      error: "Please enter a valid URL (e.g. https://www.facebook.com/...).",
    };
  }

  if (parsed.protocol !== "https:") {
    return {
      isValid: false,
      error: "Facebook post URL must use secure HTTPS (https://).",
    };
  }

  const hostname = parsed.hostname.toLowerCase();
  const isFbWatch = hostname === "fb.watch" || hostname === "www.fb.watch";
  const isFacebook =
    hostname === "facebook.com" ||
    hostname.endsWith(".facebook.com");

  if (!isFbWatch && !isFacebook) {
    return {
      isValid: false,
      error: "Please enter a valid Facebook URL (facebook.com or fb.watch).",
    };
  }

  const pathname = parsed.pathname;
  const searchParams = parsed.searchParams;

  if (isFbWatch) {
    const cleanPath = pathname.replace(/^\/+|\/+$/g, "");
    if (!cleanPath) {
      return {
        isValid: false,
        error: "Please enter a valid Facebook Watch video link (e.g. https://fb.watch/xxxxxx).",
      };
    }
    return { isValid: true };
  }

  const hasValidQuery =
    ((pathname === "/permalink.php" || pathname === "/story.php") &&
      (searchParams.has("story_fbid") || searchParams.has("id") || searchParams.has("fbid"))) ||
    (pathname.startsWith("/photo") && searchParams.has("fbid")) ||
    (pathname.startsWith("/watch") && searchParams.has("v"));

  if (hasValidQuery) {
    return { isValid: true };
  }

  const postPathPatterns = [
    /\/(?:posts|videos|photos)\/[a-zA-Z0-9_.-]+/i,
    /\/posts\/pfbid[a-zA-Z0-9]+/i,
    /\/share\/(?:p|v|[a-zA-Z0-9_-]+)(?:\/[a-zA-Z0-9_.-]+)?/i,
    /\/groups\/[a-zA-Z0-9_.-]+\/(?:posts|permalink)\/[a-zA-Z0-9_.-]+/i,
    /\/p\/[a-zA-Z0-9_.-]+/i,
    /\/[a-zA-Z0-9_.-]+\/activity\/[a-zA-Z0-9_.-]+/i,
  ];

  const hasMatchingPath = postPathPatterns.some((pattern) => pattern.test(pathname));

  if (!hasMatchingPath) {
    return {
      isValid: false,
      error: "Please enter a direct link to a Facebook post, video, photo, or share permalink.",
    };
  }

  return { isValid: true };
};

export const deriveNewsCategories = (
  newsReleases: Array<Pick<NewsRelease, "category">>,
  customCategories: string[] = [],
): string[] => {
  const seen = new Set<string>();
  const result: string[] = [];

  const add = (cat?: string | null) => {
    if (!cat || typeof cat !== "string") return;
    const trimmed = cat.trim();
    if (!trimmed) return;
    const lower = trimmed.toLowerCase();
    if (!seen.has(lower)) {
      seen.add(lower);
      result.push(trimmed);
    }
  };

  for (const item of newsReleases) {
    add(item.category);
  }

  for (const cat of customCategories) {
    add(cat);
  }

  if (result.length === 0) {
    for (const def of DEFAULT_NEWS_CATEGORIES) {
      add(def);
    }
  }

  return result;
};

export const validateNewCategory = (
  name: string,
  existingCategories: string[],
): { isValid: boolean; normalizedName: string; error?: string } => {
  const normalized = name.trim().replace(/\s+/g, " ");
  if (!normalized) {
    return { isValid: false, normalizedName: "", error: "Category name cannot be empty." };
  }
  if (normalized.length > 50) {
    return { isValid: false, normalizedName: normalized, error: "Category name must be 50 characters or less." };
  }
  const lower = normalized.toLowerCase();
  const duplicate = existingCategories.find((cat) => cat.trim().toLowerCase() === lower);
  if (duplicate) {
    return {
      isValid: false,
      normalizedName: normalized,
      error: `Category "${normalized}" already exists as "${duplicate}".`,
    };
  }
  return { isValid: true, normalizedName: normalized };
};


export const deriveInquiryCategory = (inquiry: Pick<InquiryRecord, "subject" | "description">): InquiryCategory => {
  const text = `${inquiry.subject} ${inquiry.description}`.toLowerCase();
  if (text.includes("yorp")) return "YORP";
  if (text.includes("ypop")) return "YPOP";
  if (text.includes("liquidat")) return "Liquidation Report";
  if (text.includes("budget")) return "Budget Request";
  return "General";
};

export const TEMPLATE_CATEGORY_PRIORITY = ["yorp", "ypop", "move", "data_form"] as const;
export type TemplateCategory = (typeof TEMPLATE_CATEGORY_PRIORITY)[number];

export const normalizeTemplateCategoryKey = (value: string): string =>
  value.trim().toLowerCase().replace(/[\s-]+/g, "_");

export const isSystemTemplateCategory = (categoryKey: string): boolean => {
  const normalized = normalizeTemplateCategoryKey(categoryKey);
  return (TEMPLATE_CATEGORY_PRIORITY as readonly string[]).includes(normalized);
};

export type TemplateCategoryUsage = {
  count: number;
  activeCount: number;
  archivedCount: number;
  templateNames: string[];
};

export const getTemplateCategoryUsage = (
  categoryKey: string,
  templates: Array<{
    name?: string;
    isActive?: boolean;
    templateActive?: boolean;
    templateCategories?: string[];
    templateCategory?: string[];
  }> = [],
): TemplateCategoryUsage => {
  const normalizedTarget = normalizeTemplateCategoryKey(categoryKey);
  if (!normalizedTarget) {
    return { count: 0, activeCount: 0, archivedCount: 0, templateNames: [] };
  }

  let activeCount = 0;
  let archivedCount = 0;
  const templateNames: string[] = [];

  for (const template of templates ?? []) {
    const rawCategories =
      Array.isArray(template.templateCategories) && template.templateCategories.length > 0
        ? template.templateCategories
        : Array.isArray(template.templateCategory) && template.templateCategory.length > 0
        ? template.templateCategory
        : [deriveTemplateCategory(template.name ?? "")];

    const normalizedCats = rawCategories
      .filter((c): c is string => typeof c === "string" && Boolean(c.trim()))
      .map(normalizeTemplateCategoryKey);

    if (normalizedCats.includes(normalizedTarget)) {
      const isActive =
        template.isActive !== undefined ? template.isActive : (template.templateActive ?? true);
      if (isActive) {
        activeCount++;
      } else {
        archivedCount++;
      }
      if (template.name) {
        templateNames.push(template.name);
      }
    }
  }

  return {
    count: activeCount + archivedCount,
    activeCount,
    archivedCount,
    templateNames,
  };
};

export const buildAdminTemplateCategoryOptions = (
  templates: Array<{
    name?: string;
    templateCategories?: string[];
    templateCategory?: string[];
  }> = [],
  customCategories: string[] = [],
): string[] => {
  const seen = new Set<string>();
  const systemKeys: string[] = [...TEMPLATE_CATEGORY_PRIORITY];
  systemKeys.forEach((key) => seen.add(key));

  const customKeys: string[] = [];

  for (const raw of customCategories ?? []) {
    if (!raw || typeof raw !== "string") continue;
    const normalized = normalizeTemplateCategoryKey(raw);
    if (normalized && !seen.has(normalized)) {
      seen.add(normalized);
      customKeys.push(normalized);
    }
  }

  for (const template of templates ?? []) {
    const rawList =
      Array.isArray(template.templateCategories) && template.templateCategories.length > 0
        ? template.templateCategories
        : Array.isArray(template.templateCategory) && template.templateCategory.length > 0
        ? template.templateCategory
        : [deriveTemplateCategory(template.name ?? "")];

    for (const raw of rawList) {
      if (!raw || typeof raw !== "string") continue;
      const normalized = normalizeTemplateCategoryKey(raw);
      if (normalized && !seen.has(normalized)) {
        seen.add(normalized);
        customKeys.push(normalized);
      }
    }
  }

  customKeys.sort((a, b) =>
    formatCanonicalCategoryLabel(a).localeCompare(formatCanonicalCategoryLabel(b)),
  );

  return [...systemKeys, ...customKeys];
};

export const deriveTemplateCategory = (name: string): TemplateCategory => {
  const text = name.toLowerCase();
  if (text.includes("yorp")) return "yorp";
  if (text.includes("ypop")) return "ypop";
  if (text.includes("move")) return "move";
  return "data_form";
};

export const CANONICAL_CATEGORY_DISPLAY_MAP: Record<string, string> = {
  yorp: "YORP",
  ypop: "YPOP",
  move: "MOVE",
  data_form: "Data Form",
};

export const formatCanonicalCategoryLabel = (raw?: string | null): string => {
  if (!raw || typeof raw !== "string") return "";
  const trimmed = raw.trim();
  if (!trimmed) return "";

  const key = normalizeTemplateCategoryKey(trimmed);
  if (CANONICAL_CATEGORY_DISPLAY_MAP[key]) {
    return CANONICAL_CATEGORY_DISPLAY_MAP[key];
  }

  // Preserve short uppercase acronyms (e.g. YORP, MOVE, SK)
  if (/^[A-Z0-9_-]+$/.test(trimmed) && trimmed.length <= 5) {
    return trimmed.replace(/_/g, " ").toUpperCase();
  }

  // Sensible Title Case for dynamic/future values (e.g. "new_category" -> "New Category")
  return trimmed
    .replace(/[_-]+/g, " ")
    .split(" ")
    .filter(Boolean)
    .map((word) => word.charAt(0).toUpperCase() + word.slice(1).toLowerCase())
    .join(" ");
};

export const formatTemplateCategoryLabel = (raw: string) => formatCanonicalCategoryLabel(raw);

export const formatTemplateCategoryDropdownLabel = (raw: string) => formatCanonicalCategoryLabel(raw);

export const formatPublicTemplateCategorySectionLabel = (raw?: string | null): string => {
  const key = normalizeTemplateCategoryKey(raw ?? "");
  const officialLabels: Record<string, string> = {
    yorp: "YOUTH ORGANIZATION REGISTRATION PROGRAM (YORP)",
    ypop: "YOUTH PARTICIPATION ORGANIZATION PASSPORT (YPOP)",
    move: "MOBILITY OPPORTUNITY FOR VALUABLE EXCHANGE (MOVE)",
    data_form: "DATA REQUEST FORMS",
  };

  return officialLabels[key] ?? formatCanonicalCategoryLabel(raw);
};

export const orderTemplateCategories = (categories: string[]) => {
  const safeCategories = (categories ?? []).filter((c): c is string => typeof c === "string" && Boolean(c.trim()));
  const seen = new Set<string>();
  const uniqueCategories: string[] = [];
  for (const cat of safeCategories) {
    const key = normalizeTemplateCategoryKey(cat);
    if (!seen.has(key)) {
      seen.add(key);
      uniqueCategories.push(cat.trim());
    }
  }

  const priorityKeys = ["yorp", "ypop", "move", "data_form"];

  const getPriorityIndex = (cat: string) => {
    const key = normalizeTemplateCategoryKey(cat);
    return priorityKeys.indexOf(key);
  };

  return uniqueCategories.sort((a, b) => {
    const idxA = getPriorityIndex(a);
    const idxB = getPriorityIndex(b);
    if (idxA !== -1 && idxB !== -1) return idxA - idxB;
    if (idxA !== -1) return -1;
    if (idxB !== -1) return 1;
    return formatCanonicalCategoryLabel(a).localeCompare(formatCanonicalCategoryLabel(b));
  });
};

export type TemplateRecord = RequiredDocumentType & {
  databaseId: string;
  templateDescription: string;
  templateActive: boolean;
  templateFileName: string;
  templateFileUrl: string;
  templateFileType: string;
  templateUploadedAt: string;
  templateFileSize: number | null;
  templateCategories: string[];
};

export const renameTemplateCategoryAssignments = (
  templates: TemplateRecord[],
  currentCategory: string,
  nextCategory: string,
): TemplateRecord[] => {
  const currentKey = normalizeTemplateCategoryKey(currentCategory);
  const nextKey = normalizeTemplateCategoryKey(nextCategory);
  if (!currentKey || !nextKey || currentKey === nextKey) return templates;

  const rename = (categories?: string[]) =>
    Array.isArray(categories)
      ? categories.map((value) =>
          normalizeTemplateCategoryKey(value) === currentKey ? nextKey : value,
        )
      : categories;

  return templates.map((template) => {
    const templateCategories = rename(template.templateCategories);
    const templateCategory = rename(template.templateCategory);
    if (templateCategories === template.templateCategories && templateCategory === template.templateCategory) {
      return template;
    }

    return {
      ...template,
      ...(templateCategories ? { templateCategories } : {}),
      ...(templateCategory ? { templateCategory } : {}),
    };
  });
};

export type YpopSubmissionDeletionReceipt = {
  operationId: string;
  organizationId: string;
  semester: string;
  entryIds: string[];
  participationIds: string[];
  orgActivityIds: string[];
  deletedAt: string;
};

export type LydoSeedState = {
  organizationProfiles: OrganizationProfile[];
  documentSubmissions: DocumentSubmission[];
  documentSubmissionFiles: SubmissionFile[];
  budgetRequests: BudgetRequest[];
  budgetRequestFiles: BudgetRequestFile[];
  liquidationReports: LiquidationReport[];
  liquidationReportFiles: LiquidationReportFile[];
  newsReleases: NewsRelease[];
  transparencyPosts: TransparencyPost[];
  complianceRemarks: ComplianceRemark[];
  notifications: NotificationRecord[];
  /** Exact unread total for the authenticated user; the notification list itself is bounded. */
  unreadNotificationCount?: number;
  /** Exact server-computed organization dashboard metrics; never persisted locally. */
  organizationDashboardSummary?: OrganizationPortalDashboardSummary | null;
  activityLogs: ActivityLog[];
  inquiries: InquiryRecord[];
  templates: TemplateRecord[];
  ypopEntries: YPOPEntry[];
  ypopFiles: YPOPFile[];
  ypopEventParticipations: YPOPEventParticipation[];
  ypopEventFiles: YPOPEventFile[];
  ypopOrgActivities: YPOPOrgActivity[];
  ypopOrgActivityFiles: YPOPOrgActivityFile[];
  ypopCityActivities: YPOPCityActivity[];
  ypopPeriods: YPOPPeriod[];
  ypopDeletionReceipts?: YpopSubmissionDeletionReceipt[];
  customTemplateCategories?: string[];
  newsCategories?: NewsCategoryRecord[];
};

export type OrganizationPortalDashboardSummary = {
  budgets: {
    totalCount: number;
    releasedCount: number;
    underReviewCount: number;
    revisionCount: number;
    draftCount: number;
    awaitingReleaseCount: number;
    releasedAmount: number;
    statusCounts: Record<string, number>;
  };
  liquidations: {
    totalCount: number;
    completedCount: number;
    underReviewCount: number;
    revisionCount: number;
    overdueCount: number;
    pendingUploadCount: number;
    pendingActionCount: number;
    nextDeadline: string | null;
    statusCounts: Record<string, number>;
  };
  latestBudget: { id: string; activityTitle: string; status: string; adminRemarks: string | null; createdAt: string } | null;
  latestBudgetRevision: { id: string; activityTitle: string; status: string; adminRemarks: string | null; createdAt: string } | null;
  latestAwaitingReleaseBudget: { id: string; activityTitle: string; status: string; adminRemarks: string | null; createdAt: string } | null;
  latestPendingBudget: { id: string; activityTitle: string; status: string; adminRemarks: string | null; createdAt: string } | null;
  latestAttentionLiquidation: { id: string; budgetRequestId: string; activityTitle: string; status: string; remarks: string | null; deadlineAt: string | null; createdAt: string } | null;
  latestUnsubmittedLiquidation: { id: string; budgetRequestId: string; activityTitle: string; status: string } | null;
  latestUnderReviewLiquidation: { id: string; budgetRequestId: string; activityTitle: string; status: string; remarks: string | null; deadlineAt: string | null; createdAt: string } | null;
};

export type OrganizationPortalPage<T> = {
  rows: T[];
  totalCount: number;
  page: number;
  pageSize: number;
  totalPages: number;
};

export type OrganizationPortalPageOptions = {
  page?: number;
  pageSize?: number;
  search?: string;
  statuses?: string[];
  sortBy?: string;
  sortDirection?: "asc" | "desc";
};

const nowIso = new Date().toISOString();

export const seedState: LydoSeedState = {
  organizationProfiles: [
    {
      id: "org-demo-001",
      userId: "user-demo-001",
      organizationName: "San Jose Youth Alliance",
      organizationEmail: "sjya@example.com",
      contactNumber: "",
      district: "District I",
      barangay: "San Jose",
      isExistingOrganization: false,
      organizationIdentifierNumber: "",
      majorClassification: "",
      subClassification: "",
      advocacies: [],
      adviserName: "",
      representativeName: "",
      addressUnitBuilding: "",
      addressStreet: "San Jose Community Road",
      addressSubdivision: "",
      addressBarangay: "San Jose",
      addressCity: "Pasig City",
      addressProvince: "Metro Manila",
      addressZipCode: "",
      address: "San Jose Community Road, San Jose, Pasig City, Metro Manila",
      facebookPageUrl: "",
      profileStatus: "verified",
      verifiedAt: "2026-03-15T08:00:00.000Z",
      internalNotes: "",
      yorpRegisteredYear: 2024,
      yorpRenewedYear: 2026,
      createdAt: "2026-02-01T09:00:00.000Z",
      updatedAt: "2026-02-01T09:00:00.000Z",
    },
    {
      id: "org-demo-002",
      userId: "user-demo-002",
      organizationName: "Malanday Youth Council",
      organizationEmail: "myc@example.com",
      contactNumber: "09189876543",
      district: "District II",
      barangay: "Manggahan",
      isExistingOrganization: true,
      organizationIdentifierNumber: "ML-YO-2024-007",
      majorClassification: "Youth Organization",
      subClassification: "school-based",
      advocacies: ["governance", "environment"],
      adviserName: "Mr. Roberto Aquino",
      representativeName: "Maria Santos",
      addressUnitBuilding: "",
      addressStreet: "456 Mabini Ave.",
      addressSubdivision: "",
      addressBarangay: "Manggahan",
      addressCity: "Pasig City",
      addressProvince: "Metro Manila",
      addressZipCode: "",
      address: "456 Mabini Ave., Manggahan, Pasig City, Metro Manila",
      facebookPageUrl: "",
      profileStatus: "pending_review",
      verifiedAt: "",
      internalNotes: "",
      yorpRegisteredYear: 2024,
      yorpRenewedYear: null,
      createdAt: "2026-04-10T10:30:00.000Z",
      updatedAt: "2026-04-10T10:30:00.000Z",
    },
    {
      id: "org-demo-003",
      userId: "user-demo-003",
      organizationName: "Banaba SK Youth Federation",
      organizationEmail: "bskf@example.com",
      contactNumber: "09201112233",
      district: "District I",
      barangay: "Kapitolyo",
      isExistingOrganization: false,
      organizationIdentifierNumber: "",
      majorClassification: "Youth-Serving Organization",
      subClassification: "faith-based",
      advocacies: ["social inclusion and equity", "economic empowerment"],
      adviserName: "",
      representativeName: "Ana Reyes",
      addressUnitBuilding: "",
      addressStreet: "Kapitolyo Community Road",
      addressSubdivision: "",
      addressBarangay: "Kapitolyo",
      addressCity: "Pasig City",
      addressProvince: "Metro Manila",
      addressZipCode: "",
      address: "Kapitolyo Community Road, Kapitolyo, Pasig City, Metro Manila",
      facebookPageUrl: "",
      profileStatus: "incomplete",
      verifiedAt: "",
      internalNotes: "",
      yorpRegisteredYear: null,
      yorpRenewedYear: null,
      createdAt: "2026-05-20T14:00:00.000Z",
      updatedAt: "2026-05-20T14:00:00.000Z",
    },
  ],
  documentSubmissions: [
    {
      id: "docsub-demo-001",
      organizationId: "org-demo-001",
      submittedBy: "user-demo-001",
      status: "under_admin_review",
      userConfirmed: true,
      submittedAt: "2026-03-20T09:00:00.000Z",
      reviewedBy: "",
      reviewedAt: "",
      overallRemarks: "",
      createdAt: "2026-03-18T08:00:00.000Z",
      updatedAt: "2026-03-20T09:00:00.000Z",
    },
    {
      id: "docsub-demo-002",
      organizationId: "org-demo-002",
      submittedBy: "user-demo-002",
      status: "submitted",
      userConfirmed: true,
      submittedAt: "2026-04-12T11:00:00.000Z",
      reviewedBy: "",
      reviewedAt: "",
      overallRemarks: "",
      createdAt: "2026-04-11T09:00:00.000Z",
      updatedAt: "2026-04-12T11:00:00.000Z",
    },
  ],
  documentSubmissionFiles: [
    {
      id: "file-demo-001-1",
      submissionId: "docsub-demo-001",
      documentTypeId: "constitution-bylaws",
      fileName: "constitution-and-bylaws-sjya.pdf",
      fileUrl: "",
      fileType: "application/pdf",
      fileSize: 102400,
      validationStatus: "correct",
      adminStatus: "approved_green",
      adminRemarks: "Compliant.",
      uploadedAt: "2026-03-18T08:10:00.000Z",
      reviewedAt: "2026-03-21T10:00:00.000Z",
      createdAt: "2026-03-18T08:10:00.000Z",
      updatedAt: "2026-03-21T10:00:00.000Z",
    },
    {
      id: "file-demo-001-2",
      submissionId: "docsub-demo-001",
      documentTypeId: "yorp-form-b",
      fileName: "form-b-sjya-2026.pdf",
      fileUrl: "",
      fileType: "application/pdf",
      fileSize: 86400,
      validationStatus: "correct",
      adminStatus: "approved_green",
      adminRemarks: "Correct.",
      uploadedAt: "2026-03-18T08:15:00.000Z",
      reviewedAt: "2026-03-21T10:05:00.000Z",
      createdAt: "2026-03-18T08:15:00.000Z",
      updatedAt: "2026-03-21T10:05:00.000Z",
    },
    {
      id: "file-demo-001-3",
      submissionId: "docsub-demo-001",
      documentTypeId: "yorp-officers-adviser",
      fileName: "officers-adviser-list-sjya.pdf",
      fileUrl: "",
      fileType: "application/pdf",
      fileSize: 75000,
      validationStatus: "correct",
      adminStatus: "approved_green",
      adminRemarks: "",
      uploadedAt: "2026-03-18T08:20:00.000Z",
      reviewedAt: "2026-03-21T10:10:00.000Z",
      createdAt: "2026-03-18T08:20:00.000Z",
      updatedAt: "2026-03-21T10:10:00.000Z",
    },
    {
      id: "file-demo-001-4",
      submissionId: "docsub-demo-001",
      documentTypeId: "yorp-members",
      fileName: "members-list-sjya-2026.pdf",
      fileUrl: "",
      fileType: "application/pdf",
      fileSize: 118000,
      validationStatus: "needs_reupload",
      adminStatus: "needs_revision",
      adminRemarks: "Please update the membership list to include complete addresses for all members.",
      userRemarks: "Updated the membership list with complete addresses for all members. Sorry for the delay.",
      uploadedAt: "2026-03-18T08:25:00.000Z",
      reviewedAt: "2026-03-21T10:20:00.000Z",
      createdAt: "2026-03-18T08:25:00.000Z",
      updatedAt: "2026-03-21T10:20:00.000Z",
    },
    {
      id: "file-demo-001-6",
      submissionId: "docsub-demo-001",
      documentTypeId: "pcydo-data-request",
      fileName: "data-request-form-sjya.pdf",
      fileUrl: "",
      fileType: "application/pdf",
      fileSize: 68000,
      validationStatus: "correct",
      adminStatus: "approved_green",
      adminRemarks: "",
      uploadedAt: "2026-03-18T08:35:00.000Z",
      reviewedAt: "2026-03-21T10:15:00.000Z",
      createdAt: "2026-03-18T08:35:00.000Z",
      updatedAt: "2026-03-21T10:15:00.000Z",
    },
    {
      id: "file-demo-002-1",
      submissionId: "docsub-demo-002",
      documentTypeId: "constitution-bylaws",
      fileName: "constitution-bylaws-myc.pdf",
      fileUrl: "",
      fileType: "application/pdf",
      fileSize: 98000,
      validationStatus: "correct",
      adminStatus: "submitted",
      adminRemarks: "",
      uploadedAt: "2026-04-11T09:10:00.000Z",
      reviewedAt: "",
      createdAt: "2026-04-11T09:10:00.000Z",
      updatedAt: "2026-04-11T09:10:00.000Z",
    },
    {
      id: "file-demo-002-2",
      submissionId: "docsub-demo-002",
      documentTypeId: "yorp-form-b",
      fileName: "form-b-myc-2026.pdf",
      fileUrl: "",
      fileType: "application/pdf",
      fileSize: 84000,
      validationStatus: "correct",
      adminStatus: "submitted",
      adminRemarks: "",
      uploadedAt: "2026-04-11T09:15:00.000Z",
      reviewedAt: "",
      createdAt: "2026-04-11T09:15:00.000Z",
      updatedAt: "2026-04-11T09:15:00.000Z",
    },
    {
      id: "file-demo-002-3",
      submissionId: "docsub-demo-002",
      documentTypeId: "yorp-officers-adviser",
      fileName: "officers-list-myc.pdf",
      fileUrl: "",
      fileType: "application/pdf",
      fileSize: 72000,
      validationStatus: "correct",
      adminStatus: "submitted",
      adminRemarks: "",
      uploadedAt: "2026-04-11T09:20:00.000Z",
      reviewedAt: "",
      createdAt: "2026-04-11T09:20:00.000Z",
      updatedAt: "2026-04-11T09:20:00.000Z",
    },
  ],
  budgetRequests: [
    {
      id: "budget-demo-001",
      organizationId: "org-demo-001",
      submittedBy: "user-demo-001",
      activityTitle: "Youth Leadership Summit 2026",
      activityDescription: "A two-day leadership summit for youth leaders across all barangays.",
      activityDate: "2026-04-25T00:00:00.000Z",
      requestedAmount: 25000,
      approvedAmount: 20000,
      releasedAmount: 20000,
      releaseDate: "2026-04-10T00:00:00.000Z",
      purposeCategory: "Capacity Building",
      status: "budget_released",
      remarks: "Approved with minor reduction. Hard copy submitted.",
      goSignalAt: "2026-04-08T00:00:00.000Z",
      hardCopySubmittedAt: "2026-04-09T00:00:00.000Z",
      createdAt: "2026-03-25T10:00:00.000Z",
      updatedAt: "2026-04-10T00:00:00.000Z",
      userNote: "I've added a complete itemized breakdown of all costs including materials, transportation, and venue fees. Sorry for the incomplete initial submission.",
      revisionHistory: [
        { action: "needs_revision", adminRemarks: "Please provide a more detailed budget breakdown with itemized costs for each expense.", changedAt: "2026-03-28T09:00:00.000Z" },
        { action: "approved_for_ftf_green", adminRemarks: "Approved with a minor reduction to PHP 20,000. Please submit hard copy to the office.", changedAt: "2026-04-08T08:30:00.000Z" },
        { action: "hard_copy_submitted", adminRemarks: "", changedAt: "2026-04-09T10:15:00.000Z" },
        { action: "budget_released", adminRemarks: "", changedAt: "2026-04-10T09:00:00.000Z" },
      ],
    },
    {
      id: "budget-demo-003",
      organizationId: "org-demo-001",
      submittedBy: "user-demo-001",
      activityTitle: "Community Sports Festival",
      activityDescription: "A day-long sports event open to all youth members in the barangay to promote health and camaraderie.",
      activityDate: "2026-07-12T00:00:00.000Z",
      requestedAmount: 15000,
      approvedAmount: 0,
      releasedAmount: 0,
      releaseDate: "",
      purposeCategory: "Sports and Recreation",
      status: "draft",
      remarks: "",
      goSignalAt: "",
      hardCopySubmittedAt: "",
      createdAt: "2026-06-01T08:30:00.000Z",
      updatedAt: "2026-06-01T08:30:00.000Z",
      userNote: "",
      revisionHistory: [],
    },
    {
      id: "budget-demo-004",
      organizationId: "org-demo-001",
      submittedBy: "user-demo-001",
      activityTitle: "Youth Skills Training Workshop",
      activityDescription: "A two-day skills training covering digital literacy, communication, and basic entrepreneurship for youth aged 15–24.",
      activityDate: "2026-08-05T00:00:00.000Z",
      requestedAmount: 18000,
      approvedAmount: 0,
      releasedAmount: 0,
      releaseDate: "",
      purposeCategory: "Capacity Building",
      status: "needs_revision",
      remarks: "Please provide a more detailed breakdown of training materials and facilitator fees.",
      goSignalAt: "",
      hardCopySubmittedAt: "",
      createdAt: "2026-05-10T09:00:00.000Z",
      updatedAt: "2026-05-20T14:00:00.000Z",
      userNote: "",
      revisionHistory: [
        { action: "submitted", adminRemarks: "", changedAt: "2026-05-10T09:00:00.000Z" },
        { action: "needs_revision", adminRemarks: "Please provide a more detailed breakdown of training materials and facilitator fees.", changedAt: "2026-05-20T14:00:00.000Z" },
      ],
    },
    {
      id: "budget-demo-005",
      organizationId: "org-demo-001",
      submittedBy: "user-demo-001",
      activityTitle: "Youth Sports Development Program",
      activityDescription: "A series of sports clinics and tournaments promoting health and teamwork among youth members. This activity is funded through the YPOP Project Grant incentive.",
      activityDate: "2026-08-20T00:00:00.000Z",
      requestedAmount: 25000,
      approvedAmount: 0,
      releasedAmount: 0,
      releaseDate: "",
      purposeCategory: "Sports and Recreation",
      status: "submitted",
      remarks: "",
      goSignalAt: "",
      hardCopySubmittedAt: "",
      createdAt: "2026-06-05T09:00:00.000Z",
      updatedAt: "2026-06-05T09:00:00.000Z",
      userNote: "This PPA is linked to our 2025 Second Semester YPOP qualification.",
      revisionHistory: [],
      budgetRequestType: "ypop_incentive",
      ypopEntryId: "ypop-demo-001",
    },
    {
      id: "budget-demo-002",
      organizationId: "org-demo-002",
      submittedBy: "user-demo-002",
      activityTitle: "Environmental Awareness Clean-Up Drive",
      activityDescription: "Community clean-up drive along the Pasig riverbanks.",
      activityDate: "2026-05-10T00:00:00.000Z",
      requestedAmount: 12000,
      approvedAmount: 12000,
      releasedAmount: 0,
      releaseDate: "",
      purposeCategory: "Environmental",
      status: "awaiting_release",
      remarks: "Approved. Awaiting fund release.",
      goSignalAt: "2026-04-28T00:00:00.000Z",
      hardCopySubmittedAt: "",
      createdAt: "2026-04-15T11:00:00.000Z",
      updatedAt: "2026-04-28T00:00:00.000Z",
      revisionHistory: [
        { action: "awaiting_release", adminRemarks: "Approved and awaiting fund release.", changedAt: "2026-04-28T00:00:00.000Z" },
      ],
    },
  ],
  budgetRequestFiles: [],
  liquidationReports: [
    {
      id: "liq-demo-001",
      budgetRequestId: "budget-demo-001",
      organizationId: "org-demo-001",
      submittedBy: "user-demo-001",
      status: "overdue",
      remarks: "Deadline passed. Organization has been notified.",
      goSignalAt: "2026-04-08T00:00:00.000Z",
      deadlineAt: "2026-05-08T00:00:00.000Z",
      hardCopySubmittedAt: "",
      completedAt: "",
      createdAt: "2026-04-08T00:00:00.000Z",
      updatedAt: nowIso,
      revisionHistory: [
        { action: "submitted", adminRemarks: "", changedAt: "2026-04-09T08:00:00.000Z" },
        { action: "needs_revision", adminRemarks: "Please include complete expense receipts and a signed certification.", changedAt: "2026-04-18T10:00:00.000Z" },
        { action: "overdue", adminRemarks: "Deadline passed with no resubmission.", changedAt: "2026-05-09T09:00:00.000Z" },
      ],
    },
  ],
  liquidationReportFiles: [],
  newsReleases: [
    {
      id: "news-demo-001",
      title: "PCYDO Launches 2026 Youth Organization Registration Drive",
      description: "The Local Youth Development Office officially opens the 2026 registration season for all youth organizations in Pasig City. Organizations are encouraged to submit their documents early.",
      facebookPostUrl: "https://facebook.com/lydo",
      previewImageUrl: "",
      datePosted: "2026-02-01",
      visibilityStatus: "published",
      createdBy: "admin-demo",
      createdAt: "2026-02-01T08:00:00.000Z",
      updatedAt: "2026-02-01T08:00:00.000Z",
    },
    {
      id: "news-demo-002",
      title: "Youth Leadership Summit 2026 — Applications Now Open",
      description: "The PCYDO Youth Leadership Summit will be held on April 25, 2026 at Pasig City Hall. All registered youth organization representatives are invited to apply for the limited slots.",
      facebookPostUrl: "https://facebook.com/lydo",
      previewImageUrl: "",
      datePosted: "2026-03-10",
      visibilityStatus: "published",
      createdBy: "admin-demo",
      createdAt: "2026-03-10T09:00:00.000Z",
      updatedAt: "2026-03-10T09:00:00.000Z",
    },
    {
      id: "news-demo-003",
      title: "2026 Kabataan Awards — Nomination Period Now Open",
      description: "PCYDO is accepting nominations for the 2026 Kabataan Awards recognizing outstanding youth leaders in Pasig City. Deadline for submissions is June 30, 2026.",
      facebookPostUrl: "https://facebook.com/lydo",
      previewImageUrl: "",
      datePosted: "2026-06-01",
      visibilityStatus: "draft",
      createdBy: "admin-demo",
      createdAt: "2026-06-01T08:00:00.000Z",
      updatedAt: "2026-06-01T08:00:00.000Z",
    },
  ],
  transparencyPosts: [
    {
      id: "transp-demo-001",
      title: "Q1 2026 SK Budget Utilization Report",
      description: "Summary of budget utilization across all 16 barangays for the first quarter of 2026.",
      category: "Financial",
      attachmentUrl: "",
      visibilityStatus: "published",
      postDate: "2026-04-05",
      createdBy: "admin-demo",
      createdAt: "2026-04-05T10:00:00.000Z",
      updatedAt: "2026-04-05T10:00:00.000Z",
    },
    {
      id: "transp-demo-002",
      title: "2026 PCYDO Annual Investment Plan",
      description: "The approved Annual Investment Plan for PCYDO covering youth programs, capacity building, and community engagement activities for 2026.",
      category: "Planning",
      attachmentUrl: "",
      visibilityStatus: "published",
      postDate: "2026-01-20",
      createdBy: "admin-demo",
      createdAt: "2026-01-20T08:00:00.000Z",
      updatedAt: "2026-01-20T08:00:00.000Z",
    },
  ],
  complianceRemarks: [],
  notifications: [
    {
      id: "notif-admin-001",
      userId: "admin-demo",
      organizationId: "org-demo-001",
      title: "New Registration Submitted",
      message: "Bagong Araw Youth Association has submitted a new registration application and is awaiting review.",
      type: "info",
      relatedType: "organization_profile",
      relatedId: "org-demo-001",
      isRead: false,
      createdAt: "2026-04-10T08:30:00.000Z",
    },
    {
      id: "notif-admin-002",
      userId: "admin-demo",
      organizationId: "org-demo-002",
      title: "Document Submission Needs Review",
      message: "Rizal Youth Circle submitted compliance documents for the 2026 registration cycle. Please review and approve.",
      type: "info",
      relatedType: "document_submission",
      relatedId: "docsub-demo-002",
      isRead: false,
      createdAt: "2026-04-11T09:15:00.000Z",
    },
    {
      id: "notif-admin-003",
      userId: "admin-demo",
      organizationId: "org-demo-001",
      title: "Budget Request Awaiting Approval",
      message: "Bagong Araw Youth Association submitted a budget request of PHP 20,000 for Youth Leadership Summit 2026 and is pending your approval.",
      type: "warning",
      relatedType: "budget_request",
      relatedId: "budget-demo-001",
      isRead: false,
      createdAt: "2026-04-12T10:00:00.000Z",
    },
    {
      id: "notif-admin-004",
      userId: "admin-demo",
      organizationId: "org-demo-001",
      title: "Liquidation Report Overdue",
      message: "The liquidation report for Youth Leadership Summit 2026 from Bagong Araw Youth Association is past its deadline. Please follow up.",
      type: "warning",
      relatedType: "liquidation_report",
      relatedId: "liq-demo-001",
      isRead: false,
      createdAt: nowIso,
    },
    {
      id: "notif-admin-005",
      userId: "admin-demo",
      organizationId: "org-demo-002",
      title: "Registration Approved",
      message: "Rizal Youth Circle's registration was reviewed and approved. Their profile is now active in the system.",
      type: "info",
      relatedType: "organization_profile",
      relatedId: "org-demo-002",
      isRead: true,
      createdAt: "2026-03-15T14:00:00.000Z",
    },
    {
      id: "notif-demo-001",
      userId: "user-demo-002",
      organizationId: "org-demo-002",
      title: "Document Submission Received",
      message: "Your document submission has been received and is now under admin review. You will be notified once the review is complete.",
      type: "info",
      relatedType: "document_submission",
      relatedId: "docsub-demo-002",
      isRead: false,
      createdAt: "2026-04-12T11:05:00.000Z",
    },
    {
      id: "notif-demo-002",
      userId: "user-demo-001",
      organizationId: "org-demo-001",
      title: "Liquidation Report Overdue",
      message: "Your liquidation report for Youth Leadership Summit 2026 is now overdue. Please submit immediately to avoid compliance issues.",
      type: "warning",
      relatedType: "liquidation_report",
      relatedId: "liq-demo-001",
      isRead: false,
      createdAt: nowIso,
    },
    {
      id: "notif-user-001",
      userId: "user-demo-001",
      organizationId: "org-demo-001",
      title: "Budget Released",
      message: "The admin has released the budget for Youth Leadership Summit 2026 (PHP 20,000). You may now proceed with the activity and prepare your liquidation documents.",
      type: "info",
      relatedType: "budget_request",
      relatedId: "budget-demo-001",
      isRead: true,
      createdAt: "2026-04-10T00:30:00.000Z",
    },
    {
      id: "notif-user-002",
      userId: "user-demo-001",
      organizationId: "org-demo-001",
      title: "Welcome to Y-TRACE",
      message: "Your account has been set up. Please complete your organization profile to begin the compliance workflow.",
      type: "info",
      relatedType: "organization_profile",
      relatedId: "org-demo-001",
      isRead: true,
      createdAt: "2026-02-01T09:05:00.000Z",
    },
  ],
  activityLogs: [
    {
      id: "log-demo-001",
      actorUserId: "admin-demo",
      organizationId: "org-demo-001",
      action: "verify_organization_profile",
      relatedType: "organization_profile",
      relatedId: "org-demo-001",
      description: "Admin verified the organization profile for San Jose Youth Alliance.",
      createdAt: "2026-03-15T08:05:00.000Z",
    },
    {
      id: "log-demo-002",
      actorUserId: "admin-demo",
      organizationId: "org-demo-001",
      action: "release_budget",
      relatedType: "budget_request",
      relatedId: "budget-demo-001",
      description: "Budget released for Youth Leadership Summit 2026 (₱20,000).",
      createdAt: "2026-04-10T00:30:00.000Z",
    },
    {
      id: "log-demo-003",
      actorUserId: "admin-demo",
      organizationId: "org-demo-002",
      action: "approve_document_submission",
      relatedType: "document_submission",
      relatedId: "docsub-demo-001",
      description: "Admin approved the accreditation documents submitted by Pasig Youth Council.",
      createdAt: "2026-04-18T02:15:00.000Z",
    },
    {
      id: "log-demo-004",
      actorUserId: "admin-demo",
      organizationId: "org-demo-001",
      action: "create_news_release",
      relatedType: "news_release",
      relatedId: "news-demo-001",
      description: "Admin published news release: Youth Development Program 2026 Kick-off.",
      createdAt: "2026-05-02T01:00:00.000Z",
    },
    {
      id: "log-demo-005",
      actorUserId: "admin-demo",
      organizationId: "org-demo-002",
      action: "reject_budget_request",
      relatedType: "budget_request",
      relatedId: "budget-demo-002",
      description: "Budget request rejected for Cultural Night 2026. Reason: Insufficient supporting documentation.",
      createdAt: "2026-05-15T05:30:00.000Z",
    },
    {
      id: "log-demo-006",
      actorUserId: "admin-demo",
      organizationId: "org-demo-001",
      action: "review_liquidation_report",
      relatedType: "liquidation_report",
      relatedId: "liq-demo-001",
      description: "Admin reviewed and accepted the liquidation report for Youth Leadership Summit 2026.",
      createdAt: "2026-06-01T00:00:00.000Z",
    },
    {
      id: "log-demo-007",
      actorUserId: "user-demo-001",
      organizationId: "org-demo-001",
      action: "submit_document_submission",
      relatedType: "document_submission",
      relatedId: "docsub-demo-001",
      description: "San Jose Youth Alliance submitted compliance documents for the 2026 registration cycle.",
      createdAt: "2026-03-20T10:00:00.000Z",
    },
    {
      id: "log-demo-008",
      actorUserId: "admin-demo",
      organizationId: "org-demo-001",
      action: "needs_revision",
      relatedType: "document_submission",
      relatedId: "docsub-demo-001",
      description: "Admin requested revision on Members List — complete addresses required.",
      createdAt: "2026-03-25T14:30:00.000Z",
    },
  ],
  templates: [
    ...requiredDocumentTypes.map((documentType) => ({
      ...documentType,
      databaseId: documentType.id,
      templateDescription: `Template for ${documentType.name}.`,
      templateActive: true,
      templateFileName: documentType.templateUrl.split("/").pop() || `${documentType.name}.pdf`,
      templateFileUrl: documentType.templateUrl,
      templateFileType: documentType.templateUrl.endsWith(".xlsx") ? "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet" : "application/pdf",
      templateUploadedAt: "2026-06-26T07:10:12.769Z",
      templateFileSize: null,
      templateCategories: documentType.templateCategories || [deriveTemplateCategory(documentType.name)],
    })),
    ...otherDocumentTypes.map((documentType) => ({
      ...documentType,
      databaseId: documentType.id,
      templateDescription: `Template for ${documentType.name}.`,
      templateActive: true,
      templateFileName: documentType.templateUrl.split("/").pop() || `${documentType.name}.pdf`,
      templateFileUrl: documentType.templateUrl,
      templateFileType: "application/pdf",
      templateUploadedAt: "2026-06-25T04:14:41.680Z",
      templateFileSize: null,
      templateCategories: documentType.templateCategories || [deriveTemplateCategory(documentType.name)],
    })),
  ],
  ypopEntries: [
    {
      id: "ypop-demo-001",
      organizationId: "org-demo-001",
      submittedBy: "user-demo-001",
      semester: "2025-S2",
      semesterLabel: "2025 Second Semester",
      pointsEarned: 72,
      pointsRequired: 70,
      totalPoints: 100,
      status: "qualified" as YPOPStatus,
      adminRemarks: "Good participation record across all PCYDO activities this semester.",
      submissionNote: "We have participated in 6 out of 8 PCYDO activities this semester and ran 6 org-led projects.",
      validationDeadline: "2025-12-05T00:00:00.000Z",
      submittedAt: "2025-11-28T09:00:00.000Z",
      validatedAt: "2025-12-10T10:00:00.000Z",
      revisionHistory: [
        { action: "submitted", adminRemarks: "", changedAt: "2025-11-28T09:00:00.000Z" },
        { action: "qualified", adminRemarks: "Good participation record across all PCYDO activities this semester.", changedAt: "2025-12-10T10:00:00.000Z" },
      ],
      orgLedProjectCount: 6,
      cityLedAttendance: [
        { activityId: "ypop-act-001", attended: true },
        { activityId: "ypop-act-002", attended: true },
        { activityId: "ypop-act-003", attended: false },
        { activityId: "ypop-act-004", attended: true },
        { activityId: "ypop-act-005", attended: true },
        { activityId: "ypop-act-006", attended: true },
        { activityId: "ypop-act-007", attended: false },
        { activityId: "ypop-act-008", attended: true },
      ],
      createdAt: "2025-11-01T08:00:00.000Z",
      updatedAt: "2025-12-10T10:00:00.000Z",
    },
    {
      id: "ypop-demo-002",
      organizationId: "org-demo-001",
      submittedBy: "user-demo-001",
      semester: "2026-S1",
      semesterLabel: "2026 First Semester",
      pointsEarned: 0,
      pointsRequired: 70,
      totalPoints: 100,
      status: "draft" as YPOPStatus,
      adminRemarks: "",
      submissionNote: "",
      validationDeadline: "2026-06-30T00:00:00.000Z",
      submittedAt: "",
      validatedAt: "",
      revisionHistory: [],
      createdAt: "2026-05-01T08:00:00.000Z",
      updatedAt: "2026-05-01T08:00:00.000Z",
    },
  ],
  ypopFiles: [
    {
      id: "ypop-file-001",
      ypopEntryId: "ypop-demo-001",
      organizationId: "org-demo-001",
      fileName: "sjya-activity-attendance-s2-2025.pdf",
      fileUrl: "",
      fileType: "application/pdf",
      uploadedAt: "2025-11-28T08:30:00.000Z",
    },
    {
      id: "ypop-file-002",
      ypopEntryId: "ypop-demo-001",
      organizationId: "org-demo-001",
      fileName: "sjya-certificates-participation-s2-2025.pdf",
      fileUrl: "",
      fileType: "application/pdf",
      uploadedAt: "2025-11-28T08:35:00.000Z",
    },
    {
      id: "ypop-file-003",
      ypopEntryId: "ypop-demo-002",
      organizationId: "org-demo-001",
      fileName: "sjya-activity-records-q1-2026.pdf",
      fileUrl: "",
      fileType: "application/pdf",
      uploadedAt: "2026-06-03T10:45:00.000Z",
    },
  ],
  ypopEventParticipations: [
    {
      id: "ypop-participation-001",
      organizationId: "org-demo-001",
      activityId: "ypop-act-005",
      activityName: "Digital Power-Up! Mastering Skills for a Career-Ready Future",
      activityDate: "October 26, 2025",
      venue: "Google Meet",
      status: "verified" as YPOPEventParticipationStatus,
      adminRemarks: "Attendance and post-event proof matched the submitted participant list.",
      joinedAt: "2025-10-20T08:00:00.000Z",
      proofSubmittedAt: "2025-10-27T09:30:00.000Z",
      verifiedAt: "2025-10-29T14:20:00.000Z",
      revisionHistory: [
        { action: "pending_verification", adminRemarks: "Organization joined the YPOP event.", changedAt: "2025-10-20T08:00:00.000Z" },
        { action: "verified", adminRemarks: "Attendance and post-event proof matched the submitted participant list.", changedAt: "2025-10-29T14:20:00.000Z" },
      ],
      createdAt: "2025-10-20T08:00:00.000Z",
      updatedAt: "2025-10-29T14:20:00.000Z",
    },
    {
      id: "ypop-participation-002",
      organizationId: "org-demo-001",
      activityId: "ypop-act-006",
      activityName: "Cyber Youth Empowerment Orientation",
      activityDate: "October 29, 2025",
      venue: "Astoria Plaza",
      status: "needs_revision" as YPOPEventParticipationStatus,
      adminRemarks: "Please re-upload clearer photo documentation and include the narrative report.",
      joinedAt: "2025-10-22T08:00:00.000Z",
      proofSubmittedAt: "2025-10-30T11:00:00.000Z",
      verifiedAt: "",
      revisionHistory: [
        { action: "pending_verification", adminRemarks: "Organization joined the YPOP event.", changedAt: "2025-10-22T08:00:00.000Z" },
        { action: "needs_revision", adminRemarks: "Please re-upload clearer photo documentation and include the narrative report.", changedAt: "2025-10-31T15:00:00.000Z" },
      ],
      createdAt: "2025-10-22T08:00:00.000Z",
      updatedAt: "2025-10-31T15:00:00.000Z",
    },
    {
      id: "ypop-participation-003",
      organizationId: "org-demo-001",
      activityId: "ypop-act-008",
      activityName: "PLP Youth Summit 2025",
      activityDate: "November 25, 2025",
      venue: "PLP Auditorium",
      status: "pending_verification" as YPOPEventParticipationStatus,
      adminRemarks: "",
      joinedAt: "2025-11-10T09:00:00.000Z",
      proofSubmittedAt: "",
      verifiedAt: "",
      revisionHistory: [
        { action: "pending_verification", adminRemarks: "Organization joined the YPOP event.", changedAt: "2025-11-10T09:00:00.000Z" },
      ],
      createdAt: "2025-11-10T09:00:00.000Z",
      updatedAt: "2025-11-10T09:00:00.000Z",
    },
  ],
  ypopEventFiles: [
    {
      id: "ypop-event-file-001",
      participationId: "ypop-participation-001",
      organizationId: "org-demo-001",
      fileName: "sjya-digital-power-up-photo-docs.pdf",
      fileUrl: "",
      fileType: "application/pdf",
      uploadedAt: "2025-10-27T09:10:00.000Z",
    },
    {
      id: "ypop-event-file-002",
      participationId: "ypop-participation-001",
      organizationId: "org-demo-001",
      fileName: "sjya-digital-power-up-narrative-report.pdf",
      fileUrl: "",
      fileType: "application/pdf",
      uploadedAt: "2025-10-27T09:15:00.000Z",
    },
    {
      id: "ypop-event-file-003",
      participationId: "ypop-participation-002",
      organizationId: "org-demo-001",
      fileName: "sjya-cyber-youth-photo-docs.pdf",
      fileUrl: "",
      fileType: "application/pdf",
      uploadedAt: "2025-10-30T10:55:00.000Z",
    },
  ],
  ypopOrgActivities: [],
  ypopOrgActivityFiles: [],
  ypopCityActivities: [
    { id: "ypop-act-001", semesterKey: "2025-S2", name: "Seminar on Responsible Parenthood and Reproductive Health", date: "August 5, 2025", startDate: "2025-08-05", endDate: "2025-08-05", venue: "Tanghalang Pasigueño", category: "invitational", points: 3, createdAt: "2025-08-01T00:00:00.000Z" },
    { id: "ypop-act-002", semesterKey: "2025-S2", name: "SEATED! Youth Participation in Local Governance", date: "August 23, 2025", startDate: "2025-08-23", endDate: "2025-08-23", venue: "Zoom", category: "partnership", points: 2, createdAt: "2025-08-01T00:00:00.000Z" },
    { id: "ypop-act-003", semesterKey: "2025-S2", name: "Jobstart Philippines Program", date: "August 26–27, 2025", startDate: "2025-08-26", endDate: "2025-08-27", venue: "PESO", category: "partnership", points: 2, createdAt: "2025-08-01T00:00:00.000Z" },
    { id: "ypop-act-004", semesterKey: "2025-S2", name: "Youthnified: Youth for Inclusive and Gender-Fair Community (Gender Sensitivity Training)", date: "October 3–5, 2025", startDate: "2025-10-03", endDate: "2025-10-05", venue: "Laurel, Batangas", category: "invitational", points: 3, createdAt: "2025-08-01T00:00:00.000Z" },
    { id: "ypop-act-005", semesterKey: "2025-S2", name: "Digital Power-Up! Mastering Skills for a Career-Ready Future", date: "October 26, 2025", startDate: "2025-10-26", endDate: "2025-10-26", venue: "Google Meet", category: "partnership", points: 2, createdAt: "2025-08-01T00:00:00.000Z" },
    { id: "ypop-act-006", semesterKey: "2025-S2", name: "Cyber Youth Empowerment Orientation", date: "October 29, 2025", startDate: "2025-10-29", endDate: "2025-10-29", venue: "Astoria Plaza", category: "invitational", points: 3, createdAt: "2025-08-01T00:00:00.000Z" },
    { id: "ypop-act-007", semesterKey: "2025-S2", name: "Galing Kabataan Awards Application", date: "November 15, 2025", startDate: "2025-11-15", endDate: "2025-11-15", venue: "Temporary Pasig City Hall", category: "invitational", points: 3, createdAt: "2025-08-01T00:00:00.000Z" },
    { id: "ypop-act-008", semesterKey: "2025-S2", name: "PLP Youth Summit 2025", date: "November 25, 2025", startDate: "2025-11-25", endDate: "2025-11-25", venue: "PLP Auditorium", category: "invitational", points: 3, createdAt: "2025-08-01T00:00:00.000Z" },
  ],
  ypopPeriods: [
    {
      id: "ypop-period-001",
      semesterKey: "2025-S2",
      semesterLabel: "2025 Second Semester",
      validationDeadline: "2025-12-05T00:00:00.000Z",
      status: "closed" as YPOPPeriodStatus,
      createdAt: "2025-08-01T00:00:00.000Z",
      updatedAt: "2025-12-10T00:00:00.000Z",
    },
    {
      id: "ypop-period-002",
      semesterKey: "2026-S1",
      semesterLabel: "2026 First Semester",
      validationDeadline: "2026-06-30T00:00:00.000Z",
      status: "open" as YPOPPeriodStatus,
      createdAt: "2026-05-01T00:00:00.000Z",
      updatedAt: "2026-05-01T00:00:00.000Z",
    },
  ],
  inquiries: [],
  customTemplateCategories: [],
  newsCategories: INITIAL_NEWS_CATEGORIES,
};

export const statusToneMap: Record<string, "default" | "secondary" | "destructive" | "outline"> = {
  incomplete: "destructive",
  pending_review: "secondary",
  verified: "default",
  needs_update: "outline",
  suspended_inactive: "destructive",
  not_started: "outline",
  draft: "secondary",
  uploaded: "secondary",
  ocr_processing: "outline",
  ready_for_review: "secondary",
  submitted: "secondary",
  under_admin_review: "outline",
  needs_revision: "destructive",
  approved_green: "default",
  rejected_red: "destructive",
  under_review: "outline",
  awaiting_release: "default",
  approved_for_ftf_green: "default",
  hard_copy_submitted: "secondary",
  budget_released: "default",
  completed: "default",
  pending_activity_completion: "secondary",
  completed_liquidated: "default",
  overdue: "destructive",
  published: "default",
  hidden: "outline",
  qualified: "default",
  not_qualified: "destructive",
  pending_evaluation: "secondary",
  pending_verification: "secondary",
  approved: "default",
  rejected: "destructive",
  reviewed: "default",
  closed: "outline",
};

export const statusLabelMap: Record<string, string> = {
  incomplete: "Incomplete Profile",
  pending_review: "Pending Review",
  verified: "Verified",
  needs_update: "Needs Update",
  suspended_inactive: "Suspended/Inactive",
  not_started: "Not Started",
  draft: "Draft",
  uploaded: "Uploaded",
  ocr_processing: "OCR Processing",
  ready_for_review: "Ready for Review",
  submitted: "Pending Review",
  under_admin_review: "Under Admin Review",
  needs_revision: "Needs Revision",
  approved_green: "Approved",
  rejected_red: "Rejected",
  under_review: "Under Review",
  awaiting_release: "Awaiting Release",
  approved_for_ftf_green: "Onsite Required",
  hard_copy_submitted: "Hardcopy Submitted",
  budget_released: "Budget Released",
  completed: "Completed",
  pending_activity_completion: "Pending Activity Completion",
  completed_liquidated: "Liquidated",
  overdue: "Overdue",
  published: "Published",
  hidden: "Hidden",
  draft_visibility: "Draft",
  qualified: "Qualified",
  not_qualified: "Not Qualified",
  pending_evaluation: "Pending Evaluation",
  pending_verification: "Pending Verification",
  confirmed: "Participation Confirmed",
  approved: "Approved",
  rejected: "Rejected",
  reviewed: "Reviewed",
  closed: "Closed",
  responded: "Reviewed",
  open: "Open",
  upcoming: "Upcoming",
  ongoing: "Ongoing",
  past: "Past",
  archived: "Archived",
  postponed: "Postponed",
  cancelled: "Cancelled",
  active: "Active",
  partner: "Partner",
  pending: "Pending",
  inactive: "Inactive",
  registered: "Registered",
  attended: "Attended",
  partial: "Partial",
  issue: "Issue",
  late: "Late",
  missing: "Missing",
  compliant: "Compliant",
  failed: "Failed",
  needs_reupload: "Needs Re-upload",
  mismatch: "Mismatch",
  received: "Received",
  in_progress: "In Progress",
  resolved: "Resolved",
  finalized: "Finalized",
  due_soon: "Due Soon",
  enabled: "Enabled",
  disabled: "Disabled",
};

export const complianceSummaryHighlights = [
  "Profile completion",
  "Document submission progress",
  "Budget request status",
  "Liquidation deadlines",
  "Admin remarks and consequences",
];

export function isLiquidationOverdue(
  deadlineAt?: string | null,
  status?: LiquidationReport["status"] | string | null,
): boolean {
  if (!deadlineAt) return false;
  const time = new Date(deadlineAt).getTime();
  if (Number.isNaN(time) || time >= Date.now()) return false;
  return status !== "completed_liquidated";
}

/**
 * Standardizes user-facing download filenames for templates and documents.
 * Ensures clean, human-readable names (e.g. "Constitution and By-Laws.pdf")
 * while stripping generated storage/timestamp prefixes and preserving correct extensions.
 */
export const resolveCleanTemplateDownloadFileName = (
  templateOrName:
    | {
        name?: string;
        title?: string;
        templateFileName?: string;
        templateFileUrl?: string;
        templateUrl?: string;
        fileName?: string;
        fileUrl?: string;
      }
    | string
    | null
    | undefined,
  fallbackUrlOrFileName?: string | null,
): string => {
  let rawTitle = "";
  let rawFileName = "";
  let rawUrl = "";

  if (typeof templateOrName === "string") {
    rawTitle = templateOrName;
  } else if (templateOrName && typeof templateOrName === "object") {
    rawTitle = templateOrName.name || templateOrName.title || "";
    rawFileName = templateOrName.templateFileName || templateOrName.fileName || "";
    rawUrl = templateOrName.templateFileUrl || templateOrName.templateUrl || templateOrName.fileUrl || "";
  }

  if (fallbackUrlOrFileName) {
    if (fallbackUrlOrFileName.startsWith("http://") || fallbackUrlOrFileName.startsWith("https://") || fallbackUrlOrFileName.includes("/")) {
      if (!rawUrl) rawUrl = fallbackUrlOrFileName;
    } else {
      if (!rawFileName) rawFileName = fallbackUrlOrFileName;
    }
  }

  // 1. Determine authentic file extension
  const sourceForExt = (rawFileName || rawUrl || fallbackUrlOrFileName || rawTitle || "").split(/[?#]/)[0];
  const extMatch = sourceForExt.match(/\.([a-zA-Z0-9]{1,8})$/);
  let ext = extMatch ? extMatch[1].toLowerCase() : "";

  if (!ext || ext.length > 5) {
    if (sourceForExt.toLowerCase().includes(".pdf")) ext = "pdf";
    else if (sourceForExt.toLowerCase().includes(".docx")) ext = "docx";
    else if (sourceForExt.toLowerCase().includes(".xlsx")) ext = "xlsx";
    else if (sourceForExt.toLowerCase().includes(".csv")) ext = "csv";
    else ext = "pdf";
  }

  // 2. Determine base title
  let baseName = rawTitle.trim();
  if (!baseName && rawFileName) {
    baseName = rawFileName.trim();
  }

  // 3. Strip internal generated timestamp/numeric prefixes (e.g. "1782457726429-", "1782457726429_")
  baseName = baseName.replace(/^\d{9,}[-_\s]+/, "");
  baseName = baseName.replace(/^\d+[-_]/, "");

  // 4. Strip duplicate extensions from baseName
  baseName = baseName.replace(/\.[a-zA-Z0-9]{1,8}$/i, "");

  // 5. Clean underscores and hyphens where safe
  baseName = baseName.replace(/_/g, " ");
  baseName = baseName.replace(/-and-/gi, " and ");
  baseName = baseName.replace(/(\w)-(\w)/g, (match, p1, p2) => {
    if (match.toLowerCase() === "by-laws" || match.toLowerCase() === "by-law") {
      return match;
    }
    return `${p1} ${p2}`;
  });
  baseName = baseName.replace(/\bby\s+laws\b/gi, "By-Laws");

  // 6. Strip illegal filesystem characters
  baseName = baseName.replace(/[/\\?%*:|"<>]/g, "-");
  baseName = baseName.replace(/\s+/g, " ").trim();

  if (!baseName) {
    baseName = "Official Template";
  }

  return `${baseName}.${ext}`;
};
