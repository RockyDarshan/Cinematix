const API_BASE_URL = "https://api.themoviedb.org/3";

// Server-only proxy for the movie grid + search-suggestions dropdown.
// The browser calls THIS route (e.g. /api/tmdb/movies?query=batman) instead
// of hitting TMDB directly, so the TMDB token never has to be shipped to
// the client as a NEXT_PUBLIC_* env var.
export async function GET(request) {
  const { searchParams } = new URL(request.url);
  const query = searchParams.get("query")?.trim() || "";

  const apiToken = (process.env.TMDB_API_KEY || "").trim();
  if (!apiToken) {
    console.error("TMDB_API_KEY is not set on the server.");
    return Response.json(
      { error: "Server is missing TMDB_API_KEY." },
      { status: 500 },
    );
  }

  const endpoint = query
    ? `${API_BASE_URL}/search/movie?query=${encodeURIComponent(query)}&page=1`
    : `${API_BASE_URL}/discover/movie?sort_by=popularity.desc&page=1`;

  try {
    const res = await fetch(endpoint, {
      headers: {
        accept: "application/json",
        Authorization: `Bearer ${apiToken}`,
      },
      // Search results change per-query; don't let Next cache stale ones.
      cache: "no-store",
    });

    const data = await res.json().catch(() => null);

    if (!res.ok) {
      console.error("TMDB error:", res.status, data?.status_message || data);
      return Response.json(
        { error: data?.status_message || "Failed to fetch movies from TMDB." },
        { status: res.status },
      );
    }

    return Response.json(data);
  } catch (error) {
    console.error("TMDB proxy fetch failed:", error.message);
    return Response.json({ error: "Failed to reach TMDB." }, { status: 502 });
  }
}
