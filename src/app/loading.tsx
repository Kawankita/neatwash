export default function LandingLoading() {
  return (
    <div className="min-h-dvh bg-surface-warm">
      <div className="container-page flex h-[72px] items-center justify-between">
        <div className="h-9 w-36 animate-pulse rounded-full bg-surface-tint" />
        <div className="hidden gap-3 lg:flex">
          {Array.from({ length: 5 }).map((_, index) => (
            <div key={index} className="h-5 w-20 animate-pulse rounded-full bg-surface-tint" />
          ))}
        </div>
        <div className="h-11 w-44 animate-pulse rounded-full bg-surface-tint" />
      </div>
      <div className="container-page pb-16 pt-12">
        <div className="mx-auto flex max-w-3xl flex-col items-center gap-4">
          <div className="h-4 w-64 animate-pulse rounded-full bg-surface-tint" />
          <div className="h-14 w-full animate-pulse rounded-2xl bg-surface-tint" />
          <div className="h-14 w-4/5 animate-pulse rounded-2xl bg-surface-tint" />
          <div className="mt-2 h-5 w-2/3 animate-pulse rounded-full bg-surface-tint" />
          <div className="mt-4 flex gap-3">
            <div className="h-12 w-48 animate-pulse rounded-full bg-surface-tint" />
            <div className="h-12 w-48 animate-pulse rounded-full bg-surface-tint" />
          </div>
        </div>
        <div className="mx-auto mt-14 h-[420px] w-full max-w-[350px] animate-pulse rounded-t-full rounded-b-2xl bg-surface-tint" />
      </div>
    </div>
  );
}
