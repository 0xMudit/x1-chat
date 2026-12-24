import { getAndroid, androidUrl } from "@/lib/android"

export const revalidate = 300

export async function GET() {
  return new Response(null, { status: 307, headers: {
    Location: androidUrl(await getAndroid()), 'Cache-Control': 'public, max-age=60, s-maxage=300'
  } })
}
