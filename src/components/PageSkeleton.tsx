/** Shape-matching placeholder shown while the training data loads (first visit only). */
export function PageSkeleton() {
  return (
    <div aria-busy="true" aria-label="Loading training data" className="animate-pulse pt-8">
      <div className="h-6 w-40 rounded-full bg-surface-3" />
      <div className="mt-4 h-16 w-72 max-w-full rounded-2xl bg-surface-3" />
      <div className="mt-8 grid grid-cols-2 gap-3 lg:grid-cols-4">
        {Array.from({ length: 4 }, (_, i) => (
          <div key={i} className="h-24 rounded-2xl bg-surface-3" />
        ))}
      </div>
      <div className="mt-6 h-48 rounded-2xl bg-surface-3" />
    </div>
  );
}
