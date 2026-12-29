import type { Membership, Role } from './types';

const ADMIN: Role[] = ['chairman', 'co_chairman'];
const NOTICE: Role[] = [...ADMIN, 'secretary'];
const EVENT: Role[] = [...NOTICE, 'low_secretary'];
const MONEY: Role[] = [...ADMIN, 'secretary', 'treasurer'];

/** Only decides what to show. The database checks every action again. */
export function can(m: Membership | null) {
  const has = (roles: Role[]) => !!m && m.powers_approved && roles.includes(m.role);
  return { admin: has(ADMIN), notice: has(NOTICE), event: has(EVENT), money: has(MONEY), officer: has([...EVENT, 'treasurer']) };
}
