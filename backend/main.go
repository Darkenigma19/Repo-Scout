package main

import (
	"encoding/json"
	"fmt"
	"io"
	"log"
	"net/http"
	"net/url"
	"os"
	"strconv"
	"strings"
	"time"
)

const (
	defaultPerPage = 20
	maxPerPage     = 50
	gitHubBaseURL  = "https://api.github.com"
)

type apiError struct {
	Error string `json:"error"`
}

type githubOwner struct {
	Login     string `json:"login"`
	AvatarURL string `json:"avatar_url"`
	HTMLURL   string `json:"html_url"`
}

type githubLicense struct {
	Name string `json:"name"`
}

type githubRepo struct {
	ID              int64          `json:"id"`
	Name            string         `json:"name"`
	FullName        string         `json:"full_name"`
	HTMLURL         string         `json:"html_url"`
	Description     string         `json:"description"`
	StargazersCount int            `json:"stargazers_count"`
	ForksCount      int            `json:"forks_count"`
	Language        string         `json:"language"`
	UpdatedAt       string         `json:"updated_at"`
	Owner           githubOwner    `json:"owner"`
	License         *githubLicense `json:"license"`
}

type githubSearchResponse struct {
	TotalCount        int          `json:"total_count"`
	IncompleteResults bool         `json:"incomplete_results"`
	Items             []githubRepo `json:"items"`
}

type githubError struct {
	Message string `json:"message"`
}

func main() {
	mux := http.NewServeMux()
	mux.HandleFunc("/api/health", handleHealth)
	mux.HandleFunc("/api/search/repositories", handleRepoSearch)

	port := getEnv("PORT", "8080")
	server := &http.Server{
		Addr:              ":" + port,
		Handler:           withCORS(mux),
		ReadHeaderTimeout: 5 * time.Second,
	}

	log.Printf("api listening on :%s", port)
	log.Fatal(server.ListenAndServe())
}

func handleHealth(w http.ResponseWriter, r *http.Request) {
	if r.Method != http.MethodGet {
		writeError(w, http.StatusMethodNotAllowed, "method not allowed")
		return
	}

	writeJSON(w, http.StatusOK, map[string]string{"status": "ok"})
}

func handleRepoSearch(w http.ResponseWriter, r *http.Request) {
	if r.Method == http.MethodOptions {
		w.WriteHeader(http.StatusNoContent)
		return
	}

	if r.Method != http.MethodGet {
		writeError(w, http.StatusMethodNotAllowed, "method not allowed")
		return
	}

	query := strings.TrimSpace(r.URL.Query().Get("q"))
	if query == "" {
		writeError(w, http.StatusBadRequest, "query parameter 'q' is required")
		return
	}

	language := strings.TrimSpace(r.URL.Query().Get("language"))
	sort := sanitizeSort(r.URL.Query().Get("sort"))
	order := sanitizeOrder(r.URL.Query().Get("order"))
	perPage := parsePerPage(r.URL.Query().Get("per_page"))

	normalizedQuery := strings.Join(strings.Fields(query), " ")
	if language != "" {
		normalizedQuery = fmt.Sprintf("%s language:%s", normalizedQuery, sanitizeToken(language))
	}

	params := url.Values{}
	params.Set("q", normalizedQuery)
	if sort != "" {
		params.Set("sort", sort)
	}
	if order != "" {
		params.Set("order", order)
	}
	params.Set("per_page", strconv.Itoa(perPage))

	upstreamURL := fmt.Sprintf("%s/search/repositories?%s", gitHubBaseURL, params.Encode())
	payload, err := fetchGitHub(r, upstreamURL)
	if err != nil {
		writeError(w, http.StatusBadGateway, err.Error())
		return
	}

	writeJSON(w, http.StatusOK, payload)
}

func fetchGitHub(r *http.Request, target string) (githubSearchResponse, error) {
	req, err := http.NewRequestWithContext(r.Context(), http.MethodGet, target, nil)
	if err != nil {
		return githubSearchResponse{}, err
	}

	req.Header.Set("Accept", "application/vnd.github+json")
	req.Header.Set("User-Agent", "assessment-api")

	if token := strings.TrimSpace(os.Getenv("GITHUB_TOKEN")); token != "" {
		req.Header.Set("Authorization", "Bearer "+token)
	}

	client := &http.Client{Timeout: 12 * time.Second}
	resp, err := client.Do(req)
	if err != nil {
		return githubSearchResponse{}, err
	}
	defer resp.Body.Close()

	body, err := io.ReadAll(resp.Body)
	if err != nil {
		return githubSearchResponse{}, err
	}

	if resp.StatusCode != http.StatusOK {
		return githubSearchResponse{}, parseGitHubError(body, resp.StatusCode)
	}

	var payload githubSearchResponse
	if err := json.Unmarshal(body, &payload); err != nil {
		return githubSearchResponse{}, err
	}

	return payload, nil
}

func parseGitHubError(body []byte, status int) error {
	var payload githubError
	if err := json.Unmarshal(body, &payload); err == nil && payload.Message != "" {
		return fmt.Errorf("github api error: %s", payload.Message)
	}

	return fmt.Errorf("github api error: status %d", status)
}

func parsePerPage(value string) int {
	if value == "" {
		return defaultPerPage
	}

	perPage, err := strconv.Atoi(value)
	if err != nil {
		return defaultPerPage
	}

	if perPage < 1 {
		return defaultPerPage
	}
	if perPage > maxPerPage {
		return maxPerPage
	}

	return perPage
}

func sanitizeSort(value string) string {
	normalized := strings.ToLower(strings.TrimSpace(value))
	switch normalized {
	case "stars", "forks", "updated":
		return normalized
	default:
		return ""
	}
}

func sanitizeOrder(value string) string {
	normalized := strings.ToLower(strings.TrimSpace(value))
	switch normalized {
	case "asc", "desc":
		return normalized
	default:
		return ""
	}
}

func sanitizeToken(value string) string {
	if value == "" {
		return value
	}

	return strings.Join(strings.Fields(value), "")
}

func getEnv(key, fallback string) string {
	if value := strings.TrimSpace(os.Getenv(key)); value != "" {
		return value
	}

	return fallback
}

func writeJSON(w http.ResponseWriter, status int, payload any) {
	w.Header().Set("Content-Type", "application/json")
	w.WriteHeader(status)

	encoder := json.NewEncoder(w)
	encoder.SetEscapeHTML(true)
	if err := encoder.Encode(payload); err != nil {
		log.Printf("json encode error: %v", err)
	}
}

func writeError(w http.ResponseWriter, status int, message string) {
	if message == "" {
		message = "unexpected error"
	}

	writeJSON(w, status, apiError{Error: message})
}

func withCORS(next http.Handler) http.Handler {
	return http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		w.Header().Set("Access-Control-Allow-Origin", "*")
		w.Header().Set("Access-Control-Allow-Headers", "Content-Type, Authorization")
		w.Header().Set("Access-Control-Allow-Methods", "GET, OPTIONS")

		next.ServeHTTP(w, r)
	})
}
