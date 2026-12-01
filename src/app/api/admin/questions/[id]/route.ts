import { NextResponse } from 'next/server'
import { z } from 'zod'
import { createAdminClient } from '@/lib/supabase/admin'
import { verifyStaffAuth } from '@/lib/supabase/auth-guard'
import { uuidSchema } from '@/lib/validators'
import { deleteQuestionImage } from '@/lib/question-image-storage'

const updateQuestionSchema = z.object({
  questionText: z.string().min(5, 'Teks pertanyaan minimal 5 karakter'),
  targetLevel: z.enum(['SD', 'SMP', 'SMA', 'UMUM']),
  imageUrl: z.string().url().nullable().optional(),
  isActive: z.boolean().default(true),
  options: z
    .array(
      z.object({
        id: uuidSchema('ID opsi tidak valid').optional(),
        optionText: z.string().min(1, 'Teks opsi tidak boleh kosong'),
        isCorrect: z.boolean(),
      })
    )
    .min(2, 'Minimal 2 pilihan opsi jawaban')
    .max(5, 'Maksimal 5 pilihan opsi jawaban')
    .refine(
      (opts) => opts.filter((o) => o.isCorrect).length === 1,
      'Harus ada tepat satu opsi yang ditandai sebagai kunci jawaban benar'
    ),
})

export async function PUT(
  request: Request,
  { params }: { params: { id: string } }
) {
  try {
    const auth = await verifyStaffAuth(['ADMIN', 'TUTOR'])
    if (!auth.isAuthorized) {
      return auth.errorResponse
    }

    const questionId = params.id
    const body = await request.json()
    const parsed = updateQuestionSchema.safeParse(body)

    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || 'Input perubahan soal tidak valid' },
        { status: 400 }
      )
    }

    const { questionText, targetLevel, isActive, options, imageUrl } = parsed.data
    if (auth.profile.role !== 'ADMIN' && auth.profile.role.slice(6) !== targetLevel) return NextResponse.json({ error: 'Jenjang soal tidak sesuai dengan akun tutor' }, { status: 403 })
    const supabase = createAdminClient()

    const { data: existingQuestion, error: existingQuestionError } = await supabase
      .from('questions')
      .select('image_url')
      .eq('id', questionId)
      .maybeSingle()

    if (existingQuestionError || !existingQuestion) {
      console.error('Error fetching question before update:', existingQuestionError)
      return NextResponse.json(
        { error: existingQuestionError ? 'Gagal memeriksa gambar soal saat ini' : 'Butir soal tidak ditemukan' },
        { status: existingQuestionError ? 500 : 404 }
      )
    }

    const previousImageUrl = existingQuestion.image_url
    const nextImageUrl = imageUrl || null

    // 1. Perbarui tabel questions
    const { error: updateError } = await supabase
      .from('questions')
      .update({
        question_text: questionText.trim(),
        target_level: targetLevel,
        image_url: imageUrl || null,
        is_active: isActive,
      })
      .eq('id', questionId)

    if (updateError) {
      console.error('Error updating question:', updateError)
      if (nextImageUrl && nextImageUrl !== previousImageUrl) {
        const imageCleanupError = await deleteQuestionImage(supabase, nextImageUrl)
        if (imageCleanupError) console.error('Error cleaning up unused replacement image:', imageCleanupError)
      }
      return NextResponse.json(
        { error: 'Gagal memperbarui butir soal' },
        { status: 500 }
      )
    }

    // 2. Gantikan opsi lama dengan opsi baru secara terstruktur
    await supabase
      .from('question_options')
      .delete()
      .eq('question_id', questionId)

    const optionInserts = options.map((opt, index) => ({
      question_id: questionId,
      option_text: opt.optionText.trim(),
      is_correct: opt.isCorrect,
      sort_order: index + 1,
    }))

    const { data: insertedOptions, error: optError } = await supabase
      .from('question_options')
      .insert(optionInserts)
      .select('*')

    if (optError) {
      console.error('Error re-inserting question options:', optError)
      if (previousImageUrl && previousImageUrl !== nextImageUrl) {
        const imageCleanupError = await deleteQuestionImage(supabase, previousImageUrl)
        if (imageCleanupError) console.error('Error cleaning up replaced question image:', imageCleanupError)
      }
      return NextResponse.json(
        { error: 'Gagal memperbarui opsi jawaban' },
        { status: 500 }
      )
    }

    let warning: string | undefined
    if (previousImageUrl && previousImageUrl !== nextImageUrl) {
      const imageCleanupError = await deleteQuestionImage(supabase, previousImageUrl)
      if (imageCleanupError) {
        console.error('Error cleaning up replaced question image:', imageCleanupError)
        warning = 'Soal tersimpan, tetapi gambar lama gagal dihapus dari storage.'
      }
    }

    return NextResponse.json({
      success: true,
      ...(warning ? { warning } : {}),
      question: {
        id: questionId,
        questionText,
        targetLevel,
        isActive,
        options: (insertedOptions || []).map((o) => ({
          id: o.id,
          optionText: o.option_text,
          isCorrect: o.is_correct,
          sortOrder: o.sort_order,
        })),
      },
    })
  } catch (err) {
    console.error('Unexpected error in question PUT:', err)
    return NextResponse.json(
      { error: 'Terjadi kesalahan internal server' },
      { status: 500 }
    )
  }
}

export async function DELETE(
  request: Request,
  { params }: { params: { id: string } }
) {
  try {
    const auth = await verifyStaffAuth(['ADMIN'])
    if (!auth.isAuthorized) {
      return auth.errorResponse
    }

    const questionId = params.id
    const supabase = createAdminClient()

    const { data: question, error: questionError } = await supabase
      .from('questions')
      .select('image_url')
      .eq('id', questionId)
      .maybeSingle()

    if (questionError) {
      console.error('Error fetching question before delete:', questionError)
      return NextResponse.json(
        { error: 'Gagal memeriksa gambar soal sebelum dihapus' },
        { status: 500 }
      )
    }

    const { count: responseCount, error: responseCheckError } = await supabase
      .from('test_responses')
      .select('id', { count: 'exact', head: true })
      .eq('question_id', questionId)

    if (responseCheckError) {
      console.error('Error checking question responses before delete:', responseCheckError)
      return NextResponse.json(
        { error: 'Gagal memeriksa riwayat pengerjaan soal' },
        { status: 500 }
      )
    }

    if ((responseCount || 0) > 0) {
      return NextResponse.json(
        { error: 'soal sudah pernah dikerjakan, gunakan Nonaktifkan.' },
        { status: 409 }
      )
    }

    const { error } = await supabase
      .from('questions')
      .delete()
      .eq('id', questionId)

    if (error) {
      console.error('Error deleting question:', error)
      return NextResponse.json(
        { error: 'Gagal menghapus soal dari database' },
        { status: 500 }
      )
    }

    let warning: string | undefined
    if (question?.image_url) {
      const imageCleanupError = await deleteQuestionImage(supabase, question.image_url)
      if (imageCleanupError) {
        console.error('Error cleaning up deleted question image:', imageCleanupError)
        warning = 'Soal sudah dihapus, tetapi gambar gagal dihapus dari storage.'
      }
    }

    return NextResponse.json({
      success: true,
      message: 'Soal berhasil dihapus',
      ...(warning ? { warning } : {}),
    })
  } catch (err) {
    console.error('Unexpected error in question DELETE:', err)
    return NextResponse.json(
      { error: 'Terjadi kesalahan internal server' },
      { status: 500 }
    )
  }
}

const updateQuestionStatusSchema = z.object({
  isActive: z.boolean(),
})

export async function PATCH(
  request: Request,
  { params }: { params: { id: string } }
) {
  try {
    const auth = await verifyStaffAuth(['ADMIN'])
    if (!auth.isAuthorized) {
      return auth.errorResponse
    }

    const parsed = updateQuestionStatusSchema.safeParse(await request.json())
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || 'Status soal tidak valid' },
        { status: 400 }
      )
    }

    const { error } = await createAdminClient()
      .from('questions')
      .update({ is_active: parsed.data.isActive })
      .eq('id', params.id)

    if (error) {
      console.error('Error updating question status:', error)
      return NextResponse.json(
        { error: 'Gagal memperbarui status soal' },
        { status: 500 }
      )
    }

    return NextResponse.json({
      success: true,
      message: parsed.data.isActive ? 'Soal berhasil diaktifkan' : 'Soal berhasil dinonaktifkan',
    })
  } catch (err) {
    console.error('Unexpected error in question PATCH:', err)
    return NextResponse.json(
      { error: 'Terjadi kesalahan internal server' },
      { status: 500 }
    )
  }
}
