import { invalidatePublicCatalog } from '@/lib/catalog-cache';
import { PUBLIC_DEMO } from '@/lib/public-demo';
import { supabaseAdmin } from '@/lib/supabase-admin';
import { NextResponse } from 'next/server';

export const dynamic = 'force-dynamic';

/**
 * Daily Vercel cron. The database only resets when the last reset is over 20 hours old,
 * so calling this URL by hand cannot wipe what a visitor is doing.
 */
export async function GET() {
  const headers = { 'Cache-Control': 'no-store' };
  if (!PUBLIC_DEMO) return NextResponse.json({ error: 'Not found.' }, { status: 404, headers });
  const { data, error } = await supabaseAdmin.rpc('reset_public_demo_if_due');
  if (error) {
    console.error('[reset-demo] failed:', { code: error.code });
    return NextResponse.json({ error: 'Reset failed.' }, { status: 500, headers });
  }
  if (data === true) invalidatePublicCatalog();
  return NextResponse.json({ reset: data === true }, { headers });
}
