import { rateLimit, clientIp } from "../../../../lib/rateLimit";

const API_BASE_URL = "https://api.themoviedb.org/3";

// Retries a transient network failure (e.g. an intermittent DNS/connection
// blip) before giving up — same pattern used in the movie details page.
async function fetchWithRetry(endpoint, options, retries = 2) {
  try {
    return await fetch(endpoint, options);
  } catch (error) {
    if (retries > 0) {
      await new Promise((r) => setTimeout(r, 800));
      return fetchWithRetry(endpoint, options, retries - 1);
    }
    throw error;
  }
}

// Server-only proxy for the movie grid + search-suggestions dropdown.
// The browser calls THIS route (e.g. /api/tmdb/movies?query=batman) instead
// of hitting TMDB directly, so the TMDB token never has to be shipped to
// the client as a NEXT_PUBLIC_* env var.
export async function GET(request) {
  const limited = rateLimit(`movies:${clientIp(request)}`, 60, 60 * 1000); // 60 per minute
  if (!limited.ok) {
    return Response.json(
      { error: "Too many requests. Please wait a moment." },
      { status: 429, headers: { "Retry-After": String(limited.retryAfter) } },
    );
  }
  const { searchParams } = new URL(request.url);
  const query = searchParams.get("query")?.trim().slice(0, 100) || "";
  const page = Math.min(
    Math.max(parseInt(searchParams.get("page") || "1", 10) || 1, 1),
    500,
  );

  const apiToken = (process.env.TMDB_API_KEY || "").trim();
  if (!apiToken) {
    console.error("TMDB_API_KEY is not set on the server.");
    return Response.json(
      { error: "Server is missing TMDB_API_KEY." },
      { status: 500 },
    );
  }

  const endpoint = query
    ? `${API_BASE_URL}/search/movie?query=${encodeURIComponent(query)}&page=${page}`
    : `${API_BASE_URL}/discover/movie?sort_by=popularity.desc&page=${page}`;

  try {
    const res = await fetchWithRetry(endpoint, {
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
