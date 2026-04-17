import type { Config, Context } from '@netlify/functions'
import { getStore } from '@netlify/blobs'

const VALID_PLACES = new Set([
  'Panagyurishte',
  'Plovdiv',
  'Koprivshtitsa',
  'Klisura',
  'Strelcha',
  'Pazardzhik',
  'Batak',
  'Perushtitsa',
])

type Counts = Record<string, number>

async function readCounts(): Promise<Counts> {
  const store = getStore({ name: 'dashboard-stats', consistency: 'strong' })
  const data = (await store.get('place-views', { type: 'json' })) as Counts | null
  const counts: Counts = {}
  for (const place of VALID_PLACES) counts[place] = 0
  if (data) for (const [k, v] of Object.entries(data)) if (VALID_PLACES.has(k)) counts[k] = Number(v) || 0
  return counts
}

export default async (req: Request, _context: Context) => {
  const store = getStore({ name: 'dashboard-stats', consistency: 'strong' })

  if (req.method === 'GET') {
    const counts = await readCounts()
    const totalViews = Object.values(counts).reduce((a, b) => a + b, 0)
    return Response.json({ counts, totalViews, updatedAt: new Date().toISOString() })
  }

  if (req.method === 'POST') {
    let body: unknown
    try {
      body = await req.json()
    } catch {
      return Response.json({ error: 'Invalid JSON body' }, { status: 400 })
    }
    const place = (body as { place?: string })?.place
    if (!place || !VALID_PLACES.has(place)) {
      return Response.json({ error: 'Unknown place' }, { status: 400 })
    }
    const counts = await readCounts()
    counts[place] = (counts[place] || 0) + 1
    await store.setJSON('place-views', counts)
    return Response.json({ ok: true, place, count: counts[place] })
  }

  return new Response('Method Not Allowed', { status: 405 })
}

export const config: Config = {
  path: '/api/stats',
}
