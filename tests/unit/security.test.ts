import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'
import { createHmac } from 'crypto'
import { verifyStaffAuth } from '@/lib/supabase/auth-guard'
import {
  createStudentToken,
  verifyStudentToken,
} from '@/lib/student-token'
import { getClientIp, checkRateLimit } from '@/lib/rate-limiter'

const { mockGetUser, mockSingleProfile } = vi.hoisted(() => ({
  mockGetUser: vi.fn(),
  mockSingleProfile: vi.fn(),
}))

vi.mock('@/lib/supabase/server', () => ({
  createClient: () => ({ auth: { getUser: mockGetUser } }),
}))

vi.mock('@/lib/supabase/admin', () => ({
  createAdminClient: () => ({
    from: () => ({
      select: () => ({ eq: () => ({ single: mockSingleProfile }) }),
    }),
  }),
}))

const signTokenPayload = (payload: string) => {
  const encodedPayload = Buffer.from(payload).toString('base64url')
  const secret = process.env.STUDENT_TOKEN_SECRET || process.env.SUPABASE_SERVICE_ROLE_KEY!
  const signature = createHmac('sha256', secret)
    .update(encodedPayload)
    .digest('base64url')
  return `${encodedPayload}.${signature}`
}

describe('Security Controls & Token Verification', () => {
  const originalEnv = process.env

  beforeEach(() => {
    vi.resetModules()
    process.env = { ...originalEnv }
    process.env.SUPABASE_SERVICE_ROLE_KEY =
      'test-service-role-key-with-sufficient-length-for-hmac-sha256'
    mockGetUser.mockResolvedValue({
      data: { user: { id: 'staff-1', email: 'staff@example.com' } },
      error: null,
    })
    mockSingleProfile.mockResolvedValue({
      data: { id: 'staff-1', role: 'ACADEMIC' },
      error: null,
    })
  })

  afterEach(() => {
    vi.useRealTimers()
    process.env = originalEnv
  })

  it('harus menandatangani dan memverifikasi token siswa secara sah', () => {
    const payload = {
      studentId: 'e0000000-0000-0000-0000-000000000001',
      sessionId: 's0000000-0000-0000-0000-000000000001',
      deviceToken: 'dev-token-abc',
    }

    const token = createStudentToken(payload)
    expect(typeof token).toBe('string')
    expect(token).toContain('.')

    const verified = verifyStudentToken(token)
    expect(verified).not.toBeNull()
    expect(verified?.studentId).toBe(payload.studentId)
    expect(verified?.sessionId).toBe(payload.sessionId)
    expect(verified?.deviceToken).toBe(payload.deviceToken)
  })

  it('harus menolak token yang tanda tangannya telah diubah (Tampering Defense)', () => {
    const payload = {
      studentId: 'e0000000-0000-0000-0000-000000000001',
    }

    const token = createStudentToken(payload)
    const [encodedPayload] = token.split('.')
    const tamperedToken = `${encodedPayload}.invalidsignature123`

    expect(verifyStudentToken(tamperedToken)).toBeNull()
  })

  it('harus menolak string token yang tidak valid atau null', () => {
    expect(verifyStudentToken(null)).toBeNull()
    expect(verifyStudentToken(undefined)).toBeNull()
    expect(verifyStudentToken('')).toBeNull()
    expect(verifyStudentToken('malformed-token')).toBeNull()
  })

  it('harus menolak token dengan payload yang sudah kedaluwarsa', () => {
    const token = signTokenPayload(JSON.stringify({
      studentId: 'e0000000-0000-0000-0000-000000000001',
      createdAt: Date.now() - 7 * 24 * 60 * 60 * 1000 - 1,
    }))

    expect(verifyStudentToken(token)).toBeNull()
  })

  it('harus menolak payload JSON rusak dengan signature yang valid', () => {
    expect(verifyStudentToken(signTokenPayload('{invalid json'))).toBeNull()
  })

  it('harus melempar error (fail-closed) jika secret token tidak dikonfigurasi', () => {
    delete process.env.STUDENT_TOKEN_SECRET
    delete process.env.SUPABASE_SERVICE_ROLE_KEY

    expect(() =>
      createStudentToken({ studentId: 'test-student-id' })
    ).toThrowError(/Konfigurasi keamanan server gagal/)
  })

  it('harus mengekstrak IP yang valid dari header proxy terpercaya', () => {
    const reqWithVercelIp = new Request('http://localhost', {
      headers: { 'x-vercel-ip': '203.0.113.195' },
    })
    expect(getClientIp(reqWithVercelIp)).toBe('203.0.113.195')

    const reqWithRealIp = new Request('http://localhost', {
      headers: { 'x-real-ip': '198.51.100.22' },
    })
    expect(getClientIp(reqWithRealIp)).toBe('198.51.100.22')

    const reqWithForwarded = new Request('http://localhost', {
      headers: { 'x-forwarded-for': '192.0.2.1, 10.0.0.1' },
    })
    expect(getClientIp(reqWithForwarded)).toBe('192.0.2.1')
  })

  it('harus membatasi laju permintaan saat kuota rate limit terlampaui', () => {
    const testKey = `test-ip-${Date.now()}`
    const config = { maxRequests: 3, windowMs: 10_000 }

    expect(checkRateLimit(testKey, config).success).toBe(true)
    expect(checkRateLimit(testKey, config).success).toBe(true)
    expect(checkRateLimit(testKey, config).success).toBe(true)
    expect(checkRateLimit(testKey, config).success).toBe(false)
  })

  it('membuka jendela permintaan baru setelah rate limit kedaluwarsa', () => {
    const testKey = `expired-window-${Date.now()}`
    const config = { maxRequests: 1, windowMs: 1_000 }
    const startTime = new Date('2026-01-01T00:00:00.000Z')

    vi.useFakeTimers()
    vi.setSystemTime(startTime)

    expect(checkRateLimit(testKey, config).success).toBe(true)
    expect(checkRateLimit(testKey, config).success).toBe(false)

    vi.setSystemTime(new Date(startTime.getTime() + config.windowMs + 1))
    expect(checkRateLimit(testKey, config)).toMatchObject({
      success: true,
      remaining: 0,
    })
  })

  it('mengizinkan Akademik pada endpoint Akademik', async () => {
    const result = await verifyStaffAuth(['ACADEMIC'])

    expect(result.isAuthorized).toBe(true)
    if (result.isAuthorized) expect(result.profile.role).toBe('ACADEMIC')
  })

  it('mengizinkan Admin pada endpoint Admin', async () => {
    mockSingleProfile.mockResolvedValue({
      data: { id: 'staff-1', role: 'ADMIN' },
      error: null,
    })

    const result = await verifyStaffAuth(['ADMIN'])

    expect(result.isAuthorized).toBe(true)
    if (result.isAuthorized) expect(result.profile.role).toBe('ADMIN')
  })

  it('menolak Admin pada endpoint yang hanya boleh diakses Akademik', async () => {
    mockSingleProfile.mockResolvedValue({
      data: { id: 'staff-1', role: 'ADMIN' },
      error: null,
    })

    const result = await verifyStaffAuth(['ACADEMIC'])

    expect(result.isAuthorized).toBe(false)
    if (!result.isAuthorized) expect(result.errorResponse.status).toBe(403)
  })

  it('menolak Akademik pada endpoint yang hanya boleh diakses Admin', async () => {
    const result = await verifyStaffAuth(['ADMIN'])

    expect(result.isAuthorized).toBe(false)
    if (!result.isAuthorized) expect(result.errorResponse.status).toBe(403)
  })
})

