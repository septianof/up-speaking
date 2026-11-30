import { NextResponse } from 'next/server'
import { randomUUID } from 'crypto'
import { createAdminClient } from '@/lib/supabase/admin'
import { verifyStaffAuth } from '@/lib/supabase/auth-guard'

export const dynamic = 'force-dynamic'
const MAX_FILE_SIZE = 2 * 1024 * 1024
const ALLOWED_TYPES = new Set(['image/jpeg', 'image/png', 'image/webp'])

export async function POST(request: Request) {
  const auth = await verifyStaffAuth(['ADMIN', 'TUTOR'])
  if (!auth.isAuthorized) return auth.errorResponse
  if (auth.profile.role !== 'ADMIN' && auth.profile.role !== 'TUTOR_SD') {
    return NextResponse.json({ error: 'Unggah gambar hanya tersedia untuk soal SD' }, { status: 403 })
  }
  const formData = await request.formData()
  const file = formData.get('file')
  if (!(file instanceof File)) return NextResponse.json({ error: 'Pilih file gambar terlebih dahulu' }, { status: 400 })
  if (!ALLOWED_TYPES.has(file.type)) return NextResponse.json({ error: 'Format gambar harus JPG, PNG, atau WebP' }, { status: 400 })
  if (file.size > MAX_FILE_SIZE) return NextResponse.json({ error: 'Ukuran gambar maksimal 2 MB' }, { status: 400 })

  const extension = file.type === 'image/jpeg' ? 'jpg' : file.type.split('/')[1]
  const path = `${randomUUID()}.${extension}`
  const supabase = createAdminClient()
  const { error } = await supabase.storage.from('question-images').upload(path, file, {
    contentType: file.type,
    cacheControl: '31536000',
    upsert: false,
  })
  if (error) return NextResponse.json({ error: 'Gagal mengunggah gambar soal' }, { status: 500 })
  const { data } = supabase.storage.from('question-images').getPublicUrl(path)
  return NextResponse.json({ imageUrl: data.publicUrl })
}
