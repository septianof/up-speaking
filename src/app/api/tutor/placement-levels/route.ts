import { NextResponse } from 'next/server'
import { createAdminClient } from '@/lib/supabase/admin'
import { verifyStaffAuth } from '@/lib/supabase/auth-guard'

export const dynamic = 'force-dynamic'

export async function GET(request: Request) {
  const auth = await verifyStaffAuth(['TUTOR'])
  if (!auth.isAuthorized) return auth.errorResponse
  const targetLevel = auth.profile.role.slice(6)
  const requested = new URL(request.url).searchParams.get('targetLevel')
  if (requested && requested !== targetLevel) return NextResponse.json({ error: 'Jenjang tidak sesuai dengan akun tutor' }, { status: 403 })
  const supabase = createAdminClient()
  const { data, error } = await supabase.from('placement_levels').select('id, level_name, sort_order').eq('target_level', targetLevel).order('sort_order')
  if (error) return NextResponse.json({ error: 'Gagal memuat pilihan level' }, { status: 500 })
  return NextResponse.json({ levels: data || [] })
}
