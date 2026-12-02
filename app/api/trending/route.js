// import { Client, Account, TablesDB } from "node-appwrite";

// const ENDPOINT = process.env.NEXT_PUBLIC_APPWRITE_ENDPOINT;
// const PROJECT_ID = process.env.NEXT_PUBLIC_APPWRITE_PROJECT_ID;
// const DATABASE_ID = process.env.NEXT_PUBLIC_APPWRITE_DATABASE;
// const TABLE_ID = process.env.NEXT_PUBLIC_APPWRITE_TRENDING_COLLECTION_ID;

// export async function POST(request) {
//   try {
//     // 1. Verify the user's JWT
//     const jwt = request.headers.get("authorization")?.replace("Bearer ", "");
//     if (!jwt) {
//       return Response.json({ error: "Not signed in." }, { status: 401 });
//     }
//     try {
//       const userClient = new Client()
//         .setEndpoint(ENDPOINT)
//         .setProject(PROJECT_ID)
//         .setJWT(jwt);
//       await new Account(userClient).get();
//     } catch {
//       return Response.json(
//         { error: "Invalid or expired session." },
//         { status: 401 },
//       );
//     }

//     // 2. Validate input
//     const body = await request.json().catch(() => null);
//     const term =
//       typeof body?.term === "string" ? body.term.trim().slice(0, 50) : "";
//     const movieId = Number(body?.movieId);
//     const posterPath =
//       typeof body?.posterPath === "string" && body.posterPath.startsWith("/")
//         ? body.posterPath
//         : null;

//     if (!term || !Number.isInteger(movieId) || movieId <= 0) {
//       return Response.json(
//         { error: "Invalid search term or movie id." },
//         { status: 400 },
//       );
//     }

//     const posterUrl = posterPath ? `https://tmdb.org{posterPath}` : null;

//     // 3. Use TablesDB (getRow / updateRow / createRow) instead of legacy Databases
//     const admin = new Client()
//       .setEndpoint(ENDPOINT)
//       .setProject(PROJECT_ID)
//       .setKey(process.env.APPWRITE_API_KEY);

//     const tablesDB = new TablesDB(admin);
//     const rowId = `movie-${movieId}`;

//     try {
//       const existing = await tablesDB.getRow({
//         databaseId: DATABASE_ID,
//         tableId: TABLE_ID,
//         rowId,
//       });

//       await tablesDB.updateRow({
//         databaseId: DATABASE_ID,
//         tableId: TABLE_ID,
//         rowId,
//         data: {
//           count: (existing.count || 0) + 1,
//           movie_id: movieId,
//           lastSearched: new Date().toISOString(),
//           ...(posterUrl ? { poster_url: posterUrl } : {}),
//         },
//       });
//     } catch (error) {
//       if (error.code !== 404) throw error;

//       // First click for this movie: create the row
//       await tablesDB.createRow({
//         databaseId: DATABASE_ID,
//         tableId: TABLE_ID,
//         rowId,
//         data: {
//           searchTerm: term,
//           count: 1,
//           movie_id: movieId,
//           poster_url: posterUrl,
//           lastSearched: new Date().toISOString(),
//         },
//       });
//     }

//     return Response.json({ ok: true });
//   } catch (error) {
//     console.error("Trending update failed:", error);
//     return Response.json(
//       { error: "Could not update trending." },
//       { status: 500 },
//     );
//   }
// }

import { Client, Account, TablesDB } from "node-appwrite";

const ENDPOINT = process.env.NEXT_PUBLIC_APPWRITE_ENDPOINT;
const PROJECT_ID = process.env.NEXT_PUBLIC_APPWRITE_PROJECT_ID;
const DATABASE_ID = process.env.NEXT_PUBLIC_APPWRITE_DATABASE;
const TABLE_ID = process.env.NEXT_PUBLIC_APPWRITE_TRENDING_COLLECTION_ID;

export async function POST(request) {
  try {
    // 1. Verify the user's JWT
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

    // 2. Validate input
    const body = await request.json().catch(() => null);
    const term =
      typeof body?.term === "string" ? body.term.trim().slice(0, 50) : "";
    const movieId = Number(body?.movieId);
    const posterPath =
      typeof body?.posterPath === "string" && body.posterPath.startsWith("/")
        ? body.posterPath
        : null;

    if (!term || !Number.isInteger(movieId) || movieId <= 0) {
      return Response.json(
        { error: "Invalid search term or movie id." },
        { status: 400 },
      );
    }

    const posterUrl = posterPath
      ? "https://image.tmdb.org" + "/t/p/w500" + posterPath
      : null;

    // 3. Use TablesDB (getRow / updateRow / createRow)
    const admin = new Client()
      .setEndpoint(ENDPOINT)
      .setProject(PROJECT_ID)
      .setKey(process.env.APPWRITE_API_KEY);

    const tablesDB = new TablesDB(admin);
    const rowId = `movie-${movieId}`;

    try {
      const existing = await tablesDB.getRow({
        databaseId: DATABASE_ID,
        tableId: TABLE_ID,
        rowId,
      });

      await tablesDB.updateRow({
        databaseId: DATABASE_ID,
        tableId: TABLE_ID,
        rowId,
        data: {
          count: (existing.count || 0) + 1,
          movie_id: movieId,
          lastSearched: new Date().toISOString(),
          ...(posterUrl ? { poster_url: posterUrl } : {}),
        },
      });
    } catch (error) {
      if (error.code !== 404) throw error;

      // First click for this movie: create the row
      await tablesDB.createRow({
        databaseId: DATABASE_ID,
        tableId: TABLE_ID,
        rowId,
        data: {
          searchTerm: term,
          count: 1,
          movie_id: movieId,
          poster_url: posterUrl,
          lastSearched: new Date().toISOString(),
        },
      });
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
