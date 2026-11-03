import Link from "next/link";
import { Mascot } from "@/components/ui/Mascot";

export default function NotFound() {
  return (
    <div className="flex min-h-[calc(100dvh-14rem)] flex-col items-center justify-center py-10">
      <div className="surface-group animate-rise flex w-full max-w-sm flex-col items-center px-6 pt-8 pb-6 text-center">
        <div className="relative">
          <span
            aria-hidden="true"
            className="text-hairline tabular pointer-events-none absolute -top-2 left-1/2 -translate-x-1/2 text-[5.5rem] leading-none font-extrabold tracking-tight select-none"
          >
            404
          </span>
          <Mascot size={132} float className="relative mt-6" />
        </div>
        <h1 className="text-title text-ink mt-3 break-keep">
          <span className="sr-only">404 오류: </span>길을 잃었어요
        </h1>
        <p className="text-body text-steel mt-1.5 break-keep">
          주소가 바뀌었거나 삭제된 페이지예요. 다유가 다른 길을 안내해 드릴게요.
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
