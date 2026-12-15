import type { Role } from '../../lib/types';

export const roleLabels: Record<Role, string> = {
  admin: 'Admin',
  treasurer: 'Treasurer',
  officer: 'Officer',
  member: 'Member',
};

export const allRoles = Object.keys(roleLabels) as Role[];

// Mirrors the server's domain rule so a typo is caught before the request.
const xuEmail = /^[^\s@]+@(my\.)?xu\.edu\.ph$/;

export function normalizeEmail(email: string): string {
  return email.trim().toLowerCase();
}

export function emailError(email: string): string | undefined {
  const value = normalizeEmail(email);
  if (!value) return 'Enter an email';
  if (!xuEmail.test(value)) return 'Use an @my.xu.edu.ph or @xu.edu.ph email';
  return undefined;
}
