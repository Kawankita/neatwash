export function AdminPageSkeleton({ cards = 4 }: { cards?: number }) {
  return (
    <div className="space-y-5" aria-busy="true" aria-label="Memuat halaman">
      <div className="space-y-2">
        <div className="skeleton h-8 w-52" />
        <div className="skeleton h-4 w-96 max-w-full" />
      </div>
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {Array.from({ length: cards }).map((_, index) => (
          <div key={index} className="skeleton h-[128px]" />
        ))}
      </div>
      <div className="skeleton h-16" />
      <div className="skeleton h-[420px]" />
    </div>
  );
}
