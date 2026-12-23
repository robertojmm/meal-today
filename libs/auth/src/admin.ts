export const ADMIN_ROLE = 'admin';

export function isAdmin({ role }: { role?: string | null }): boolean {
  return (role ?? '').split(',').includes(ADMIN_ROLE);
}
