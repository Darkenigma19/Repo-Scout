import { type FormEvent, useEffect, useRef, useState } from "react";
import { searchRepositories, type SearchParams } from "./api";
import type { Repo } from "./types";

const suggestions = [
  "design system",
  "react animation",
  "golang cli",
  "developer portfolio",
  "data visualization",
];

const numberFormatter = new Intl.NumberFormat("en-US");

function App() {
  const [query, setQuery] = useState("design system");
  const [language, setLanguage] = useState("TypeScript");
  const [sort, setSort] = useState<"stars" | "forks" | "updated">("stars");
  const [order, setOrder] = useState<"desc" | "asc">("desc");

  const [results, setResults] = useState<Repo[]>([]);
  const [totalCount, setTotalCount] = useState(0);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [lastQuery, setLastQuery] = useState("");

  const abortRef = useRef<AbortController | null>(null);

  const runSearch = async (overrides: Partial<SearchParams> = {}) => {
    const trimmedQuery = (overrides.query ?? query).trim();
    if (!trimmedQuery) {
      setError("Add a search term to start exploring.");
      return;
    }

    const params: SearchParams = {
      query: trimmedQuery,
      language: (overrides.language ?? language).trim() || undefined,
      sort: overrides.sort ?? sort,
      order: overrides.order ?? order,
    };

    abortRef.current?.abort();
    const controller = new AbortController();
    abortRef.current = controller;

    setLoading(true);
    setError(null);

    try {
      const payload = await searchRepositories(params, controller.signal);
      setResults(payload.items);
      setTotalCount(payload.total_count);
      setLastQuery(params.query);
    } catch (err) {
      if (err instanceof DOMException && err.name === "AbortError") {
        return;
      }
      setError(err instanceof Error ? err.message : "Something went wrong.");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    runSearch();
    return () => abortRef.current?.abort();
  }, []);

  const handleSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    runSearch();
  };

  const handleSuggestion = (value: string) => {
    setQuery(value);
    runSearch({ query: value });
  };

  const formattedTotal = numberFormatter.format(totalCount);

  return (
    <div className="page">
      <header className="hero">
        <div className="hero-copy animate delay-1">
          <p className="eyebrow">Repo Scout</p>
          <h1>Find the repositories worth starring.</h1>
          <p className="subhead">
            Explore GitHub by topic, language, and momentum. Powered by a Go API
            and a fast React UI.
          </p>
          <div className="quick-picks">
            {suggestions.map((suggestion) => (
              <button
                key={suggestion}
                type="button"
                className="chip"
                onClick={() => handleSuggestion(suggestion)}
              >
                {suggestion}
              </button>
            ))}
          </div>
        </div>
        <div className="hero-card animate delay-2">
          <div className="stat-block">
            <span>Latest query</span>
            <strong>{lastQuery || query}</strong>
          </div>
          <div className="stat-block">
            <span>Language focus</span>
            <strong>{language.trim() || "Any"}</strong>
          </div>
          <div className="stat-block">
            <span>Sorting by</span>
            <strong>
              {sort} ({order})
            </strong>
          </div>
        </div>
      </header>

      <section className="panel animate delay-3">
        <form className="search-form" onSubmit={handleSubmit}>
          <label className="field" htmlFor="query">
            <span>Search terms</span>
            <input
              id="query"
              value={query}
              onChange={(event) => setQuery(event.target.value)}
              placeholder="design system, ai tools, component library"
            />
          </label>
          <label className="field" htmlFor="language">
            <span>Language (optional)</span>
            <input
              id="language"
              value={language}
              onChange={(event) => setLanguage(event.target.value)}
              placeholder="TypeScript, Go, Python"
            />
          </label>
          <label className="field" htmlFor="sort">
            <span>Sort by</span>
            <select
              id="sort"
              value={sort}
              onChange={(event) =>
                setSort(event.target.value as "stars" | "forks" | "updated")
              }
            >
              <option value="stars">Stars</option>
              <option value="forks">Forks</option>
              <option value="updated">Recently updated</option>
            </select>
          </label>
          <label className="field" htmlFor="order">
            <span>Order</span>
            <select
              id="order"
              value={order}
              onChange={(event) =>
                setOrder(event.target.value as "desc" | "asc")
              }
            >
              <option value="desc">Descending</option>
              <option value="asc">Ascending</option>
            </select>
          </label>
          <button className="button" type="submit" disabled={loading}>
            {loading ? "Searching..." : "Search GitHub"}
          </button>
        </form>
        <div className="panel-footer">
          <span className="status">
            {loading
              ? "Scanning GitHub..."
              : `${formattedTotal} repositories found`}
          </span>
          <span className="muted">
            Tip: add a GitHub token for more requests.
          </span>
        </div>
      </section>

      <section className="results">
        {error && (
          <div className="error-card animate delay-4">
            <h2>Search failed</h2>
            <p>{error}</p>
          </div>
        )}

        {!error && loading && (
          <div className="grid">
            {Array.from({ length: 6 }).map((_, index) => (
              <div key={index} className="card skeleton" />
            ))}
          </div>
        )}

        {!error && !loading && results.length === 0 && (
          <div className="empty-state animate delay-4">
            <h2>No repositories yet</h2>
            <p>Try a different phrase or remove the language filter.</p>
          </div>
        )}

        {!error && !loading && results.length > 0 && (
          <div className="grid">
            {results.map((repo) => (
              <article key={repo.id} className="card animate delay-4">
                <div className="card-top">
                  <div>
                    <p className="repo-label">{repo.full_name}</p>
                    <h2>{repo.name}</h2>
                  </div>
                  <img
                    src={repo.owner.avatar_url}
                    alt={repo.owner.login}
                    className="avatar"
                    loading="lazy"
                  />
                </div>
                <p className="repo-description">
                  {repo.description || "No description provided."}
                </p>
                <div className="meta">
                  <span className="chip">{repo.language || "Unknown"}</span>
                  {repo.license && (
                    <span className="chip muted-chip">{repo.license.name}</span>
                  )}
                  <span className="updated">
                    Updated {new Date(repo.updated_at).toLocaleDateString()}
                  </span>
                </div>
                <div className="stats">
                  <div>
                    <span>Stars</span>
                    <strong>
                      {numberFormatter.format(repo.stargazers_count)}
                    </strong>
                  </div>
                  <div>
                    <span>Forks</span>
                    <strong>{numberFormatter.format(repo.forks_count)}</strong>
                  </div>
                  <a
                    className="link"
                    href={repo.html_url}
                    target="_blank"
                    rel="noreferrer"
                  >
                    View on GitHub
                  </a>
                </div>
              </article>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}

export default App;
