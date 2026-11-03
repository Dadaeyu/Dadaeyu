// 라우트 전환 대기 화면 — 스피너 대신 일반 화면(제목 + 칩 + 목록) 모양의 회색 블록.
// 헤더·하단 내비는 RootShell 이 그대로 그리므로 본문 자리만 채운다.
export function PageSkeleton({ label = "페이지를 불러오는 중" }: { label?: string }) {
  return (
    <div role="status" aria-live="polite" aria-busy="true" aria-label={label}>
      <div className="animate-pulse space-y-6" aria-hidden="true">
        <div className="space-y-2">
          <div className="bg-surface h-7 w-40 rounded-lg" />
          <div className="bg-surface h-4 w-64 max-w-full rounded-md" />
        </div>
        <div className="flex gap-2 overflow-hidden">
          {[64, 80, 72, 56, 88].map((w, i) => (
            <div key={i} className="bg-surface h-9 shrink-0 rounded-full" style={{ width: w }} />
          ))}
        </div>
        <div className="grid gap-3 md:grid-cols-2">
          {Array.from({ length: 4 }, (_, i) => (
            <div key={i} className="border-hairline flex gap-3 rounded-2xl border p-4">
              <div className="bg-surface aspect-square w-20 shrink-0 rounded-xl" />
              <div className="flex-1 space-y-2 py-1">
                <div className="bg-surface h-4 w-3/4 rounded-md" />
                <div className="bg-surface h-3 w-1/2 rounded-md" />
                <div className="bg-surface h-3 w-2/3 rounded-md" />
              </div>
            </div>
          ))}
        </div>
      </div>
      <span className="sr-only">{label}</span>
    </div>
  );
}
