"use client";

export default function ErrorPage({ reset }: { error: Error; reset: () => void }) {
  return (
    <div className="frame min-h-[60vh] pt-16 pb-24">
      <h1 className="display-lg">Something went wrong</h1>
      <p className="mt-4 max-w-md text-charcoal">The page could not be loaded. Please try again in a moment.</p>
      <button type="button" onClick={reset} className="btn btn-ink mt-8">
        Try again
      </button>
    </div>
  );
}
