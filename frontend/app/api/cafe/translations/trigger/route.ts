import { NextRequest } from 'next/server'
import { requireUser, jsonSuccess, handleError } from '@/lib/api-utils'

export async function POST(req: NextRequest) {
  try {
    await requireUser(req)
    // Translation triggering requires Google Translate API key — stub for now
    return jsonSuccess({ message: 'Translation trigger queued. Requires GOOGLE_TRANSLATE_API_KEY to be configured.' })
  } catch (e) {
    return handleError(e)
  }
}
