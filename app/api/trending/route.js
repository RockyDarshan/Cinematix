import { Client, Account, Databases } from "node-appwrite";

const ENDPOINT = process.env.NEXT_PUBLIC_APPWRITE_ENDPOINT;
const PROJECT_ID = process.env.NEXT_PUBLIC_APPWRITE_PROJECT_ID;
const DATABASE_ID = process.env.NEXT_PUBLIC_APPWRITE_DATABASE;
const COLLECTION_ID = process.env.NEXT_PUBLIC_APPWRITE_TRENDING_COLLECTION_ID;

// Same slug rule as before: one document per search term
const slugifyForDocId = (text) => {
  const slug = text
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 30);
  return `trend-${slug || "unknown"}`;
};

export async function POST(request) {
  try {
    // 1. Who is calling? Verify the user's short-lived Appwrite token.
    const jwt = request.headers.get("authorization")?.replace("Bearer ", "");
    if (!jwt) {
      return Response.json({ error: "Not signed in." }, { status: 401 });
    }
    try {
      const userClient = new Client()
        .setEndpoint(ENDPOINT)
        .setProject(PROJECT_ID)
        .setJWT(jwt);
      await new Account(userClient).get();
    } catch {
      return Response.json(
        { error: "Invalid or expired session." },
        { status: 401 },
      );
    }

    // 2. Validate the input
    const body = await request.json().catch(() => null);
    const term =
      typeof body?.term === "string" ? body.term.trim().slice(0, 50) : "";
    const movieId = Number(body?.movieId);
    if (!term || !Number.isInteger(movieId) || movieId <= 0) {
      return Response.json(
        { error: "Invalid search term or movie id." },
        { status: 400 },
      );
    }

    // 3. Get the poster from TMDB ourselves instead of trusting the browser
    const tmdb = await fetch(`https://api.themoviedb.org/3/movie/${movieId}`, {
      headers: { Authorization: `Bearer ${process.env.TMDB_API_KEY}` },
      cache: "no-store",
    });
    if (!tmdb.ok) {
      return Response.json({ error: "Movie not found." }, { status: 404 });
    }
    const movie = await tmdb.json();
    const posterUrl = movie.poster_path
      ? `https://image.tmdb.org/t/p/w500${movie.poster_path}`
      : null;

    // 4. Write with the API key, using an atomic increment
    const admin = new Client()
      .setEndpoint(ENDPOINT)
      .setProject(PROJECT_ID)
      .setKey(process.env.APPWRITE_API_KEY);
    const db = new Databases(admin);
    const ids = {
      databaseId: DATABASE_ID,
      collectionId: COLLECTION_ID,
      documentId: slugifyForDocId(term),
    };
    const increment = () =>
      db.incrementDocumentAttribute({ ...ids, attribute: "count", value: 1 });

    try {
      await increment();
      const data = {
        movie_id: movieId,
        lastSearched: new Date().toISOString(),
      };
      if (posterUrl) data.poster_url = posterUrl;
      await db.updateDocument({ ...ids, data });
    } catch (error) {
      if (error.code !== 404) throw error;
      // First search for this term: create the document
      try {
        await db.createDocument({
          ...ids,
          data: {
            searchTerm: term,
            count: 1,
            movie_id: movieId,
            poster_url: posterUrl,
            lastSearched: new Date().toISOString(),
          },
        });
      } catch (createError) {
        if (createError.code !== 409) throw createError;
        await increment(); // someone created it a moment ago
      }
    }

    return Response.json({ ok: true });
  } catch (error) {
    console.error("Trending update failed:", error);
    return Response.json(
      { error: "Could not update trending." },
      { status: 500 },
    );
  }
}
