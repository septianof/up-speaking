import { createHash, randomUUID } from 'node:crypto'
import { existsSync, readFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import path from 'node:path'
import { spawnSync } from 'node:child_process'
import ExcelJS from 'exceljs'
import nextEnv from '@next/env'

const PROJECT_REF = 'prmltbhkrvdjdfzhwcxv'
const BUCKET = 'question-images'
const ROOT = process.cwd()
const SOURCE_FILES = [
  ['SD', 'sd'],
  ['SMP', 'smp'],
  ['SMA', 'sma'],
  ['UMUM', 'general'],
]

nextEnv.loadEnvConfig(ROOT)

function fail(message) {
  console.error(`Gagal: ${message}`)
  process.exit(1)
}

function hasFlag(name) {
  return process.argv.includes(name)
}

function escapeSql(value) {
  return `'${String(value).replaceAll("'", "''")}'`
}

function stableUuid(key) {
  const namespace = Buffer.from('f47ac10b58cc4372a5670e02b2c3d479', 'hex')
  const digest = createHash('sha1').update(namespace).update(key).digest()
  digest[6] = (digest[6] & 0x0f) | 0x50
  digest[8] = (digest[8] & 0x3f) | 0x80
  const hex = digest.subarray(0, 16).toString('hex')
  return `${hex.slice(0, 8)}-${hex.slice(8, 12)}-${hex.slice(12, 16)}-${hex.slice(16, 20)}-${hex.slice(20)}`
}

function cli(args, { capture = false } = {}) {
  const bin = path.join(ROOT, 'node_modules', 'supabase', 'dist', 'supabase.js')
  if (!existsSync(bin)) fail('Supabase CLI lokal tidak ditemukan. Jalankan npm install terlebih dahulu.')
  const result = spawnSync(process.execPath, [bin, ...args], {
    cwd: ROOT,
    encoding: 'utf8',
    stdio: capture ? ['ignore', 'pipe', 'pipe'] : 'inherit',
  })
  if (result.status !== 0) {
    if (capture) console.error(result.stderr || result.stdout)
    fail(`Perintah Supabase gagal (exit ${result.status ?? result.error?.message}).`)
  }
  return result.stdout || ''
}

async function loadQuestions() {
  const questions = []
  const images = new Map()
  for (const [targetLevel, sourceName] of SOURCE_FILES) {
    const filePath = path.join(ROOT, 'docs', 'dataset', `placement_test_${sourceName}.csv`)
    const workbook = new ExcelJS.Workbook()
    await workbook.csv.readFile(filePath)
    const sheet = workbook.worksheets[0]
    if (!sheet) fail(`CSV ${filePath} tidak memiliki sheet.`)
    const headers = sheet.getRow(1).values.slice(1).map(String)
    const col = Object.fromEntries(headers.map((header, index) => [header, index + 1]))
    for (const required of ['id', 'question', 'option_a', 'option_b', 'option_c', 'option_d', 'correct_answer', 'image_file']) {
      if (!col[required]) fail(`Kolom ${required} tidak ditemukan di ${filePath}.`)
    }
    for (let rowNumber = 2; rowNumber <= sheet.rowCount; rowNumber += 1) {
      const row = sheet.getRow(rowNumber)
      const value = (name) => String(row.getCell(col[name]).value ?? '').trim()
      const sourceId = value('id')
      const questionText = value('question')
      const correct = value('correct_answer').toUpperCase()
      const options = ['a', 'b', 'c', 'd']
        .map((letter) => ({ letter: letter.toUpperCase(), text: value(`option_${letter}`) }))
        .filter((option) => option.text)
      if (!sourceId || !questionText || options.length < 2 || !options.some((option) => option.letter === correct)) {
        fail(`Data soal tidak lengkap atau kunci tidak valid: ${sourceName} baris ${rowNumber}.`)
      }
      if (questions.some((question) => question.sourceId === sourceId)) fail(`ID soal sumber duplikat: ${sourceId}.`)
      const sourceImage = value('image_file')
      let imageObject = null
      if (sourceImage) {
        if (!sourceImage.startsWith('assets/images/')) fail(`Path gambar di luar folder sumber yang diizinkan: ${sourceImage}`)
        const imagePath = path.join(ROOT, sourceImage)
        if (!existsSync(imagePath)) fail(`File gambar tidak ditemukan: ${sourceImage}`)
        const objectName = path.basename(sourceImage)
        if (images.has(objectName) && images.get(objectName) !== imagePath) fail(`Nama gambar duplikat: ${objectName}`)
        images.set(objectName, imagePath)
        imageObject = objectName
      }
      questions.push({ targetLevel, sourceId, questionText, options, correct, imageObject })
    }
  }
  const expected = { SD: 40, SMP: 30, SMA: 30, UMUM: 40 }
  for (const [level, count] of Object.entries(expected)) {
    const actual = questions.filter((question) => question.targetLevel === level).length
    if (actual !== count) fail(`Jumlah soal ${level}=${actual}; seharusnya ${count}.`)
  }
  if (questions.length !== 140) fail(`Jumlah total soal ${questions.length}; seharusnya 140.`)
  if (images.size !== 13) fail(`Jumlah gambar ${images.size}; seharusnya 13.`)
  return { questions, images }
}

function getHeaders() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY
  if (!url || !key) fail('NEXT_PUBLIC_SUPABASE_URL atau SUPABASE_SERVICE_ROLE_KEY belum terkonfigurasi di .env.local.')
  const actualRef = new URL(url).hostname.split('.')[0]
  if (actualRef !== PROJECT_REF) fail(`URL Supabase menunjuk project ${actualRef}, bukan database uji yang disetujui (${PROJECT_REF}).`)
  return { url, key, headers: { apikey: key, Authorization: `Bearer ${key}` } }
}

async function listObjects(url, headers) {
  const response = await fetch(`${url}/storage/v1/object/list/${BUCKET}`, {
    method: 'POST',
    headers: { ...headers, 'Content-Type': 'application/json' },
    body: JSON.stringify({ prefix: '', limit: 1000, offset: 0 }),
  })
  const body = await response.json()
  if (!response.ok) fail(`Gagal membaca bucket ${BUCKET}: ${body.message || response.statusText}`)
  return Array.isArray(body) ? body.map((item) => item.name).filter((name) => name !== '.emptyFolderPlaceholder') : []
}

async function uploadImages(url, headers, images) {
  for (const [objectName, filePath] of images) {
    const content = readFileSync(filePath)
    const type = objectName.toLowerCase().endsWith('.png') ? 'image/png'
      : objectName.toLowerCase().endsWith('.webp') ? 'image/webp' : 'image/jpeg'
    const response = await fetch(`${url}/storage/v1/object/${BUCKET}/${encodeURIComponent(objectName)}`, {
      method: 'POST',
      headers: { ...headers, 'Content-Type': type, 'x-upsert': 'true', 'cache-control': '31536000' },
      body: content,
    })
    if (!response.ok) fail(`Gagal mengunggah ${objectName}: ${(await response.text()).slice(0, 300)}`)
  }
}

async function removeNonBaselineObjects(url, headers, names, baselineNames) {
  const stale = names.filter((name) => !baselineNames.has(name))
  for (let offset = 0; offset < stale.length; offset += 100) {
    const batch = stale.slice(offset, offset + 100)
    const response = await fetch(`${url}/storage/v1/object/${BUCKET}`, {
      method: 'DELETE',
      headers: { ...headers, 'Content-Type': 'application/json' },
      body: JSON.stringify({ prefixes: batch }),
    })
    if (!response.ok) fail(`Data DB sudah direset, tetapi penghapusan file QA gagal: ${(await response.text()).slice(0, 300)}`)
  }
  return stale
}

function createResetSql(questions, url) {
  const rows = questions.map((question) => {
    const questionId = stableUuid(`question:${question.sourceId}`)
    const imageUrl = question.imageObject
      ? `${url}/storage/v1/object/public/${BUCKET}/${encodeURIComponent(question.imageObject)}`
      : null
    const questionRow = `(${escapeSql(questionId)}::uuid, ${escapeSql(question.targetLevel)}, ${escapeSql(question.questionText)}, true, null, now(), ${imageUrl ? escapeSql(imageUrl) : 'null'})`
    const optionRows = question.options.map((option, index) =>
      `(${escapeSql(stableUuid(`option:${question.sourceId}:${option.letter}`))}::uuid, ${escapeSql(questionId)}::uuid, ${escapeSql(option.text)}, ${option.letter === question.correct}, ${index + 1})`
    )
    return { questionRow, optionRows }
  })
  const questionValues = rows.map((row) => row.questionRow).join(',\n')
  const optionValues = rows.flatMap((row) => row.optionRows).join(',\n')
  return `BEGIN;

TRUNCATE TABLE
  public.placement_evaluations,
  public.test_responses,
  public.test_sessions,
  public.question_options,
  public.questions,
  public.students
CASCADE;

DO $$
BEGIN
  IF (SELECT count(*) FROM public.profiles WHERE role = 'ADMIN') <> 1 THEN
    RAISE EXCEPTION 'Reset dibatalkan: database harus memiliki tepat satu akun ADMIN.';
  END IF;
END $$;

DELETE FROM auth.users AS auth_user
WHERE NOT EXISTS (
  SELECT 1 FROM public.profiles AS profile
  WHERE profile.id = auth_user.id AND profile.role = 'ADMIN'
);

INSERT INTO public.questions (id, target_level, question_text, is_active, created_by, created_at, image_url)
VALUES
${questionValues};

INSERT INTO public.question_options (id, question_id, option_text, is_correct, sort_order)
VALUES
${optionValues};

COMMIT;
`
}

async function main() {
  const apply = hasFlag('--apply')
  const suppliedRef = process.argv.find((arg) => arg.startsWith('--project-ref='))?.split('=')[1]
  if (apply && suppliedRef !== PROJECT_REF) {
    fail(`Mode apply wajib menyertakan --project-ref=${PROJECT_REF}. Tidak ada perubahan yang dibuat.`)
  }
  const { url, headers, key } = getHeaders()
  const { questions, images } = await loadQuestions()
  const currentObjects = await listObjects(url, headers)
  const baselineNames = new Set(images.keys())

  console.log(`Project: up-speaking (${PROJECT_REF}), database uji yang disetujui`)
  console.log(`Mode: ${apply ? 'APPLY' : 'DRY RUN (tidak mengubah apa pun)'}`)
  console.log('Data sumber: 140 soal (SD 40, SMP 30, SMA 30, UMUM 40), 13 gambar.')
  console.log(`Bucket ${BUCKET}: ${currentObjects.length} objek saat ini${currentObjects.length ? ` (${currentObjects.join(', ')})` : ''}.`)
  console.log('Reset DB: hapus siswa, sesi, respons, evaluasi, soal, opsi, dan semua akun Auth non-Admin; placement_levels dan akun Admin dipertahankan.')
  console.log('CSV skill, indicator, level, dan metadata lain tidak diimpor.')
  if (!apply) {
    console.log(`Untuk menjalankan reset: node scripts/reset-test-baseline.mjs --apply --project-ref=${PROJECT_REF}`)
    return
  }

  if (!key) fail('Service role key tidak tersedia.')
  await uploadImages(url, headers, images)
  const sqlPath = path.join(tmpdir(), `up-speaking-baseline-${randomUUID()}.sql`)
  try {
    const { writeFileSync, unlinkSync } = await import('node:fs')
    writeFileSync(sqlPath, createResetSql(questions, url), { encoding: 'utf8', flag: 'wx' })
    cli(['db', 'query', `--remote=${PROJECT_REF}`, `--file=${sqlPath}`, '--yes'])
  } finally {
    const { unlinkSync } = await import('node:fs')
    try { unlinkSync(sqlPath) } catch { /* temporary file may not have been created */ }
  }
  const stale = await removeNonBaselineObjects(url, headers, currentObjects, baselineNames)
  console.log(`Selesai. 140 soal dan ${images.size} gambar baseline tersimpan; ${stale.length} objek QA lama dibersihkan.`)
  console.log('Akun Admin dan placement_levels dipertahankan. Data siswa, tutor, sesi, respons, dan evaluasi telah dikosongkan.')
}

main().catch((error) => fail(error?.message || String(error)))
