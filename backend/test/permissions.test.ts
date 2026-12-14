import { describe, expect, it } from "vitest";
import {
  canEditProject,
  canReadFile,
  isAdmin,
  isOfficerLevel,
  isProjectHead,
  isTreasurer,
} from "../src/lib/permissions.js";
import type { Role } from "../src/lib/permissions.js";

const project = { headId: 1, coHeadId: 2 };
const head = { id: 1, roles: ["member"] as const, active: true };
const coHead = { ...head, id: 2 };
const member = { ...head, id: 3 };
const officer = { ...member, roles: ["officer"] as const };

describe("permissions", () => {
  it.each<{ role: Role; officer: boolean; treasurer: boolean; admin: boolean }>(
    [
      { role: "admin", officer: true, treasurer: false, admin: true },
      { role: "treasurer", officer: true, treasurer: true, admin: false },
      { role: "officer", officer: true, treasurer: false, admin: false },
      { role: "member", officer: false, treasurer: false, admin: false },
    ],
  )(
    "checks the roles held by a $role",
    ({ role, officer, treasurer, admin }) => {
      const user = { roles: ["member", role] as const };
      expect(isOfficerLevel(user)).toBe(officer);
      expect(isTreasurer(user)).toBe(treasurer);
      expect(isAdmin(user)).toBe(admin);
    },
  );

  it("allows both project heads and any officer-level user to edit", () => {
    expect(isProjectHead(head, project)).toBe(true);
    expect(isProjectHead(coHead, project)).toBe(true);
    expect(isProjectHead(officer, project)).toBe(false);
    expect(isProjectHead(head, { headId: null, coHeadId: null })).toBe(false);
    expect(canEditProject(head, project)).toBe(true);
    expect(canEditProject(coHead, project)).toBe(true);
    expect(canEditProject(officer, project)).toBe(true);
    expect(canEditProject(member, project)).toBe(false);
  });

  it("restricts Student Agreement files to officer-level users and the project's heads", () => {
    const file = { docType: "student_agreement", project };
    expect(canReadFile(head, file)).toBe(true);
    expect(canReadFile(coHead, file)).toBe(true);
    expect(canReadFile(officer, file)).toBe(true);
    expect(canReadFile(member, file)).toBe(false);
    expect(canReadFile(head, { ...file, project: null })).toBe(false);
    expect(canReadFile(member, { docType: "budget_proposal", project })).toBe(
      true,
    );
    expect(canReadFile({ ...officer, active: false }, file)).toBe(false);
    expect(
      canReadFile(
        { ...member, active: false },
        { docType: null, project: null },
      ),
    ).toBe(false);
  });
});
