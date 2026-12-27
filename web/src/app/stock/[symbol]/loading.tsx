export default function StockLoading() {
  return (
    <div className="mx-auto max-w-[1160px] px-4 sm:px-8 py-10 space-y-6 animate-pulse">
      <div className="flex items-center gap-4">
        <div className="h-12 w-12 rounded-[4px] bg-white/10" />
        <div className="space-y-2">
          <div className="h-6 w-44 rounded bg-white/10" />
          <div className="h-4 w-28 rounded bg-white/5" />
        </div>
      </div>
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
        <div className="h-28 rounded-[4px] bg-white/5" />
        <div className="h-28 rounded-[4px] bg-white/5" />
        <div className="h-28 rounded-[4px] bg-white/5" />
      </div>
      <div className="h-72 rounded-[4px] bg-white/5" />
    </div>
  );
}
