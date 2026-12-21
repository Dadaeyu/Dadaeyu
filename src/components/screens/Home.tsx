"use client";

import { useCallback, useRef, useState, type CSSProperties } from "react";
import dynamic from "next/dynamic";
import Image from "next/image";
import { MessageCircle } from "lucide-react";
import { useAccessibility } from "@/context/AccessibilityContext";
import { EasyHome } from "@/features/home/EasyHome";
import { HomeHero, HomeNeedsPicker } from "@/features/home/HomeHero";
import { HomeDiscovery } from "@/features/home/HomeDiscovery";
import { HomeOfficialGuide } from "@/features/home/HomeOfficialGuide";
import { HomeRecommendations } from "@/features/home/HomeRecommendations";
import { HomeTravelSupport } from "@/features/home/HomeTravelSupport";
import { PullToRefresh } from "@/components/ui/PullToRefresh";
import {
  HomeWeatherCautionCard,
  hasHomeWeatherCautions,
  useHomeWeather
} from "@/features/home/HomeWeatherNotice";
import { homeNeedIdsToChatNeeds } from "@/features/home/homeData";
import { useHomeExperience } from "@/features/home/useHomeExperience";

const Chatbot = dynamic(() => import("@/components/Chatbot"), {
  loading: () => (
    <p
      role="status"
      className="bg-elevated text-ink shadow-float text-label fixed inset-x-4 bottom-24 z-50 mx-auto w-fit rounded-full px-5 py-3 font-semibold"
    >
      채팅창을 불러오는 중입니다.
    </p>
  )
});
const HomePlaceDialog = dynamic(
  () => import("@/features/home/HomePlaceDialog").then((module) => module.HomePlaceDialog),
  {
    loading: () => (
      <p
        role="status"
        className="bg-elevated text-ink shadow-float text-label fixed inset-x-4 bottom-24 z-50 mx-auto w-fit rounded-full px-5 py-3 font-semibold"
      >
        장소 정보를 불러오는 중입니다.
      </p>
    )
  }
);

export default function Home() {
  const [chatOpen, setChatOpen] = useState(false);
  const chatTriggerRef = useRef<HTMLElement | null>(null);
  const experience = useHomeExperience();
  const weather = useHomeWeather();
  const [discoveryRefreshKey, setDiscoveryRefreshKey] = useState(0);
  const { easyMode, toggleEasyMode } = useAccessibility();
  const { loadState, retry, refreshRecommendations } = experience;
  const reloadWeather = weather.reload;
  const showWeatherCautions = hasHomeWeatherCautions(weather);

  // 당겨서 새로고침: 추천(오류면 다시 시도, 아니면 다른 후보) + 날씨 + 둘러보기.
  const refreshHome = useCallback(async () => {
    if (loadState === "error") retry();
    else if (loadState !== "loading") refreshRecommendations();
    setDiscoveryRefreshKey((value) => value + 1);
    await reloadWeather();
  }, [loadState, retry, refreshRecommendations, reloadWeather]);

  const openChat = () => {
    chatTriggerRef.current =
      document.activeElement instanceof HTMLElement ? document.activeElement : null;
    setChatOpen(true);
  };

  const closeChat = () => {
    setChatOpen(false);
    window.requestAnimationFrame(() => {
      if (chatTriggerRef.current?.isConnected) chatTriggerRef.current.focus();
    });
  };

  const sharedDialogs = (
    <>
      {experience.selectedPlace ? (
        <HomePlaceDialog
          place={experience.selectedPlace}
          selectedNeedIds={experience.selectedNeedIds}
          onClose={experience.closePlace}
        />
      ) : null}

      {chatOpen ? (
        <Chatbot
          onClose={closeChat}
          accessibilityNeeds={homeNeedIdsToChatNeeds(experience.selectedNeedIds)}
        />
      ) : null}
    </>
  );

  if (easyMode) {
    return (
      <>
        <EasyHome experience={experience} onOpenChat={openChat} onExitEasyMode={toggleEasyMode} />
        {sharedDialogs}
      </>
    );
  }

  return (
    <PullToRefresh onRefresh={refreshHome}>
      <div className="mx-auto max-w-6xl overflow-x-hidden pb-24 md:pb-8">
        <div className="space-y-3">
          <div className="animate-rise" style={stagger(0)}>
            <HomeHero experience={experience} weather={weather} onOpenChat={openChat} />
          </div>

          <div className="grid gap-3 lg:grid-cols-[minmax(0,1fr)_22rem] lg:items-start">
            <div className="min-w-0 space-y-3">
              <section className="space-y-3" aria-label="나에게 맞춰 보는 장소 추천">
                <div className="animate-rise" style={stagger(1)}>
                  <HomeNeedsPicker experience={experience} easyMode={easyMode} />
                </div>
                {showWeatherCautions ? (
                  <div className="animate-rise lg:hidden" style={stagger(2)}>
                    <HomeWeatherCautionCard weather={weather} />
                  </div>
                ) : null}
                <div className="animate-rise" style={stagger(2)}>
                  <HomeRecommendations experience={experience} easyMode={easyMode} />
                </div>
              </section>

              {/* 시안 A 시그니처 — 딥 민트 그라데이션 다유에게 물어보기 배너 */}
              <div className="animate-rise" style={stagger(3)}>
                <button
                  type="button"
                  onClick={openChat}
                  aria-haspopup="dialog"
                  className="pressable focus-visible:ring-ring flex w-full items-center justify-between gap-3 rounded-3xl bg-gradient-to-br from-[#0c3b32] to-[#0e6b56] p-4 text-left text-white shadow-[0_14px_30px_-18px_rgba(12,59,50,0.65)] focus-visible:ring-2 focus-visible:ring-offset-2 focus-visible:outline-none sm:p-5"
                >
                  <span className="flex min-w-0 items-center gap-3.5">
                    <span className="grid size-11 shrink-0 place-items-center overflow-hidden rounded-2xl bg-white p-0.5 shadow-sm">
                      <Image
                        src="/daiyu-profile.png"
                        alt=""
                        width={44}
                        height={44}
                        className="h-full w-full object-contain"
                      />
                    </span>
                    <span className="min-w-0">
                      <span className="text-body block font-extrabold tracking-tight break-keep">
                        다유에게 바로 물어보기
                      </span>
                      <span className="text-label mt-0.5 block break-keep text-white/85">
                        &ldquo;비 오는데 휠체어로 가기 좋은 실내 코스 짜줘&rdquo;
                      </span>
                    </span>
                  </span>
                  <span
                    className="grid size-10 shrink-0 place-items-center rounded-full bg-white/20"
                    aria-hidden="true"
                  >
                    <MessageCircle className="h-5 w-5 text-white" />
                  </span>
                </button>
              </div>
            </div>

            <div className="sticky-side grid min-w-0 gap-3 sm:grid-cols-2 lg:grid-cols-1">
              {showWeatherCautions ? (
                <div className="animate-rise hidden lg:block" style={stagger(3)}>
                  <HomeWeatherCautionCard weather={weather} />
                </div>
              ) : null}
              <div className="animate-rise" style={stagger(3)}>
                <HomeTravelSupport />
              </div>
              {/* 데스크톱: 오른쪽 열을 공식 정보로 채운다(모바일은 맨 아래 그대로) */}
              <div className="animate-rise hidden lg:block" style={stagger(4)}>
                <HomeOfficialGuide layout="side" />
              </div>
            </div>
          </div>

          <HomeDiscovery
            festivals={experience.data?.festivals ?? []}
            easyMode={false}
            onOpenFestival={experience.openPlace}
            refreshKey={discoveryRefreshKey}
          />

          <div className="animate-rise pt-3 lg:hidden" style={stagger(5)}>
            <HomeOfficialGuide />
          </div>
        </div>

        {sharedDialogs}
      </div>
    </PullToRefresh>
  );
}

function stagger(index: number) {
  return { "--stagger": index } as CSSProperties;
}
