// 라우트 전환 대기 화면 — 스피너 대신 v2 화면 문법(캔버스 위 큰 제목 + 칩 + 흰 그룹 카드 목록)
// 모양의 시머 블록. 헤더·하단 내비는 RootShell 이 그대로 그리므로 본문 자리만 채운다.
export function PageSkeleton({ label = "페이지를 불러오는 중" }: { label?: string }) {
  return (
    <div role="status" aria-live="polite" aria-busy="true" aria-label={label}>
      <div className="space-y-3" aria-hidden="true">
        <div className="space-y-2 px-1 pt-1 pb-2">
          <div className="skeleton h-8 w-40" />
          <div className="skeleton h-4 w-60 max-w-full" />
        </div>
        <div className="flex gap-2 overflow-hidden">
          {[64, 80, 72, 56, 88].map((w, i) => (
            <div key={i} className="skeleton h-11 shrink-0 rounded-full" style={{ width: w }} />
          ))}
        </div>
        <div className="surface-group divide-hairline-soft divide-y px-5 md:grid md:grid-cols-2 md:gap-x-8 md:divide-y-0">
          {Array.from({ length: 4 }, (_, i) => (
            <div key={i} className="flex items-center gap-3.5 py-4">
              <div className="skeleton h-16 w-16 shrink-0 rounded-xl" />
              <div className="flex-1 space-y-2">
                <div className="skeleton h-4 w-3/4" />
                <div className="skeleton h-3 w-1/2" />
                <div className="skeleton h-3 w-2/3" />
              </div>
            </div>
          ))}
        </div>
      </div>
      <span className="sr-only">{label}</span>
    </div>
  );
}
