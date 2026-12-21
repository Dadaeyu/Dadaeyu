"use client";

import { useRef, useState } from "react";
import dynamic from "next/dynamic";
import Image from "next/image";
import { Mic } from "lucide-react";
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
      className="bg-background text-ink fixed right-4 bottom-24 z-50 rounded-xl border p-4 shadow-lg"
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
        className="bg-background text-ink fixed right-4 bottom-24 z-50 rounded-xl border p-4 shadow-lg"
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
    <div className="mx-auto max-w-5xl overflow-x-hidden pb-24 md:pb-10">
      <div className="space-y-3 sm:space-y-5">
        <HomeHero experience={experience} onOpenChat={openChat} />

        <section
          className="bg-card overflow-hidden rounded-3xl"
          aria-label="나에게 맞춰 보는 장소 추천"
        >
          <HomeNeedsPicker experience={experience} easyMode={easyMode} />
          <HomeRecommendations experience={experience} easyMode={easyMode} />
        </section>

        {/* 시안 A 시그니처 — 딥 민트 그라데이션 다유 말로 물어보기 배너 */}
        <button
          type="button"
          onClick={openChat}
          aria-haspopup="dialog"
          className="flex w-full items-center justify-between gap-3 rounded-3xl bg-gradient-to-br from-[#0c3b32] to-[#0e6b56] p-4 text-left text-white shadow-[0_14px_30px_-18px_rgba(12,59,50,0.65)] transition-transform active:scale-[0.99] motion-reduce:transform-none sm:p-5"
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
              <span className="block text-sm font-extrabold tracking-tight break-keep sm:text-base">
                다유에게 말로 바로 물어보기
              </span>
              <span className="mt-0.5 block text-xs break-keep text-white/85 sm:text-sm">
                &ldquo;비 오는데 휠체어로 가기 좋은 실내 코스 짜줘&rdquo;
              </span>
            </span>
          </span>
          <span
            className="grid size-10 shrink-0 place-items-center rounded-full bg-white/20 backdrop-blur-sm"
            aria-hidden="true"
          >
            <Mic className="h-5 w-5 text-white" />
          </span>
        </button>

        <HomeTravelSupport />
        <HomeWeatherNotice />
      </div>

      <div className="mt-6 sm:mt-8">
        <HomeDiscovery
          festivals={experience.data?.festivals ?? []}
          easyMode={false}
          onOpenFestival={experience.openPlace}
        />
      </div>

      <div className="mt-4 sm:mt-6">
        <HomeOfficialGuide />
      </div>

      {sharedDialogs}
    </div>
  );
}
