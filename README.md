# Cinematix

Cinematix is a responsive movie discovery web app built with Next.js, React,
TMDB, and Appwrite. Users can browse popular movies, search with live
suggestions, open detailed movie pages, and contribute to a global trending
list when signed in.

**Live demo:** https://cinematix-three.vercel.app/

## Features

- Browse popular movies from TMDB
- Search movies with a 500 ms debounce
- See live search suggestions while typing
- Cancel outdated search requests when a newer search is made
- Load additional result pages from the same search
- Open a movie detail page with:
  - Poster and backdrop
  - Overview and genres
  - Rating, runtime, release date, status, budget, and box office
  - Director, writers, and top cast
  - Production companies
  - A YouTube trailer link when TMDB provides a trailer
  - Similar movies
- Create an Appwrite account and sign in with email/password
- Sign out from the user menu
- Display trending movies based on authenticated movie selections
- Show session-expired messages and reopen the sign-in modal
- Handle loading, retry, and not-found states

## How It Works

### Home and Search

The home page starts by requesting the first page of popular movies. Typing in
the search field waits 500 ms before fetching matching TMDB results. The
`Search` component uses the same movie list for its suggestions, so it does not
make an independent TMDB request.

The browser uses an `AbortController` for each search effect. When the search
term changes, the previous request is aborted if it is still running. Selecting
a suggestion closes the dropdown, clears the search field, and navigates to the
movie detail route.

### Movie Data

The TMDB read access token is kept in `TMDB_API_KEY` on the server. Browser
requests go through `/api/tmdb/movies`, which validates the query and page,
adds the server-side authorization header, and forwards the response.

Movie detail and metadata requests go directly from server components to TMDB.
Those detail responses are cached for one hour. React `cache()` is used so
`generateMetadata()` and the page component can reuse one detail request during
the same render.

### Authentication

Appwrite handles account creation, email/password sessions, session lookup,
profile updates, and logout. `AuthContext` provides the current user and
authentication state to the rest of the app.

If an authenticated action discovers that the Appwrite session is no longer
valid, the app clears the stale user state and opens a sign-in modal.

### Trending Movies

Trending is based on movie selections, not every search keystroke:

1. The user signs in.
2. The user selects a movie from search suggestions or the search result grid.
3. The browser creates an Appwrite JWT and calls `/api/trending`.
4. The server verifies the JWT and checks the authenticated user.
5. The server creates or updates the Appwrite row whose ID is `movie-<id>`.
6. The movie count is increased and `lastSearched` is refreshed.
7. The home page reads up to six rows ordered by descending count.

The server route also has a per-user rate limit of 30 counted selections per
hour. The TMDB movie proxy is limited to 60 requests per minute per detected
IP. These limits use an in-memory map and are reset when a server instance
restarts.

## Tech Stack

| Area           | Technology                   |
| -------------- | ---------------------------- |
| Framework      | Next.js 15 App Router        |
| UI             | React 19                     |
| Styling        | Tailwind CSS 4               |
| Authentication | Appwrite Account API         |
| Trending data  | Appwrite Database/Tables API |
| Movie data     | TMDB API                     |
| Server SDK     | `node-appwrite`              |
| Browser SDK    | `appwrite`                   |
| Icons          | `lucide-react`               |
| Hosting        | Vercel                       |

## Project Structure

```text
app/
  api/
    tmdb/movies/route.js       TMDB search and popular-movie proxy
    trending/route.js          Verified trending row updates
  movie/[id]/page.jsx          Server-rendered movie details
  layout.jsx                   Global layout and AuthProvider
  page.jsx                     Main app entry
  error.jsx                    Retryable application error state
  loading.jsx                  Route loading state
  not-found.jsx                Missing movie state

appwrite/
  auth.js                      Appwrite account operations

appwrite.js                    Appwrite database reads and trending requests
contexts/AuthContext.jsx        Shared authentication state
components/
  AuthModal.jsx                Sign-in and registration modal
  MainApp.jsx                  Search, popular movies, and trending UI
  MovieCard.jsx                Movie card and detail navigation
  Search.jsx                   Search input and suggestions
  UserMenu.jsx                 Signed-in user menu and logout
  Spinner.jsx                 Loading indicator

lib/rateLimit.js               Shared in-memory rate-limit helper
```

## Getting Started

### Prerequisites

- Node.js 18 or newer
- A TMDB API read access token
- An Appwrite project

### 1. Install Dependencies

```bash
git clone https://github.com/RockyDarshan/Cinematix.git
cd Cinematix
npm install
```

### 2. Configure Appwrite

1. Create an Appwrite project.
2. Enable **Email/Password** authentication.
3. Add `http://localhost:3000` as a Web platform.
4. Create a database.
5. Create a table/collection for trending rows. The application expects:

| Attribute      | Type          | Requirement |
| -------------- | ------------- | ----------- |
| `searchTerm`   | String        | Required    |
| `count`        | Integer       | Required    |
| `movie_id`     | Integer       | Required    |
| `poster_url`   | String or URL | Optional    |
| `lastSearched` | Datetime      | Required    |

The public read permission can be granted to **Any**. Trending writes must go
through the server API key rather than browser-side writes.

6. Create an Appwrite API key with permission to read and write the trending
   database/table.

### 3. Configure Environment Variables

Create `.env.local` in the project root:

```env
# Server-only TMDB credential
TMDB_API_KEY=your_tmdb_read_access_token

# Appwrite browser and server configuration
NEXT_PUBLIC_APPWRITE_ENDPOINT=https://cloud.appwrite.io/v1
NEXT_PUBLIC_APPWRITE_PROJECT_ID=your_appwrite_project_id
NEXT_PUBLIC_APPWRITE_DATABASE=your_appwrite_database_id
NEXT_PUBLIC_APPWRITE_TRENDING_COLLECTION_ID=your_trending_table_id

# Server-only Appwrite credential
APPWRITE_API_KEY=your_appwrite_api_key
```

Do not expose `TMDB_API_KEY` or `APPWRITE_API_KEY` with a `NEXT_PUBLIC_`
prefix.

### 4. Run Locally

```bash
npm run dev
```

Open http://localhost:3000.

## Scripts

```bash
npm run dev      # Start the Next.js development server
npm run build    # Create a production build
npm run start    # Run the production build
```

## Deployment

The app is configured for deployment on Vercel:

1. Import the GitHub repository into Vercel.
2. Add all environment variables from `.env.local` to the Vercel project.
3. Add the deployed Vercel hostname as an Appwrite Web platform.
4. Redeploy after changing environment variables.

Appwrite and TMDB credentials must remain valid in the selected deployment
environment.

## API Routes

### `GET /api/tmdb/movies`

Supported query parameters:

- `query`: optional movie search term
- `page`: optional page number, constrained to the range `1`–`500`

With no search query, it returns popular movies sorted by TMDB popularity.
With a query, it returns TMDB search results.

### `POST /api/trending`

Accepts:

```json
{
  "term": "batman",
  "movieId": 27205,
  "posterPath": "/poster-path.jpg"
}
```

The request requires a valid Appwrite JWT. It validates the term and movie ID,
updates or creates the corresponding trending row, and returns a JSON success
response.

## Credits

Cinematix uses the TMDB API but is not endorsed or certified by TMDB.

Created by [Darshan Shetty](https://github.com/RockyDarshan).
