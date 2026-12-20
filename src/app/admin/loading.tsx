export default function AdminLoading() {
  return (
    <div className="space-y-5" aria-busy="true" aria-label="Memuat dashboard">
      <div className="space-y-2">
        <div className="skeleton h-8 w-64" />
        <div className="skeleton h-4 w-80 max-w-full" />
      </div>
      <div className="grid grid-cols-1 gap-4 xl:grid-cols-12">
        <div className="skeleton h-[430px] xl:col-span-5" />
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:col-span-7">
          {Array.from({ length: 4 }).map((_, index) => (
            <div key={index} className="skeleton h-[200px]" />
          ))}
        </div>
      </div>
      <div className="grid grid-cols-1 gap-4 xl:grid-cols-12">
        <div className="skeleton h-[360px] xl:col-span-7" />
        <div className="flex flex-col gap-4 xl:col-span-5">
          <div className="skeleton h-[190px]" />
          <div className="skeleton h-[210px]" />
        </div>
      </div>
      <div className="skeleton h-[320px]" />
    </div>
  );
}
