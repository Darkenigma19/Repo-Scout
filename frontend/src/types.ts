export type Owner = {
  login: string
  avatar_url: string
  html_url: string
}

export type License = {
  name: string
} | null

export type Repo = {
  id: number
  name: string
  full_name: string
  html_url: string
  description: string | null
  stargazers_count: number
  forks_count: number
  language: string | null
  updated_at: string
  owner: Owner
  license: License
}

export type SearchResponse = {
  total_count: number
  incomplete_results: boolean
  items: Repo[]
}
