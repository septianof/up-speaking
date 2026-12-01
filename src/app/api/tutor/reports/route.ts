import { NextResponse } from 'next/server'
import { createAdminClient } from '@/lib/supabase/admin'
import { verifyStaffAuth } from '@/lib/supabase/auth-guard'
import { normalizeSingleRelation } from '@/lib/utils'

export const dynamic = 'force-dynamic'

export async function GET(request: Request) {
  try {
    const auth = await verifyStaffAuth(['ADMIN', 'TUTOR'])
    if (!auth.isAuthorized) {
      return auth.errorResponse
    }

    const { searchParams } = new URL(request.url)
    const level = searchParams.get('level') || 'SD'
    const status = searchParams.get('status') || 'ALL'

    // SEC-002: Jika bukan Admin, paksa filter jenjang sesuai peran tutor pengampu
    let enforcedLevel = level
    if (auth.profile.role !== 'ADMIN') {
      enforcedLevel = auth.profile.role.slice(6)
    }

    const supabase = createAdminClient()

    const query = supabase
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
            placement_levels ( level_name ),
            tutor_notes,
            finalized_at,
            profiles (
              full_name
            )
          )
        )
      `)
      .eq('target_level', enforcedLevel)
      .order('created_at', { ascending: false })

    const { data: students, error } = await query

    if (error) {
      console.error('Error fetching tutor reports data:', error)
      return NextResponse.json(
        { error: 'Gagal mengambil data laporan' },
        { status: 500 }
      )
    }

    interface TutorProfile {
      full_name: string
    }

    interface ReportEval {
      placement_levels: { level_name: string } | { level_name: string }[]
      tutor_notes: string | null
      finalized_at: string
      profiles?: TutorProfile
    }

    interface ReportSession {
      id: string
      status: string
      score_percentage: number | null
      elapsed_seconds: number
      started_at: string
      submitted_at: string | null
      placement_evaluations?: ReportEval[]
    }

    interface ReportRow {
      studentId: string
      fullName: string
      phoneNumber: string
      targetLevel: string
      registeredAt: string
      sessionId: string | null
      sessionStatus: string
      scorePercentage: number | null
      elapsedSeconds: number
      submittedAt: string | null
      assignedLevel: string | null
      tutorNotes: string | null
      tutorName: string | null
      finalizedAt: string | null
    }

    const reportRows: ReportRow[] = []

    students?.forEach((st) => {
      // Saring sesi yang bukan RESET dan urutkan sesi terbaru
      const sessions = (st.test_sessions as unknown as ReportSession[]) || []
      const validSessions = sessions
        .filter((s) => s.status !== 'RESET')
        .sort((a, b) => new Date(b.started_at || 0).getTime() - new Date(a.started_at || 0).getTime())
      const session = validSessions[0]

      // Laporan Hasil Placement Test hanya memuat siswa yang sudah menyelesaikan ujian
      if (!session || (session.status !== 'COMPLETED' && session.status !== 'FINALIZED')) {
        return
      }

      const sessionStatus = session.status
      if (status !== 'ALL' && sessionStatus !== status) {
        return
      }

      const evalData = normalizeSingleRelation(
        session?.placement_evaluations as unknown as ReportEval | ReportEval[]
      )
      const tutorProfile = normalizeSingleRelation(
        evalData?.profiles as unknown as
          | { full_name: string }
          | { full_name: string }[]
      )

      reportRows.push({
        studentId: st.id,
        fullName: st.full_name,
        phoneNumber: st.phone_number,
        targetLevel: st.target_level,
        registeredAt: st.created_at,
        sessionId: session?.id || null,
        sessionStatus,
        scorePercentage: session?.score_percentage ?? null,
        elapsedSeconds: session?.elapsed_seconds ?? 0,
        submittedAt: session?.submitted_at || null,
        assignedLevel: normalizeSingleRelation(evalData?.placement_levels)?.level_name || null,
        tutorNotes: evalData?.tutor_notes || null,
        tutorName: tutorProfile?.full_name || null,
        finalizedAt: evalData?.finalized_at || null,
      })
    })

    // Urutkan laporan rekapitulasi berdasarkan waktu terbaru (DESC)
    reportRows.sort((a, b) => {
      const timeA = new Date(a.finalizedAt || a.submittedAt || a.registeredAt).getTime()
      const timeB = new Date(b.finalizedAt || b.submittedAt || b.registeredAt).getTime()
      return timeB - timeA
    })

    return NextResponse.json({
      reports: reportRows,
    })
  } catch (err) {
    console.error('Unexpected error in tutor reports GET:', err)
    return NextResponse.json(
      { error: 'Terjadi kesalahan internal server' },
      { status: 500 }
    )
  }
}
