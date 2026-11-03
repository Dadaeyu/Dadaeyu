"use client";

import { useCallback, useRef, useState, type CSSProperties } from "react";
import dynamic from "next/dynamic";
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
            <section className="min-w-0 space-y-3" aria-label="나에게 맞춰 보는 장소 추천">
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
