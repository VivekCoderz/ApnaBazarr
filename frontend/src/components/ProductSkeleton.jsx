// Grey pulse placeholder shaped like a ProductCard (shown while products load)
export function ProductCardSkeleton() {
  return (
    <div className="animate-pulse overflow-hidden rounded-lg border border-line bg-white" aria-hidden="true">
      <div className="aspect-square bg-slate-200" />
      <div className="space-y-2 p-3">
        <div className="h-3 w-1/3 rounded bg-slate-200" />
        <div className="h-3.5 w-11/12 rounded bg-slate-200" />
        <div className="h-3.5 w-2/3 rounded bg-slate-200" />
        <div className="mt-2 h-5 w-1/3 rounded bg-slate-200" />
      </div>
    </div>
  );
}

// The one product-grid layout: 2 cards on phones up to 5 on laptops, so cards stay compact
export const PRODUCT_GRID = 'grid grid-cols-2 gap-3 sm:grid-cols-3 sm:gap-4 lg:grid-cols-4 xl:grid-cols-5';

export function ProductGridSkeleton({ count = 8, className = PRODUCT_GRID }) {
  return (
    <div className={className} role="status" aria-label="Loading products">
      {Array.from({ length: count }, (_, i) => <ProductCardSkeleton key={i} />)}
      <span className="sr-only">Loading products…</span>
    </div>
  );
}
