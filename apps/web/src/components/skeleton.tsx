/**
 * The outlines shown the moment a page is asked for, until the server has it (each route's loading.tsx). They are
 * plain boxes where the page's parts will be, in the page's sizes, so nothing jumps when it comes in.
 */
export function Bone({ className = "" }: { className?: string }) {
  return <div className={`rounded-3xl bg-stone-200/60 ${className}`} />;
}

/** The frame of an outline: it breathes softly (still with reduced motion), and says "Loading" to a screen reader. */
export function Outline({ className = "", label = "Loading", children }: { className?: string; label?: string; children: React.ReactNode }) {
  return (
    <div role="status" data-loading className={`motion-safe:animate-pulse ${className}`}>
      <span className="sr-only">{label}</span>
      {children}
    </div>
  );
}

/** A page that is a heading and a list of cards. */
export function ListOutline({ rows = 5, heading = true, label }: { rows?: number; heading?: boolean; label?: string }) {
  return (
    <Outline label={label} className="mx-auto max-w-2xl space-y-4">
      {heading ? <Bone className="h-9 w-44 rounded-2xl" /> : null}
      {Array.from({ length: rows }, (_, i) => (
        <Bone key={i} className="h-20" />
      ))}
    </Outline>
  );
}
