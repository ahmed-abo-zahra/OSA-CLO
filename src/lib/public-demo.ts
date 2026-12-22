/**
 * The hosted portfolio demo. It is tied to the demo database itself, not to a flag,
 * so it can never switch on for a store that runs on its own Supabase project.
 */
const DEMO_PROJECT_REF = 'rtokjrupdvftacewvmxm';

export const PUBLIC_DEMO =
  process.env.NEXT_PUBLIC_DEMO_MODE !== 'true' &&
  (process.env.NEXT_PUBLIC_SUPABASE_URL ?? '').startsWith(`https://${DEMO_PROJECT_REF}.supabase.co`);

/** Visitors share one database, so whatever they type is replaced before it is stored. */
export const DEMO_CUSTOMER = {
  name: 'Demo Visitor',
  phone: '01000000000',
  address: 'Sample address, New Damietta',
} as const;

const BLOCKED_WRITES = /^\/api\/(?:admin\/(?:products|discounts|settings)|reviews)(?:\/|$)/;

export function isBlockedDemoWrite(method: string, pathname: string): boolean {
  return PUBLIC_DEMO && !['GET', 'HEAD', 'OPTIONS'].includes(method) && BLOCKED_WRITES.test(pathname);
}
