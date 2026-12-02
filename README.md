# Cinematix

A movie discovery app built with Next.js (App Router), React, Appwrite and the TMDB API. Search movies with live suggestions, browse popular titles, open detailed movie pages, and see what other people are searching for.

**Live demo:** https://cinematix-three.vercel.app/

> Cinematix started from a tutorial's basic movie search app. The architecture described below (server-side API proxy, cached server-rendered pages, authentication with session handling, click-based trending written by a server route) was added on top of it.

---

## Features

- **Search with live suggestions:** debounced input, a suggestions dropdown, and cancellation of outdated requests so slow responses never overwrite newer ones
- **Popular movies grid** with a **Load more** button
- **Movie detail pages:** overview, cast, trailer, production companies, ratings and similar movies, rendered on the server with per-movie page titles and descriptions
- **Authentication** with Appwrite (email and password), including a sign-in prompt when a session expires
- **Trending Searches:** a global list ranked by results that people actually click, updated by a verified server route
- **Server-side TMDB proxy:** the API token never reaches the browser
- **Error handling:** loading skeletons, a not-found page, an error page, and retry logic for short network failures

---

## Tech stack

| Layer         | Technology                                      |
| ------------- | ----------------------------------------------- |
| Framework     | Next.js 15 (App Router), React 19               |
| Styling       | Tailwind CSS 4                                  |
| Auth and data | Appwrite (accounts and the trending collection) |
| Movie data    | TMDB API                                        |
| Server SDK    | node-appwrite (trending writes)                 |
| Hosting       | Vercel                                          |

---

## How it works

```
Browser
  │  typing is debounced (500 ms); older requests are aborted
  ▼
GET /api/tmdb/movies?query=&page=      Next.js route handler (server)
  │  adds the TMDB token, retries network failures
  ▼
TMDB API

Click a search result (logged in)
  │  browser gets a short-lived Appwrite token (JWT)
  ▼
POST /api/trending                     Next.js route handler (server)
  │  verifies the token, validates the input, reads the poster from TMDB,
  │  then increments the count with an Appwrite API key
  ▼
Appwrite trending collection  ◄── read publicly by the home page

/movie/[id]                            Server component
  │  fetches TMDB on the server, cached for one hour (revalidate 3600),
  │  generateMetadata sets the title and description, notFound() for missing movies
```

### Design decisions

- **Proxy route for TMDB.** Variables starting with `NEXT_PUBLIC` are inlined into browser code, so the TMDB token lives in a server-only variable and the browser only calls my route.
- **Cached detail pages.** `next: { revalidate: 3600 }` refreshes each movie at most once an hour, and React's `cache` makes the metadata and the page share a single TMDB call.
- **Request cancellation.** The search effect creates an `AbortController` and aborts it on cleanup. A ref lets the effect skip one run after the user clicks a suggestion.
- **Trending counts clicks, not keystrokes.** Half-typed words like "bat" would otherwise pollute the list.
- **Trending writes go through the server.** The collection is public-read only. The route verifies the user's session token, validates the term and movie id, takes the poster from TMDB instead of trusting the browser, and uses an atomic increment so simultaneous searches do not lose counts.
- **Session expiry.** When an Appwrite call finds the session gone, a browser event clears the user and opens the sign-in modal with an explanation.

---

## Getting started

### Prerequisites

- Node.js 18 or newer
- A [TMDB](https://www.themoviedb.org/) API read access token
- An [Appwrite](https://appwrite.io/) project

### 1. Clone and install

```bash
git clone https://github.com/RockyDarshan/Cinematix.git
cd Cinematix
npm install
```

### 2. Set up Appwrite

1. Create a project and enable **Email/Password** under Auth.
2. Under **Overview → Platforms**, add a Web platform for `localhost` and for your deployed hostname.
3. Create a database and a collection for trending searches with these attributes:
   - `searchTerm` (string, required)
   - `count` (integer, required)
   - `movie_id` (integer, required)
   - `poster_url` (string, not required)
   - `lastSearched` (datetime, required)
4. Collection permissions: give **Any** the **Read** permission and nothing else. Writes use the server API key.
5. Create an **API key** with the database read and write scopes.

### 3. Environment variables

Create `.env.local` (never commit it):

| Variable                                      | Used by            | Description                              |
| --------------------------------------------- | ------------------ | ---------------------------------------- |
| `TMDB_API_KEY`                                | Server only        | TMDB read access token                   |
| `NEXT_PUBLIC_APPWRITE_ENDPOINT`               | Browser and server | Appwrite endpoint URL                    |
| `NEXT_PUBLIC_APPWRITE_PROJECT_ID`             | Browser and server | Appwrite project ID                      |
| `NEXT_PUBLIC_APPWRITE_DATABASE`               | Browser and server | Database ID                              |
| `NEXT_PUBLIC_APPWRITE_TRENDING_COLLECTION_ID` | Browser and server | Trending collection ID                   |
| `APPWRITE_API_KEY`                            | Server only        | Appwrite API key used by `/api/trending` |

### 4. Run

```bash
npm run dev      # http://localhost:3000
```

---

## Deployment

Deployed on Vercel. Add the six environment variables above (Production), add your Vercel hostname as a Web platform in Appwrite, and redeploy after changing any variable.

---

## Project structure

```
app/
├── api/
│   ├── tmdb/movies/route.js    TMDB proxy: search, popular, paging, retry
│   └── trending/route.js       Verified trending write (atomic increment)
├── movie/[id]/page.jsx         Server-rendered, cached detail page
├── layout.jsx, page.jsx, loading.jsx, error.jsx, not-found.jsx
components/                      MainApp, Search, MovieCard, AuthModal, UserMenu, Spinner
contexts/AuthContext.jsx         Auth state and session-expiry handling
appwrite.js                      Trending read and the call to /api/trending
appwrite/auth.js                 Appwrite account service
```

---

## Known limitations and future work

- No automated tests yet (planned: React Testing Library for the search and cards, and a Playwright flow for search, click, detail)
- The suggestions dropdown supports Escape only; arrow-key navigation and combobox ARIA roles are still to do
- The proxy route has a query length cap but no rate limiting
- Filters (genre, year, rating) are not implemented
- Free-tier hosting and Appwrite limits apply

---

## Credits

This product uses the TMDB API but is not endorsed or certified by TMDB.

**Author:** Darshan, [GitHub](https://github.com/RockyDarshan)
