# Cinematix

A movie discovery app built with Next.js 15 (App Router), React 19, Appwrite and the TMDB API.

## Features

- Debounced search with an autocomplete dropdown and request cancellation
- Server-rendered movie detail pages with cast, trailer, similar movies and dynamic metadata
- Server-side TMDB proxy route, so the API token never reaches the browser
- Email/password authentication (Appwrite) with session-expiry handling
- Global "Trending Searches", ranked by results users click

## Environment variables

Create `.env.local`:

```
TMDB_API_KEY=
NEXT_PUBLIC_APPWRITE_ENDPOINT=
NEXT_PUBLIC_APPWRITE_PROJECT_ID=
NEXT_PUBLIC_APPWRITE_DATABASE=
NEXT_PUBLIC_APPWRITE_TRENDING_COLLECTION_ID=
```

## Run locally

```bash
npm install
npm run dev
```

## Known limitations

- Trending counts are written from the client; a server route with atomic increments would be safer
- Search results are limited to the first page (20 movies)
