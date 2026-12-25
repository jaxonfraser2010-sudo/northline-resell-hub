/** Shaped like the pages it stands in for: a heading, details on the left and a summary on the right. */
export function LoadingScreen() {
  return (
    <div className="frame min-h-[70vh] pt-10 lg:pt-16" role="status" aria-label="Loading">
      <div className="loading-bar relative h-px overflow-hidden bg-line" />
      <div className="mt-10 grid gap-12 lg:grid-cols-[1.4fr_1fr] lg:gap-20" aria-hidden="true">
        <div className="space-y-5">
          <div className="h-9 w-2/3 max-w-sm bg-paper" />
          <div className="h-14 bg-paper" />
          <div className="h-14 bg-paper" />
          <div className="h-14 bg-paper" />
        </div>
        <div className="h-72 bg-paper" />
      </div>
    </div>
  );
}
