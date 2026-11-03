import Link from "next/link";
import { MapPinOff } from "lucide-react";

export default function NotFound() {
  return (
    <div className="flex min-h-[calc(100dvh-16rem)] flex-col items-center justify-center px-4 py-12 text-center">
      <span className="bg-surface text-steel mb-5 inline-flex h-16 w-16 items-center justify-center rounded-2xl">
        <MapPinOff className="h-8 w-8" aria-hidden="true" />
      </span>
      <p className="text-stone mb-1 text-sm font-semibold tabular-nums">404</p>
      <h1 className="text-ink mb-2 text-[22px] leading-tight font-bold break-keep">
        페이지를 찾을 수 없어요
      </h1>
      <p className="text-steel mb-8 text-[15px] break-keep">
        주소가 바뀌었거나 삭제된 페이지입니다.
      </p>
      <div className="flex w-full max-w-xs flex-col gap-2">
        <Link
          href="/"
          className="bg-accent text-accent-foreground hover:bg-accent-hover active:bg-accent-pressed focus-visible:ring-ring flex h-12 items-center justify-center rounded-xl text-base font-semibold whitespace-nowrap transition-[background-color,transform] focus-visible:ring-2 focus-visible:ring-offset-2 focus-visible:outline-none active:scale-[0.98]"
        >
          홈으로 가기
        </Link>
        <Link
          href="/map"
          className="text-steel hover:text-ink flex h-11 items-center justify-center text-sm font-medium whitespace-nowrap underline-offset-4 hover:underline"
        >
          지도에서 장소 찾기
        </Link>
      </div>
    </div>
  );
}
