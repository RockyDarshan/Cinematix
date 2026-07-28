import { Client, Databases, Query, ID } from "appwrite";
import authService from "./appwrite/auth";

const PROJECT_ID = process.env.NEXT_PUBLIC_APPWRITE_PROJECT_ID;
const DATABASE_ID = process.env.NEXT_PUBLIC_APPWRITE_DATABASE;

// Global trending only — no per-user search history is stored anymore.
// Attributes: searchTerm (string), count (integer), movie_id (integer),
// poster_url (string, nullable), lastSearched (datetime).
// Permissions: "Any" -> read; "All users" -> create + update.
const TRENDING_COLLECTION_ID =
  process.env.NEXT_PUBLIC_APPWRITE_TRENDING_COLLECTION_ID;

const client = new Client()
  .setEndpoint(process.env.NEXT_PUBLIC_APPWRITE_ENDPOINT)
  .setProject(PROJECT_ID);

const database = new Databases(client);

// Turns a search term into a stable, Appwrite-safe document ID, so each
// term maps to exactly one trending document we can read/write directly by
// ID (get/update/create) instead of querying the whole collection for it.
const slugifyForDocId = (text) => {
  const slug = text
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 30);
  return `trend-${slug || "unknown"}`;
};

// Lets the rest of the app know an Appwrite call expected a logged-in user
// but didn't get one — most likely because the session expired mid-use
// rather than the user never being logged in. AuthContext listens for this
// and clears the user + prompts re-login. See contexts/AuthContext.jsx.
const notifySessionExpired = () => {
  if (typeof window !== "undefined") {
    window.dispatchEvent(new CustomEvent("appwrite:session-expired"));
  }
};

const requireUser = async () => {
  const user = await authService.getCurrentUser();
  if (!user) {
    notifySessionExpired();
    throw new Error("User not authenticated");
  }
  return user;
};

// Increments the GLOBAL trending count for a search term. No per-user
// record is kept anymore — everyone contributes to and sees the same list.
export const updateSearchCount = async (searchTerm, movie) => {
  try {
    await requireUser(); // still requires login to contribute, same as before

    if (!TRENDING_COLLECTION_ID) {
      console.warn(
        "NEXT_PUBLIC_APPWRITE_TRENDING_COLLECTION_ID is not set — trending counts are not being recorded. See lib/appwrite.js.",
      );
      return;
    }

    const trendingDocId = slugifyForDocId(searchTerm);
    try {
      const trendingDoc = await database.getDocument(
        DATABASE_ID,
        TRENDING_COLLECTION_ID,
        trendingDocId,
      );
      await database.updateDocument(
        DATABASE_ID,
        TRENDING_COLLECTION_ID,
        trendingDocId,
        {
          count: trendingDoc.count + 1,
          lastSearched: new Date(),
          movie_id: movie.id,
          poster_url: movie.poster_path
            ? `https://image.tmdb.org/t/p/w500${movie.poster_path}`
            : trendingDoc.poster_url,
        },
      );
    } catch (error) {
      // No document for this term yet — create the first one.
      await database.createDocument(
        DATABASE_ID,
        TRENDING_COLLECTION_ID,
        trendingDocId,
        {
          searchTerm,
          count: 1,
          movie_id: movie.id,
          poster_url: movie.poster_path
            ? `https://image.tmdb.org/t/p/w500${movie.poster_path}`
            : null,
          lastSearched: new Date(),
        },
      );
    }
  } catch (error) {
    console.error("Error updating search count:", error);
    throw error;
  }
};

// Reads the global trending list directly from the trending collection —
// just the top 6 by count, no per-user data involved at all.
export const getTopSearches = async () => {
  try {
    if (!TRENDING_COLLECTION_ID) {
      console.warn(
        "NEXT_PUBLIC_APPWRITE_TRENDING_COLLECTION_ID is not set — cannot fetch trending searches.",
      );
      return [];
    }

    const result = await database.listDocuments(
      DATABASE_ID,
      TRENDING_COLLECTION_ID,
      [Query.orderDesc("count"), Query.limit(6)],
    );

    return result.documents;
  } catch (error) {
    console.error("Error fetching top searches:", error);
    return [];
  }
};
