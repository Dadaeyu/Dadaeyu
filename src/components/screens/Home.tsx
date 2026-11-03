"use client";

import { useRef, useState, type CSSProperties } from "react";
import dynamic from "next/dynamic";
import { useAccessibility } from "@/context/AccessibilityContext";
import { EasyHome } from "@/features/home/EasyHome";
import { HomeHero, HomeNeedsPicker } from "@/features/home/HomeHero";
import { HomeDiscovery } from "@/features/home/HomeDiscovery";
import { HomeOfficialGuide } from "@/features/home/HomeOfficialGuide";
import { HomeRecommendations } from "@/features/home/HomeRecommendations";
import { HomeTravelSupport } from "@/features/home/HomeTravelSupport";
import { HomeWeatherNotice } from "@/features/home/HomeWeatherNotice";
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
  const { easyMode, toggleEasyMode } = useAccessibility();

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
    <div className="mx-auto max-w-6xl overflow-x-hidden pb-24 md:pb-8">
      <div className="space-y-3">
        <div className="animate-rise" style={stagger(0)}>
          <HomeHero experience={experience} onOpenChat={openChat} />
        </div>

        <div className="grid gap-3 lg:grid-cols-[minmax(0,1fr)_22rem] lg:items-start">
          <section className="min-w-0 space-y-3" aria-label="나에게 맞춰 보는 장소 추천">
            <div className="animate-rise" style={stagger(1)}>
              <HomeNeedsPicker experience={experience} easyMode={easyMode} />
            </div>
            <div className="animate-rise" style={stagger(2)}>
              <HomeRecommendations experience={experience} easyMode={easyMode} />
            </div>
          </section>

          <div className="grid min-w-0 gap-3 sm:grid-cols-2 lg:sticky lg:top-20 lg:grid-cols-1">
            <div className="animate-rise" style={stagger(3)}>
              <HomeTravelSupport />
            </div>
            <div className="animate-rise" style={stagger(4)}>
              <HomeWeatherNotice />
            </div>
          </div>
        </div>

        <HomeDiscovery
          festivals={experience.data?.festivals ?? []}
          easyMode={false}
          onOpenFestival={experience.openPlace}
        />

        <div className="animate-rise pt-3" style={stagger(5)}>
          <HomeOfficialGuide />
        </div>
      </div>

      {sharedDialogs}
    </div>
  );
}

function stagger(index: number) {
  return { "--stagger": index } as CSSProperties;
}
