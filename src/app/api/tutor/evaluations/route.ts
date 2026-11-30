import { NextResponse } from 'next/server'
import { createAdminClient } from '@/lib/supabase/admin'
import { verifyStaffAuth } from '@/lib/supabase/auth-guard'
import { normalizeSingleRelation } from '@/lib/utils'

export const dynamic = 'force-dynamic'
export const fetchCache = 'force-no-store'
export const revalidate = 0

export async function GET(request: Request) {
  try {
    const auth = await verifyStaffAuth(['ADMIN', 'TUTOR'])
    if (!auth.isAuthorized) {
      return auth.errorResponse
    }

    const { searchParams } = new URL(request.url)
    const level = searchParams.get('level') || 'ALL'
    const status = searchParams.get('status') || 'ALL'
    const search = searchParams.get('search') || ''

    // SEC-002: Jika bukan Admin, paksa filter jenjang sesuai peran tutor pengampu
    let enforcedLevel = level
    if (auth.profile.role !== 'ADMIN') {
      enforcedLevel = auth.profile.role.slice(6)
    }

    const supabase = createAdminClient()

    let query = supabase
      .from('students')
      .select(`
        id,
        full_name,
        phone_number,
        target_level,
        created_at,
        test_sessions (
          id,
          status,
          score_percentage,
          elapsed_seconds,
          started_at,
          submitted_at,
          placement_evaluations (
            id,
            level_id,
            placement_levels ( level_name ),
            tutor_notes,
            finalized_at,
            profiles (
              full_name
            )
          )
        )
      `)
      .order('created_at', { ascending: false })

    if (enforcedLevel !== 'ALL') {
      query = query.eq('target_level', enforcedLevel)
    }

    const sanitizedSearch = search.trim().replace(/[,()]/g, '')
    if (sanitizedSearch) {
      query = query.or(
        `full_name.ilike.%${sanitizedSearch}%,phone_number.ilike.%${sanitizedSearch}%`
      )
    }

    const { data: students, error } = await query

    if (error) {
      console.error('Error fetching tutor evaluations:', error)
      return NextResponse.json(
        { error: 'Gagal mengambil data evaluasi siswa' },
        { status: 500 }
      )
    }

    interface TutorProfile {
      full_name: string
    }

    interface EvalInfo {
      id: string
      level_id: string
      placement_levels?: { level_name: string } | { level_name: string }[]
      tutor_notes: string | null
      finalized_at: string
      profiles?: TutorProfile
    }

    interface TutorSessionData {
      id: string
      status: string
      score_percentage: number | null
      elapsed_seconds: number
      started_at: string
      submitted_at: string | null
      placement_evaluations?: EvalInfo[]
    }

    interface EvaluationItem {
      sessionId: string | null
      studentId: string
      fullName: string
      phoneNumber: string
      targetLevel: string
      sessionStatus: string
      scorePercentage: number | null
      elapsedSeconds: number
      submittedAt: string | null
      assignedLevel: string | null
      tutorNotes: string | null
      tutorName: string | null
      finalizedAt: string | null
      createdAt: string
    }

    const evaluationList: EvaluationItem[] = []

    students?.forEach((st) => {
      const sessions = (st.test_sessions as unknown as TutorSessionData[]) || []
      const validSessions = sessions.filter(
        (s) => s.status !== 'RESET'
      )
      const session = validSessions[0]
      const sessionStatus = session?.status || 'NOT_STARTED'

      if (status !== 'ALL' && sessionStatus !== status) {
        return
      }

      const evalData = normalizeSingleRelation(
        session?.placement_evaluations as unknown as EvalInfo | EvalInfo[]
      )
      const tutorProfile = normalizeSingleRelation(
        evalData?.profiles as unknown as TutorProfile | TutorProfile[]
      )

      evaluationList.push({
        sessionId: session?.id || null,
        studentId: st.id,
        fullName: st.full_name,
        phoneNumber: st.phone_number,
        targetLevel: st.target_level,
        sessionStatus: sessionStatus,
        scorePercentage: session?.score_percentage ?? null,
        elapsedSeconds: session?.elapsed_seconds ?? 0,
        submittedAt: session?.submitted_at || session?.started_at || null,
        assignedLevel: normalizeSingleRelation(evalData?.placement_levels as { level_name: string } | { level_name: string }[])?.level_name || null,
        tutorNotes: evalData?.tutor_notes || null,
        tutorName: tutorProfile?.full_name || null,
        finalizedAt: evalData?.finalized_at || null,
        createdAt: st.created_at,
      })
    })

    // Smart Default Sorting:
    // 1. Prioritaskan siswa COMPLETED (Perlu Dinilai) di paling atas, diurutkan dari yang terbaru mengumpulkan ujian (submittedAt DESC).
    // 2. Diikuti FINALIZED (Sudah Dinilai) berdasarkan waktu finalisasi terbaru.
    // 3. Diikuti status lainnya berdasarkan waktu pendaftaran terbaru.
    const getStatusPriority = (status: string) => {
      switch (status) {
        case 'COMPLETED':
          return 1 // Prioritas tertinggi: butuh penilaian segera
        case 'FINALIZED':
          return 2 // Sudah dinilai
        case 'IN_PROGRESS':
          return 3 // Sedang tes
        case 'NOT_STARTED':
          return 4 // Belum tes
        case 'RESET':
          return 5 // Direset
        default:
          return 6
      }
    }

    evaluationList.sort((a, b) => {
      const pA = getStatusPriority(a.sessionStatus)
      const pB = getStatusPriority(b.sessionStatus)
      if (pA !== pB) return pA - pB

      // Antrean COMPLETED diurutkan berdasarkan waktu submit terbaru
      if (a.sessionStatus === 'COMPLETED') {
        const timeA = new Date(a.submittedAt || a.createdAt).getTime()
        const timeB = new Date(b.submittedAt || b.createdAt).getTime()
        return timeB - timeA
      }

      // Riwayat FINALIZED diurutkan berdasarkan waktu finalisasi / submit terbaru
      if (a.sessionStatus === 'FINALIZED') {
        const timeA = new Date(a.finalizedAt || a.submittedAt || a.createdAt).getTime()
        const timeB = new Date(b.finalizedAt || b.submittedAt || b.createdAt).getTime()
        return timeB - timeA
      }

      // Status lainnya diurutkan berdasarkan pendaftaran terbaru
      const timeA = new Date(a.createdAt).getTime()
      const timeB = new Date(b.createdAt).getTime()
      return timeB - timeA
    })

    return NextResponse.json(
      {
        evaluations: evaluationList,
      },
      {
        headers: {
          'Cache-Control':
            'no-store, no-cache, must-revalidate, proxy-revalidate, max-age=0',
          Pragma: 'no-cache',
          Expires: '0',
        },
      }
    )
  } catch (err) {
    console.error('Unexpected error in tutor evaluations GET:', err)
    return NextResponse.json(
      { error: 'Terjadi kesalahan internal server' },
      { status: 500 }
    )
  }
}
