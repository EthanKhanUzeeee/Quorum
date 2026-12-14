import { describe, expect, test } from "vitest";
import { computeChecklist, nextStatus } from "../src/services/project-status.js";
import type { ProjectFacts } from "../src/services/project-status.js";

const empty: ProjectFacts = {
  documents: [],
  signatures: [],
  hasActiveReserve: false,
  hasConfirmedLiquidation: false,
};
const complete: ProjectFacts = {
  documents: [
    { docType: "project_proposal", auditStatus: "not_required" },
    { docType: "budget_proposal", auditStatus: "audited" },
    { docType: "student_agreement", auditStatus: "not_required" },
    { docType: "liquidation_report", auditStatus: "audited" },
    { docType: "documentation_report", auditStatus: "not_required" },
    { docType: "evaluation", auditStatus: "not_required" },
  ],
  signatures: [
    { package: "pre", signatory: "president" },
    { package: "pre", signatory: "moderator" },
    { package: "pre", signatory: "osa_coordinator" },
    { package: "post", signatory: "president" },
    { package: "post", signatory: "moderator" },
    { package: "post", signatory: "osa_coordinator" },
  ],
  hasActiveReserve: true,
  hasConfirmedLiquidation: true,
};

const preKeys = [
  "doc:project_proposal", "doc:budget_proposal", "doc:student_agreement", "audit:budget_proposal",
  "sig:pre:president", "sig:pre:moderator", "sig:pre:osa_coordinator",
];
const postKeys = [
  "doc:liquidation_report", "doc:documentation_report", "doc:evaluation", "audit:liquidation_report",
  "ledger:liquidation", "sig:post:president", "sig:post:moderator", "sig:post:osa_coordinator",
];

describe("project checklist", () => {
  test.each([["empty", empty, false], ["complete", complete, true]] as const)(
    "returns each contract key in order for %s facts",
    (_name, facts, done) => {
      const items = (keys: string[]) => keys.map((key) => ({ key, label: expect.any(String), done }));
      expect(computeChecklist(facts)).toEqual({ pre: items(preKeys), post: items(postKeys) });
    },
  );

  test("keeps document presence separate from an incomplete audit", () => {
    const { pre, post } = computeChecklist({
      ...empty,
      documents: [
        { docType: "budget_proposal", auditStatus: "pending" },
        { docType: "liquidation_report", auditStatus: "rejected" },
      ],
    });
    expect(pre.filter((item) => item.done).map((item) => item.key)).toEqual(["doc:budget_proposal"]);
    expect(post.filter((item) => item.done).map((item) => item.key)).toEqual(["doc:liquidation_report"]);
  });
});

describe("project status transitions", () => {
  test("moves draft to pre-event after the first document", () => {
    expect(nextStatus("draft", empty)).toBe("draft");
    expect(nextStatus("draft", complete)).toBe("pre_event");
  });

  test("requires all pre-event documents, the budget audit, an active reserve, and pre signatures", () => {
    expect(nextStatus("pre_event", { ...complete, hasActiveReserve: false })).toBe("pre_event");
    expect(nextStatus("pre_event", {
      ...complete,
      documents: complete.documents.map((doc) =>
        doc.docType === "budget_proposal" ? { ...doc, auditStatus: "rejected" } : doc),
    })).toBe("pre_event");
    for (const doc of complete.documents.slice(0, 3)) {
      expect(nextStatus("pre_event", {
        ...complete, documents: complete.documents.filter((item) => item.docType !== doc.docType),
      })).toBe("pre_event");
    }
    for (const sig of complete.signatures.slice(0, 3)) {
      expect(nextStatus("pre_event", {
        ...complete, signatures: complete.signatures.filter((item) => item !== sig),
      })).toBe("pre_event");
    }
    expect(nextStatus("pre_event", {
      ...complete, documents: complete.documents.slice(0, 3), signatures: complete.signatures.slice(0, 3),
    })).toBe("approved");
  });

  test("starts post-event on request or the first post-event document", () => {
    expect(nextStatus("approved", { ...empty, documents: complete.documents.slice(0, 3) })).toBe("approved");
    expect(nextStatus("approved", { ...empty, startPostEvent: true })).toBe("post_event");
    expect(nextStatus("approved", { ...empty, documents: complete.documents.slice(3, 4) })).toBe("post_event");
  });

  test("requires all post-event documents, the liquidation audit, confirmed liquidation, and post signatures", () => {
    expect(nextStatus("post_event", { ...complete, hasConfirmedLiquidation: false })).toBe("post_event");
    expect(nextStatus("post_event", {
      ...complete,
      documents: complete.documents.map((doc) =>
        doc.docType === "liquidation_report" ? { ...doc, auditStatus: "pending" } : doc),
    })).toBe("post_event");
    for (const doc of complete.documents.slice(3)) {
      expect(nextStatus("post_event", {
        ...complete, documents: complete.documents.filter((item) => item.docType !== doc.docType),
      })).toBe("post_event");
    }
    for (const sig of complete.signatures.slice(3)) {
      expect(nextStatus("post_event", {
        ...complete, signatures: complete.signatures.filter((item) => item !== sig),
      })).toBe("post_event");
    }
    expect(nextStatus("post_event", {
      ...complete, hasActiveReserve: false, documents: complete.documents.slice(3),
      signatures: complete.signatures.slice(3),
    })).toBe("cleared");
  });

  test("preserves earned statuses if facts are removed and treats cleared and cancelled as terminal", () => {
    expect(nextStatus("pre_event", empty)).toBe("pre_event");
    expect(nextStatus("approved", empty)).toBe("approved");
    expect(nextStatus("post_event", empty)).toBe("post_event");
    expect(nextStatus("cleared", empty)).toBe("cleared");
    expect(nextStatus("cleared", { ...complete, startPostEvent: true })).toBe("cleared");
    expect(nextStatus("cancelled", { ...complete, startPostEvent: true })).toBe("cancelled");
  });
});
