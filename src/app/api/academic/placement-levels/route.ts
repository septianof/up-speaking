import { NextResponse } from 'next/server'
import { z } from 'zod'
import { createAdminClient } from '@/lib/supabase/admin'
import { verifyStaffAuth } from '@/lib/supabase/auth-guard'

export const dynamic = 'force-dynamic'

export async function GET(request: Request) {
  const auth = await verifyStaffAuth(['ACADEMIC'])
  if (!auth.isAuthorized) return auth.errorResponse
  const requested = z.enum(['SD', 'SMP', 'SMA', 'UMUM']).safeParse(
    new URL(request.url).searchParams.get('targetLevel')
  )
  if (!requested.success) return NextResponse.json({ error: 'Jenjang tidak valid' }, { status: 400 })
  const supabase = createAdminClient()
  const { data, error } = await supabase.from('placement_levels').select('id, level_name, sort_order').eq('target_level', requested.data).order('sort_order')
  if (error) return NextResponse.json({ error: 'Gagal memuat pilihan level' }, { status: 500 })
  return NextResponse.json({ levels: data || [] })
}
