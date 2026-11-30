"use client";

export default function Error({ reset }) {
  return (
    <main className="min-h-screen bg-primary flex items-center justify-center">
      <div className="text-center">
        <p className="text-white text-3xl mb-4">Something went wrong</p>
        <button
          onClick={() => reset()}
          className="px-6 py-3 bg-linear-to-r from-[#FCD34D] to-[#F59E0B] text-black font-bold rounded-lg"
        >
          Try again
        </button>
      </div>
    </main>
  );
}
