import type { SupabaseClient } from '@supabase/supabase-js'
import type { Database } from '@/types/database.types'

/** Return an object key only for files owned by this app's public question-images bucket. */
export function getQuestionImageObjectPath(imageUrl: string | null | undefined): string | null {
  if (!imageUrl || !process.env.NEXT_PUBLIC_SUPABASE_URL) return null

  try {
    const image = new URL(imageUrl)
    const supabaseOrigin = new URL(process.env.NEXT_PUBLIC_SUPABASE_URL).origin
    const bucketPrefix = '/storage/v1/object/public/question-images/'

    if (image.origin !== supabaseOrigin || !image.pathname.startsWith(bucketPrefix)) {
      return null
    }

    const objectPath = decodeURIComponent(image.pathname.slice(bucketPrefix.length))
    return objectPath && !objectPath.includes('/') ? objectPath : null
  } catch {
    return null
  }
}

export async function deleteQuestionImage(
  supabase: SupabaseClient<Database>,
  imageUrl: string | null | undefined
) {
  const objectPath = getQuestionImageObjectPath(imageUrl)
  if (!objectPath) return null

  const { error } = await supabase.storage.from('question-images').remove([objectPath])
  return error
}
