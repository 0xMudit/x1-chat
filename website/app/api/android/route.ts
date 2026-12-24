import { getAndroid } from "@/lib/android"

export const revalidate = 300

export async function GET() {
  return Response.json(await getAndroid(), { headers: { 'Cache-Control': 'public, max-age=60, s-maxage=300' } })
}
