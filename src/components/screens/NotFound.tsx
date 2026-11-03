import Link from "next/link";
import { MapPinOff } from "lucide-react";

export default function NotFound() {
  return (
    <div className="flex min-h-[calc(100dvh-14rem)] flex-col items-center justify-center py-10">
      <div className="surface-group animate-rise flex w-full max-w-sm flex-col items-center px-6 py-10 text-center">
        <span className="bg-surface text-steel flex h-14 w-14 items-center justify-center rounded-full">
          <MapPinOff className="h-6 w-6" strokeWidth={2} aria-hidden="true" />
        </span>
        <p className="text-label text-stone tabular mt-4">404</p>
        <h1 className="text-title text-ink mt-1 break-keep">페이지를 찾을 수 없어요</h1>
        <p className="text-body text-steel mt-1.5 break-keep">
          주소가 바뀌었거나 삭제된 페이지입니다.
        </p>
        <div className="mt-7 flex w-full flex-col gap-2">
          <Link
            href="/"
            className="bg-accent text-accent-foreground hover:bg-accent-hover active:bg-accent-pressed pressable focus-visible:ring-ring flex h-14 items-center justify-center rounded-2xl text-base font-bold whitespace-nowrap focus-visible:ring-2 focus-visible:ring-offset-2 focus-visible:outline-none"
          >
            홈으로 가기
          </Link>
          <Link
            href="/map"
            className="bg-surface text-ink hover:bg-elevated-pressed pressable focus-visible:ring-ring flex h-14 items-center justify-center rounded-2xl text-base font-semibold whitespace-nowrap focus-visible:ring-2 focus-visible:outline-none"
          >
            지도에서 장소 찾기
          </Link>
        </div>
      </div>
    </div>
  );
}
