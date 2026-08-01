import { NextRequest } from 'next/server'
import { requireUser, jsonSuccess, handleError } from '@/lib/api-utils'
import crypto from 'crypto'

export async function GET(req: NextRequest) {
  try {
    await requireUser(req)

    const cloudName = process.env.NEXT_PUBLIC_CLOUDINARY_CLOUD_NAME
    const apiKey = process.env.CLOUDINARY_API_KEY
    const apiSecret = process.env.CLOUDINARY_API_SECRET

    if (!cloudName || !apiKey || !apiSecret) {
      return jsonSuccess({
        cloud_name: null,
        api_key: null,
        timestamp: 0,
        folder: '',
        signature: '',
        error: 'Cloudinary is not configured.',
      })
    }

    const timestamp = Date.now()
    const folder = `swadlink/menu/${timestamp}`
    const params = [`folder=${folder}`, `timestamp=${timestamp}`]
    params.sort()
    const signature = crypto
      .createHash('sha1')
      .update(`${params.join('&')}${apiSecret}`)
      .digest('hex')

    return jsonSuccess({
      cloud_name: cloudName,
      api_key: apiKey,
      timestamp,
      folder,
      signature,
    })
  } catch (e) {
    return handleError(e)
  }
}
