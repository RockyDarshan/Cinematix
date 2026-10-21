import Link from "next/link";

export default function NotFound() {
  return (
    <main className="min-h-screen bg-primary flex items-center justify-center">
      <div className="text-center">
        <p className="text-white text-4xl mb-4">Movie not found</p>
        <Link
          href="/"
          className="px-6 py-3 bg-linear-to-r from-[#FCD34D] to-[#F59E0B] text-black font-bold rounded-lg"
        >
          Back to Home
        </Link>
      </div>
    </main>
  );
}
