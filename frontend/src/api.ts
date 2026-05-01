import type { SearchResponse } from './types'

export type SearchParams = {
  query: string
  language?: string
  sort?: 'stars' | 'forks' | 'updated' | ''
  order?: 'desc' | 'asc' | ''
}

export async function searchRepositories(
  params: SearchParams,
  signal?: AbortSignal,
): Promise<SearchResponse> {
  const searchParams = new URLSearchParams()
  searchParams.set('q', params.query)

  if (params.language) {
    searchParams.set('language', params.language)
  }

  if (params.sort) {
    searchParams.set('sort', params.sort)
  }

  if (params.order) {
    searchParams.set('order', params.order)
  }

  const response = await fetch(
    `/api/search/repositories?${searchParams.toString()}`,
    { signal },
  )

  if (!response.ok) {
    let message = `Request failed (${response.status})`

    try {
      const payload = (await response.json()) as { error?: string }
      if (payload.error) {
        message = payload.error
      }
    } catch {
      // ignore JSON parsing errors
    }

    throw new Error(message)
  }

  return (await response.json()) as SearchResponse
}
