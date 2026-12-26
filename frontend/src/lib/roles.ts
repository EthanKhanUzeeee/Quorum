import type { Role, User } from './types';

/** The highest role the user holds; admin also carries officer, so it wins. */
export function currentRole(user: User): Role {
  for (const role of ['admin', 'treasurer', 'officer'] as const) {
    if (user.roles.includes(role)) return role;
  }
  return 'member';
}

// Button is a fixed-height single line by default; this holds two lines that may wrap.
export const twoLineButton = 'h-auto! min-h-11 w-full flex-col gap-0! py-2 whitespace-normal!';
