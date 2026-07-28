"use client";

import { useState, useEffect, useRef } from "react";
import { useRouter } from "next/navigation";
import Image from "next/image";

// Inline SVG data URI — has zero network dependency, so it can never
// itself fail to load, unlike a fallback pointing at a file on disk.
const FALLBACK_POSTER =
  "data:image/svg+xml;utf8," +
  encodeURIComponent(
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 32 44" fill="none">
      <rect width="32" height="44" rx="4" fill="#1a1000"/>
      <path d="M16 13a5 5 0 100 10 5 5 0 000-10zm0 8a3 3 0 110-6 3 3 0 010 6z" fill="#a8b5db" opacity="0.5"/>
      <circle cx="16" cy="18" r="1.2" fill="#a8b5db" opacity="0.7"/>
    </svg>`,
  );

// Suggestions are now passed down as a prop (a slice of MainApp's already-
// fetched `movies`) instead of this component running its own independent
// TMDB request. This cuts the TMDB calls per search in half and keeps the
// dropdown and the main grid perfectly in sync, since they share one fetch.
const Search = ({
  searchTerm,
  setSearchTerm,
  skipMovieFetch,
  suggestions = [],
  suggestionsLoading = false,
}) => {
  const [showDropdown, setShowDropdown] = useState(false);
  const dropdownRef = useRef(null);
  const router = useRouter();

  useEffect(() => {
    setShowDropdown(suggestions.length > 0);
  }, [suggestions]);

  // Warm up each suggestion's route as soon as it appears, so clicking one
  // later navigates instantly instead of triggering an on-demand compile
  // (mainly relevant in `next dev`; production builds are pre-compiled).
  useEffect(() => {
    suggestions.forEach((movie) => {
      router.prefetch(`/movie/${movie.id}`);
    });
  }, [suggestions, router]);

  useEffect(() => {
    const handleClickOutside = (e) => {
      if (dropdownRef.current && !dropdownRef.current.contains(e.target)) {
        setShowDropdown(false);
      }
    };
    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, []);

  const handleSuggestionClick = (movie) => {
    if (skipMovieFetch) skipMovieFetch.current = true;
    setShowDropdown(false);
    setSearchTerm("");
    router.push(`/movie/${movie.id}`);
  };

  return (
    <div className="search" ref={dropdownRef}>
      <div>
        <Image src="/search.svg" alt="Search Icon" width={20} height={20} />
        <input
          type="text"
          placeholder="Search for movies..."
          value={searchTerm}
          onChange={(e) => setSearchTerm(e.target.value)}
          onFocus={() => suggestions.length > 0 && setShowDropdown(true)}
          onKeyDown={(e) => e.key === "Escape" && setShowDropdown(false)}
          autoComplete="off"
        />
        {suggestionsLoading && (
          <div className="absolute right-3 top-1/2 -translate-y-1/2">
            <div className="w-4 h-4 border-2 border-amber-400/30 border-t-amber-400 rounded-full animate-spin" />
          </div>
        )}
      </div>

      {showDropdown && suggestions.length > 0 && (
        <ul className="absolute top-full left-0 right-0 mt-2 bg-dark-100 border border-light-100/10 rounded-xl overflow-hidden shadow-2xl z-999">
          {suggestions.map((movie) => (
            <li
              key={movie.id}
              onClick={() => handleSuggestionClick(movie)}
              className="flex items-center gap-3 justify-between px-4 py-3 hover:bg-light-100/5 cursor-pointer transition-colors border-b border-light-100/5 last:border-0"
            >
              <img
                src={
                  movie.poster_path
                    ? `https://image.tmdb.org/t/p/w92${movie.poster_path}`
                    : FALLBACK_POSTER
                }
                onError={(e) => {
                  e.target.onerror = null;
                  e.target.src = FALLBACK_POSTER;
                }}
                alt={movie.title}
                className="w-8 h-11 object-cover rounded shrink-0 bg-light-100/10"
              />
              <div className="min-w-0 flex-1 flex flex-col">
                <p className="text-white text-sm font-medium truncate">
                  {movie.title}
                </p>
                <p className="text-gray-100 text-xs">
                  {movie.release_date?.split("-")[0] || "N/A"}
                  {movie.vote_average > 0 && (
                    <span className="ml-2 text-amber-400">
                      ★ {movie.vote_average.toFixed(1)}
                    </span>
                  )}
                </p>
              </div>
              <svg
                className="w-4 h-4 text-gray-100 shrink-0"
                fill="none"
                stroke="currentColor"
                viewBox="0 0 24 24"
              >
                <path
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  strokeWidth={2}
                  d="M9 5l7 7-7 7"
                />
              </svg>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
};

export default Search;
