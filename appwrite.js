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

export const updateSearchCount = async (searchTerm, movie) => {
  await requireUser(); // still triggers the session-expired event if needed
  const { jwt } = await authService.account.createJWT();
  const res = await fetch("/api/trending", {
    method: "POST",
    keepalive: true,
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${jwt}`,
    },
    body: JSON.stringify({
      term: searchTerm,
      movieId: movie.id,
      posterPath: movie.poster_path || null,
    }),
  });
  if (!res.ok) throw new Error("Trending update failed");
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
