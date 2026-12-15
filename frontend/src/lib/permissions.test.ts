import { expect, test } from 'vitest';
import { canEditProject, isAdmin, isOfficerLevel, isTreasurer } from './permissions';

test('officer-level is admin, treasurer or officer', () => {
  expect(isOfficerLevel({ roles: ['admin'] })).toBe(true);
  expect(isOfficerLevel({ roles: ['treasurer'] })).toBe(true);
  expect(isOfficerLevel({ roles: ['member', 'officer'] })).toBe(true);
  expect(isOfficerLevel({ roles: ['member'] })).toBe(false);
});

test('admin and treasurer are their own roles', () => {
  expect(isAdmin({ roles: ['admin'] })).toBe(true);
  expect(isAdmin({ roles: ['treasurer', 'officer'] })).toBe(false);
  expect(isTreasurer({ roles: ['treasurer'] })).toBe(true);
  expect(isTreasurer({ roles: ['admin'] })).toBe(false);
});

test('officers and the project heads can edit a project', () => {
  const project = { head: { id: 1 }, coHead: { id: 2 } };
  expect(canEditProject({ id: 1, roles: ['member'] }, project)).toBe(true);
  expect(canEditProject({ id: 2, roles: ['member'] }, project)).toBe(true);
  expect(canEditProject({ id: 3, roles: ['officer'] }, project)).toBe(true);
  expect(canEditProject({ id: 3, roles: ['member'] }, project)).toBe(false);
  expect(canEditProject({ id: 3, roles: ['member'] }, { head: null, coHead: null })).toBe(false);
});
