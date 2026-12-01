import { createAdminClient } from '@/lib/supabase/admin'

const OFFLINE_GRACE_SECONDS = Number(process.env.OFFLINE_SYNC_GRACE_SECONDS || 120)

export function getOfflineGraceSeconds(): number {
  return Number.isFinite(OFFLINE_GRACE_SECONDS) && OFFLINE_GRACE_SECONDS >= 0
    ? OFFLINE_GRACE_SECONDS
    : 120
}

/** Finalizes a timed-out session from responses already stored on the server. */
export async function finalizeSessionFromStoredResponses(sessionId: string) {
  const supabase = createAdminClient()
  const { data: session, error: sessionError } = await supabase
    .from('test_sessions')
    .select('*')
    .eq('id', sessionId)
    .single()

  if (sessionError || !session) throw new Error('Sesi tes tidak ditemukan')
  if (session.status !== 'IN_PROGRESS') return session

  const { data: responses, error: responsesError } = await supabase
    .from('test_responses')
    .select('question_id, selected_option_id')
    .eq('session_id', sessionId)
  if (responsesError || !responses) {
    throw new Error('Gagal menghitung hasil sesi tes')
  }

  const questionIds = responses.map((response) => response.question_id)
  const { data: correctOptions, error: optionsError } = questionIds.length
    ? await supabase
        .from('question_options')
        .select('id, question_id')
        .in('question_id', questionIds)
        .eq('is_correct', true)
    : { data: [], error: null }
  if (optionsError || !correctOptions) throw new Error('Gagal mengambil kunci jawaban')

  const correctByQuestion = new Map(correctOptions.map((option) => [option.question_id, option.id]))
  const correctCount = responses.filter((response) =>
    response.selected_option_id && response.selected_option_id === correctByQuestion.get(response.question_id)
  ).length
  const scorePercentage = responses.length
    ? Math.round((correctCount / responses.length) * 10000) / 100
    : 0
  const elapsedSeconds = Math.max(0, Math.floor((Date.now() - new Date(session.started_at).getTime()) / 1000))

  const { data: completed, error: updateError } = await supabase
    .from('test_sessions')
    .update({
      status: 'COMPLETED',
      submitted_at: new Date().toISOString(),
      elapsed_seconds: elapsedSeconds,
      score_percentage: scorePercentage,
    })
    .eq('id', sessionId)
    .eq('status', 'IN_PROGRESS')
    .select('*')
    .maybeSingle()

  if (updateError) throw new Error('Gagal menyelesaikan sesi tes')
  return completed
}

export function isPastSessionGrace(expiresAt: string, now = Date.now()): boolean {
  return now > new Date(expiresAt).getTime() + getOfflineGraceSeconds() * 1000
}
