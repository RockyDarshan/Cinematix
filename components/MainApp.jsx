"use client";

import { useEffect, useState, useRef } from "react";
import Search from "./Search";
import Spinner from "./Spinner";
import MovieCard from "./MovieCard";
import AuthModal from "./AuthModal";
import UserMenu from "./UserMenu";
import { useDebounce } from "react-use";
import { useAuth } from "../contexts/AuthContext";
import { getTopSearches, updateSearchCount } from "../appwrite";
import Link from "next/link";

const MainApp = () => {
  const [searchTerm, setSearchTerm] = useState("");
  const [errorMessage, setErrorMessage] = useState("");
  const [movies, setMovies] = useState([]);
  const [trendingMovies, setTrendingMovies] = useState([]);
  const [loading, setLoading] = useState(false);
  const [debouncedSearchTerm, setDebouncedSearchTerm] = useState("");
  const [showAuthModal, setShowAuthModal] = useState(false);

  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const [loadingMore, setLoadingMore] = useState(false);

  const skipMovieFetch = useRef(false);

  const {
    loading: authLoading,
    isAuthenticated,
    sessionExpired,
    clearSessionExpired,
  } = useAuth();

  useDebounce(() => setDebouncedSearchTerm(searchTerm), 500, [searchTerm]);

  const fetchMovies = async (query = "", signal) => {
    setLoading(true);
    setErrorMessage("");

    try {
      // Calls our own /api/tmdb/movies route instead of TMDB directly —
      // the TMDB token stays server-side and is never sent to the browser.
      const endpoint = query
        ? `/api/tmdb/movies?query=${encodeURIComponent(query)}`
        : `/api/tmdb/movies`;

      const response = await fetch(endpoint, { signal });
      const data = await response.json().catch(() => null);

      if (!response.ok) {
        console.warn("TMDB proxy error:", response.status, data?.error);
        throw new Error(
          data?.error || `Failed to fetch movies (status ${response.status})`,
        );
      }

      if (!data.results || data.results.length === 0) {
        setErrorMessage("No movies found.");
        setMovies([]);
        return;
      }

      setMovies(data.results || []);
      setPage(1);
      setTotalPages(data.total_pages || 1);
    } catch (error) {
      if (error.name === "AbortError") return; // a newer request superseded this one
      console.warn("Error fetching movies:", error);
      setErrorMessage(
        `Failed to fetch movies: ${error && error.message ? error.message : "unknown error"}`,
      );
    } finally {
      if (!signal?.aborted) setLoading(false);
    }
  };

  const loadTrendingMovies = async () => {
    try {
      const movies = await getTopSearches();
      setTrendingMovies(movies || []);
    } catch (error) {
      console.log("Error fetching trending movies:", error);
    }
  };

  useEffect(() => {
    if (skipMovieFetch.current) {
      skipMovieFetch.current = false;
      return;
    }
    const controller = new AbortController();
    fetchMovies(debouncedSearchTerm, controller.signal);
    return () => controller.abort();
  }, [debouncedSearchTerm]);

  useEffect(() => {
    loadTrendingMovies();
  }, []);

  // If an Appwrite session expires mid-use (see lib/appwrite.js /
  // AuthContext), pop the sign-in modal with an explanatory message rather
  // than letting authenticated actions silently fail.
  useEffect(() => {
    if (sessionExpired) {
      setShowAuthModal(true);
    }
  }, [sessionExpired]);

  const handleMovieSelect = async (movie, term) => {
    if (!term?.trim() || !isAuthenticated) return;
    try {
      await updateSearchCount(term.trim(), movie);
      await loadTrendingMovies();
    } catch (e) {
      console.log("Failed to update search count:", e);
    }
  };

  const loadMore = async () => {
    const next = page + 1;
    setLoadingMore(true);
    try {
      const endpoint =
        `/api/tmdb/movies?page=${next}` +
        (debouncedSearchTerm
          ? `&query=${encodeURIComponent(debouncedSearchTerm)}`
          : "");
      const response = await fetch(endpoint);
      const data = await response.json().catch(() => null);
      if (!response.ok)
        throw new Error(data?.error || "Failed to load more movies");

      setMovies((prev) => {
        const seen = new Set(prev.map((m) => m.id)); // TMDB can repeat movies across pages
        return [
          ...prev,
          ...(data.results || []).filter((m) => !seen.has(m.id)),
        ];
      });
      setPage(next);
      setTotalPages(data.total_pages || next);
    } catch (error) {
      setErrorMessage(error.message);
    } finally {
      setLoadingMore(false);
    }
  };

  if (authLoading) {
    return (
      <main className="min-h-screen bg-primary flex items-center justify-center">
        <div className="text-center">
          <Spinner />
          <p className="text-white mt-4">Loading...</p>
        </div>
      </main>
    );
  }

  return (
    <main>
      <div className="pattern" />
      <div className="wrapper mt-1">
        {/* Navigation Bar */}
        <nav className="flex justify-between items-center mb-4 mt-3">
          <div className="flex items-center space-x-4 ml-6">
            <h3 className="text-amber-400 font-sans font-bold text-4xl">
              🍿Cinematix
            </h3>
          </div>
          <div className="flex items-center space-x-4">
            {isAuthenticated ? (
              <UserMenu />
            ) : (
              <div className="flex items-center space-x-2">
                <button
                  onClick={() => setShowAuthModal(true)}
                  className="px-4 py-2 bg-light-100/5 hover:bg-light-100/10 text-white rounded-lg transition-colors border border-light-100/20"
                >
                  Sign In
                </button>
                <button
                  onClick={() => setShowAuthModal(true)}
                  className="px-4 py-2 bg-linear-to-r from-[#FCD34D] to-[#F59E0B] text-black font-medium rounded-lg hover:opacity-90 transition-opacity"
                >
                  Get Started
                </button>
              </div>
            )}
          </div>
        </nav>

        <header>
          {/* <img src="/hero-bg.png" alt="Hero Banner" /> */}
          <h1>
            Find <span className="text-gradient">Movies</span> You'll Enjoy
            Without the Hassle
          </h1>
          <Search
            searchTerm={searchTerm}
            setSearchTerm={setSearchTerm}
            skipMovieFetch={skipMovieFetch}
            onSelect={handleMovieSelect}
            suggestions={debouncedSearchTerm ? movies.slice(0, 6) : []}
            suggestionsLoading={loading}
          />
        </header>

        <section className="trending">
          <div className="flex justify-between items-center mb-1.5">
            <h2>Trending Searches</h2>
            <p className="text-amber-200 text-sm">
              Based on everyone's searches
            </p>
          </div>
          {trendingMovies.length > 0 ? (
            <ul>
              {trendingMovies.map((movie, index) => (
                <li key={movie.$id}>
                  <p>{index + 1}</p>
                  <Link href={`/movie/${movie.movie_id}`} className="contents">
                    <img
                      src={movie.poster_url}
                      alt={movie.searchTerm}
                      onError={(e) => {
                        e.target.src = "/H4.png";
                      }}
                    />
                  </Link>
                </li>
              ))}
            </ul>
          ) : (
            <p className="text-yellow-500">No trending movies yet</p>
          )}
        </section>

        {!isAuthenticated && (
          <section className="mt-20">
            <div className="bg-light-100/5 border border-light-100/10 rounded-2xl p-8 text-center">
              <h2 className="text-white mb-4">
                Discover Your Next Favorite Movie
              </h2>
              <p className="text-gray-100 mb-6 max-w-2xl mx-auto">
                Create a free account to contribute to Trending Searches and see
                what other movie fans are looking for.
              </p>
              <button
                onClick={() => setShowAuthModal(true)}
                className="px-6 py-3 bg-linear-to-r from-[#FCD34D] to-[#F59E0B] text-black font-bold rounded-lg hover:opacity-90 transition-opacity"
              >
                Sign Up for Free
              </button>
            </div>
          </section>
        )}

        <section className="all-movies mt-1.5">
          <h2>
            {debouncedSearchTerm
              ? `Results for "${debouncedSearchTerm}"`
              : "Popular Movies"}
          </h2>
          {loading ? (
            <Spinner />
          ) : errorMessage ? (
            <p className="text-red-400">{errorMessage}</p>
          ) : (
            <>
              <ul>
                {movies.map((movie) => (
                  <MovieCard
                    key={movie.id}
                    movie={movie}
                    onSelect={
                      debouncedSearchTerm
                        ? (m) => handleMovieSelect(m, debouncedSearchTerm)
                        : undefined
                    }
                  />
                ))}
              </ul>
              {page < totalPages && (
                <div className="flex justify-center mt-8">
                  <button
                    onClick={loadMore}
                    disabled={loadingMore}
                    className="px-6 py-3 bg-linear-to-r from-[#FCD34D] to-[#F59E0B] text-black font-bold rounded-lg hover:opacity-90 transition-opacity disabled:opacity-60"
                  >
                    {loadingMore ? "Loading..." : "Load more"}
                  </button>
                </div>
              )}
            </>
          )}
        </section>

        <AuthModal
          isOpen={showAuthModal}
          onClose={() => {
            setShowAuthModal(false);
            clearSessionExpired();
          }}
          message={
            sessionExpired
              ? "Your session has expired. Please sign in again."
              : ""
          }
        />
      </div>
    </main>
  );
};

export default MainApp;
