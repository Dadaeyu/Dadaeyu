"use client";

import { useEffect, useMemo, useRef, useState, type ComponentType } from "react";
import Link from "next/link";
import {
  Accessibility,
  BadgeCheck,
  Baby,
  CalendarDays,
  CalendarX2,
  ChevronDown,
  ChevronUp,
  CircleAlert,
  CircleCheck,
  CircleHelp,
  Clock3,
  Ear,
  ExternalLink,
  Eye,
  MapPin,
  Phone,
  Share2,
  WalletCards,
  X
} from "lucide-react";
import { HomePlaceImage } from "@/features/home/HomePlaceImage";
import PlaceFieldCheckIn from "@/components/places/PlaceFieldCheckIn";
import {
  formatSourceDate,
  getAccessibilityGroups,
  getConfirmedHomeEvidenceForNeeds,
  getHomeEvidenceStatus,
  getNeedEvidenceChecks,
  sortHomeEvidenceForNeeds,
  type HomeAccessibilityEvidence,
  type HomeAccessibilityGroup,
  type HomeEvidenceStatus,
  type HomeNeedId,
  type RankedHomePlace
} from "@/features/home/homeData";
import {
  buildHomePlaceMapHref,
  formatHomeDetailValue,
  formatHomeEventPeriod,
  shouldShowHomeParkingDetail,
  summarizeHomeFee,
  summarizeHomeEvidence
} from "@/features/home/homePresentation";

type PlaceSectionId = "decision" | "visit" | "access";

const SECTION_LINKS: Array<{ id: PlaceSectionId; label: string }> = [
  { id: "decision", label: "선택한 조건" },
  { id: "visit", label: "방문 정보" },
  { id: "access", label: "이용 편의" }
];

const GROUP_ICONS: Record<
  HomeAccessibilityGroup["id"],
  ComponentType<{ className?: string; "aria-hidden"?: boolean }>
> = {
  mobility: Accessibility,
  visual: Eye,
  hearing: Ear,
  family: Baby
};

export function HomePlaceDialog({
  place,
  selectedNeedIds,
  onClose
}: {
  place: RankedHomePlace;
  selectedNeedIds: readonly HomeNeedId[];
  onClose: () => void;
}) {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const [overviewOpen, setOverviewOpen] = useState(false);
  const [shareStatus, setShareStatus] = useState<string | null>(null);
  const groups = useMemo(() => getAccessibilityGroups(place.accessibility), [place.accessibility]);
  const needChecks = useMemo(
    () => getNeedEvidenceChecks(place, selectedNeedIds),
    [place, selectedNeedIds]
  );
  const sourceDate = formatSourceDate(place.sourceUpdatedAt);
  const decisionChecks = needChecks;
  const usesSelectedNeedSummary = decisionChecks.length > 0;
  const confirmedSummaryEvidence = getConfirmedHomeEvidenceForNeeds(place, selectedNeedIds);
  const hasStrictCondition = selectedNeedIds.length > 0;
  const summaryEvidence = sortHomeEvidenceForNeeds(
    hasStrictCondition ? confirmedSummaryEvidence : place.accessibility,
    selectedNeedIds
  )
    .filter((item) => getHomeEvidenceStatus(item) === "available")
    .slice(0, 3);
  const visibleSectionLinks = usesSelectedNeedSummary
    ? SECTION_LINKS
    : SECTION_LINKS.filter((section) => section.id !== "decision");
  const hasDialogSummary = usesSelectedNeedSummary || summaryEvidence.length > 0;
  const hasLongOverview = (place.overview?.length ?? 0) > 220;
  const eventPeriod = formatHomeEventPeriod(place.eventStartDate, place.eventEndDate);
  const showParkingDetail = shouldShowHomeParkingDetail(place.parking);
  const phoneHref = place.phone ? `tel:${place.phone.replace(/[^\d+]/g, "")}` : null;
  const mapHref = buildHomePlaceMapHref(place);

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;
    const previousDocumentOverflow = document.documentElement.style.overflow;
    const previousBodyOverflow = document.body.style.overflow;
    document.documentElement.style.overflow = "hidden";
    document.body.style.overflow = "hidden";
    if (!dialog.open) dialog.showModal();
    return () => {
      if (dialog.open) dialog.close();
      document.documentElement.style.overflow = previousDocumentOverflow;
      document.body.style.overflow = previousBodyOverflow;
    };
  }, []);

  const scrollToSection = (sectionId: PlaceSectionId) => {
    const section = dialogRef.current?.querySelector<HTMLElement>(
      `[data-place-section="${sectionId}"]`
    );
    section?.scrollIntoView({
      behavior: window.matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth",
      block: "start"
    });
    section?.focus({ preventScroll: true });
  };

  const sharePlace = async () => {
    setShareStatus(null);
    const shareUrl = `${window.location.origin}${mapHref}`;
    try {
      if (navigator.share) {
        await navigator.share({
          title: place.title,
          text: `${place.title} 관광·접근성 정보를 확인해 보세요.`,
          url: shareUrl
        });
        setShareStatus("공유 메뉴를 열었습니다.");
        return;
      }
      if (navigator.clipboard) {
        await navigator.clipboard.writeText(shareUrl);
        setShareStatus("장소 링크를 복사했습니다.");
        return;
      }
      setShareStatus("이 브라우저에서는 링크 복사를 지원하지 않습니다.");
    } catch (error) {
      if (error instanceof DOMException && error.name === "AbortError") return;
      setShareStatus("공유하지 못했습니다. 잠시 후 다시 시도해 주세요.");
    }
  };

  return (
    <dialog
      ref={dialogRef}
      onCancel={(event) => {
        event.preventDefault();
        onClose();
      }}
      onClick={(event) => {
        // 시트 바깥(배경)을 누르면 닫는다.
        if (event.target === event.currentTarget) onClose();
      }}
      className="m-0 mt-auto h-[calc(100dvh-max(2.5rem,env(safe-area-inset-top)))] max-h-none w-full max-w-none bg-transparent p-0 backdrop:bg-black/50 md:m-auto md:h-[min(90dvh,54rem)] md:w-[min(60rem,calc(100%-3rem))]"
      aria-labelledby="place-dialog-title"
      aria-describedby={hasDialogSummary ? "place-dialog-summary" : undefined}
    >
      <div className="bg-elevated shadow-sheet animate-rise relative flex h-full min-h-0 flex-col overflow-hidden rounded-t-3xl md:rounded-3xl">
        <div className="relative flex h-12 shrink-0 items-center justify-end px-2 md:h-14 md:px-3">
          <span
            className="bg-hairline absolute top-2 left-1/2 block h-[5px] w-9 -translate-x-1/2 rounded-full md:hidden"
            aria-hidden="true"
          />
          <button
            type="button"
            onClick={onClose}
            className="pressable text-slate hover:bg-surface focus-visible:ring-ring z-30 grid size-11 place-items-center rounded-full focus-visible:ring-2 focus-visible:outline-none"
            aria-label="장소 정보 닫기"
          >
            <X className="h-6 w-6" strokeWidth={2} aria-hidden="true" />
          </button>
        </div>

        <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain">
          <section className="px-5 pt-0 pb-6 md:grid md:grid-cols-[minmax(0,1fr)_minmax(0,1fr)] md:items-center md:gap-8 md:px-8 md:pt-2">
            <div className="bg-surface relative aspect-[16/10] min-h-0 overflow-hidden rounded-2xl md:aspect-[4/3]">
              <HomePlaceImage
                src={place.imageUrl}
                alt={place.title}
                className="block h-full w-full object-cover"
              />
              <span className="bg-elevated/95 text-ink text-caption absolute top-3 left-3 rounded-md px-2 py-1 font-bold backdrop-blur-sm">
                {place.category ?? "대전 관광"}
              </span>
            </div>
            <div className="mt-5 min-w-0 md:mt-0">
              <h2
                id="place-dialog-title"
                className="text-ink text-title md:text-display [overflow-wrap:anywhere] break-keep"
              >
                {place.title}
              </h2>
              {place.address ? (
                <p className="text-steel text-label mt-1.5 flex items-start gap-1.5">
                  <MapPin className="mt-px h-4 w-4 shrink-0" aria-hidden="true" />
                  <span>{place.address}</span>
                </p>
              ) : (
                <p className="text-steel text-label mt-1.5">
                  주소는 방문 전에 운영처에서 확인해 주세요.
                </p>
              )}

              {!usesSelectedNeedSummary && summaryEvidence.length ? (
                <dl id="place-dialog-summary" className="mt-4 grid gap-2">
                  {summaryEvidence.map((item) => (
                    <ConfirmedFact key={item.key} label={item.label} value={item.value} />
                  ))}
                </dl>
              ) : null}
            </div>
          </section>

          <nav
            className="bg-elevated/95 sticky top-0 z-20 px-5 py-2 backdrop-blur-md md:px-8"
            aria-label="장소 정보 바로가기"
          >
            <div
              className={`bg-surface grid gap-1 rounded-xl p-1 ${
                visibleSectionLinks.length === 3 ? "grid-cols-3" : "grid-cols-2"
              }`}
            >
              {visibleSectionLinks.map((section) => (
                <button
                  key={section.id}
                  type="button"
                  onClick={() => scrollToSection(section.id)}
                  className="text-slate hover:bg-elevated hover:text-ink focus-visible:ring-ring text-label min-h-11 min-w-0 rounded-lg px-1 font-semibold [overflow-wrap:anywhere] transition-colors focus-visible:ring-2 focus-visible:outline-none"
                >
                  {section.label}
                </button>
              ))}
            </div>
          </nav>

          {usesSelectedNeedSummary ? (
            <section
              id="place-dialog-summary"
              data-place-section="decision"
              tabIndex={-1}
              className="scroll-mt-16 px-5 pt-5 pb-6 outline-none md:px-8"
              aria-labelledby="decision-title"
            >
              <SectionHeading
                id="decision-title"
                eyebrow="선택한 조건"
                title="내 조건에서 먼저 볼 내용"
              />
              <div className="divide-hairline-soft mt-2 divide-y">
                {decisionChecks.map((check) => (
                  <NeedCheckRow key={check.id} check={check} />
                ))}
              </div>
            </section>
          ) : null}

          {usesSelectedNeedSummary ? <SheetDivider /> : null}

          <section
            data-place-section="visit"
            data-speakable
            tabIndex={-1}
            className="scroll-mt-16 px-5 pt-5 pb-6 outline-none md:px-8"
            aria-labelledby="visit-title"
          >
            <SectionHeading id="visit-title" title="방문 정보" />

            <dl className="divide-hairline-soft mt-2 divide-y">
              {eventPeriod ? (
                <VisitInfoRow icon={CalendarDays} label="행사 기간" value={eventPeriod} />
              ) : null}
              <VisitInfoRow icon={Clock3} label="운영시간" value={place.hours} critical />
              {place.restDate ? (
                <VisitInfoRow icon={CalendarX2} label="휴무일" value={place.restDate} />
              ) : null}
              {place.fee ? (
                <VisitInfoRow icon={WalletCards} label="이용요금" value={place.fee} />
              ) : null}
              <VisitInfoRow icon={Phone} label="연락처" value={place.phone} critical />
              <VisitInfoRow icon={MapPin} label="주소" value={place.address} critical />
              {showParkingDetail ? (
                <VisitInfoRow icon={Accessibility} label="주차" value={place.parking} />
              ) : null}
            </dl>

            {place.officialUrl || place.reservationUrl ? (
              <div className="mt-3 grid gap-2 sm:grid-cols-2">
                {place.officialUrl ? (
                  <VisitResourceLink
                    href={place.officialUrl}
                    label="공식 홈페이지"
                    description="운영·시설 최신 정보"
                    placeTitle={place.title}
                  />
                ) : null}
                {place.reservationUrl ? (
                  <VisitResourceLink
                    href={place.reservationUrl}
                    label="예약 페이지"
                    description="예약 가능 여부"
                    placeTitle={place.title}
                  />
                ) : null}
              </div>
            ) : null}
          </section>

          <SheetDivider />

          <div className="px-5 pt-5 md:px-8">
            <PlaceFieldCheckIn placeKey={place.id} placeTitle={place.title} />
          </div>

          <section
            data-place-section="access"
            tabIndex={-1}
            className="scroll-mt-16 px-5 pt-5 pb-6 outline-none md:px-8"
            aria-labelledby="access-title"
          >
            <SectionHeading id="access-title" title="이용 편의" />

            {groups.length ? (
              <div className="divide-hairline-soft mt-2 divide-y">
                {groups.map((group) => (
                  <AccessGroup key={group.id} group={group} />
                ))}
              </div>
            ) : (
              <div className="bg-surface text-slate text-label mt-3 flex items-start gap-2 rounded-2xl p-4 break-keep">
                <CircleHelp className="text-stone mt-px h-4 w-4 shrink-0" aria-hidden="true" />
                접근성 세부 안내가 아직 충분하지 않아요. 방문 전 장소에 문의해 주세요.
              </div>
            )}
          </section>

          {place.overview ? (
            <>
              <SheetDivider />
              <section className="px-5 pt-5 pb-6 md:px-8" aria-labelledby="overview-title">
                <h2 id="overview-title" className="text-ink text-heading">
                  장소 소개
                </h2>
                <p
                  className={`text-slate text-body mt-2 max-w-[68ch] ${
                    hasLongOverview && !overviewOpen ? "line-clamp-5" : ""
                  }`}
                >
                  {formatHomeDetailValue(place.overview, undefined, 2_000)}
                </p>
                {hasLongOverview ? (
                  <button
                    type="button"
                    onClick={() => setOverviewOpen((value) => !value)}
                    aria-expanded={overviewOpen}
                    className="pressable bg-surface text-ink hover:bg-elevated-pressed text-label mt-3 inline-flex min-h-11 w-full items-center justify-center gap-1 rounded-xl font-semibold"
                  >
                    {overviewOpen ? "소개 접기" : "소개 더 보기"}
                    {overviewOpen ? (
                      <ChevronUp className="h-4 w-4" aria-hidden="true" />
                    ) : (
                      <ChevronDown className="h-4 w-4" aria-hidden="true" />
                    )}
                  </button>
                ) : null}
              </section>
            </>
          ) : null}

          <SheetDivider />

          <details className="group px-5 pt-2 pb-8 md:px-8">
            <summary className="pressable-row text-slate text-label -mx-2 flex min-h-12 cursor-pointer list-none items-center justify-between gap-4 rounded-xl px-2 font-semibold select-none [&::-webkit-details-marker]:hidden">
              <span>정보 출처와 기준일</span>
              <ChevronDown
                className="text-stone h-4 w-4 shrink-0 transition-transform group-open:rotate-180 motion-reduce:transition-none"
                aria-hidden="true"
              />
            </summary>
            <div className="bg-surface mt-1 rounded-2xl px-4 pb-4">
              <dl className="divide-hairline divide-y">
                <SourceRow label="정보 출처" value="ⓒ한국관광공사 관광정보·무장애 여행정보" />
                <SourceRow label="관광정보 갱신" value={sourceDate ?? "확인할 수 없음"} />
              </dl>
              <p className="text-steel text-caption mt-2 font-normal break-keep">
                시설 상태는 달라질 수 있습니다. 출입구, 엘리베이터, 화장실처럼 중요한 정보는 방문
                전에 장소에 직접 확인해 주세요.
              </p>
            </div>
          </details>
        </div>

        <footer className="bg-elevated relative shrink-0 px-4 pt-3 pb-[max(0.75rem,env(safe-area-inset-bottom))] md:px-8">
          <span
            className="from-elevated pointer-events-none absolute inset-x-0 -top-6 h-6 bg-gradient-to-t to-transparent"
            aria-hidden="true"
          />
          {shareStatus ? (
            <p className="text-steel text-label mb-2 text-center" role="status">
              {shareStatus}
            </p>
          ) : null}
          <div className="flex items-stretch gap-2">
            {phoneHref ? (
              <a href={phoneHref} className={SHEET_ICON_ACTION_CLASS}>
                <Phone className="h-5 w-5" strokeWidth={2} aria-hidden="true" />
                전화
              </a>
            ) : null}
            <button
              type="button"
              onClick={() => void sharePlace()}
              className={SHEET_ICON_ACTION_CLASS}
            >
              <Share2 className="h-5 w-5" strokeWidth={2} aria-hidden="true" />
              공유
            </button>
            <Link
              href={mapHref}
              className="pressable bg-accent text-accent-foreground hover:bg-accent-hover active:bg-accent-pressed focus-visible:ring-ring text-subheading flex h-14 min-w-0 flex-1 items-center justify-center gap-2 rounded-2xl px-4 whitespace-nowrap focus-visible:ring-2 focus-visible:ring-offset-2 focus-visible:outline-none"
            >
              <MapPin className="h-5 w-5" strokeWidth={2.25} aria-hidden="true" />
              지도에서 보기
            </Link>
          </div>
        </footer>
      </div>
    </dialog>
  );
}

const SHEET_ICON_ACTION_CLASS =
  "pressable bg-surface text-ink hover:bg-elevated-pressed focus-visible:ring-ring text-caption flex h-14 w-16 shrink-0 flex-col items-center justify-center gap-0.5 rounded-2xl font-semibold focus-visible:ring-2 focus-visible:outline-none";

function SheetDivider() {
  return <div className="bg-canvas h-2" aria-hidden="true" />;
}

function NeedCheckRow({ check }: { check: ReturnType<typeof getNeedEvidenceChecks>[number] }) {
  const statusText =
    check.status === "unavailable" ? "제한 안내" : check.status === "unknown" ? "문의 권장" : null;
  const evidenceText = formatHomeDetailValue(check.evidence[0]?.value, check.label);

  return (
    <div className="grid grid-cols-[1.5rem_minmax(0,1fr)] gap-3 py-3.5">
      <StatusIcon status={check.status} />
      <div className="min-w-0">
        <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-1">
          <p className="text-ink text-subheading">{check.label}</p>
          {statusText ? <StatusBadge status={check.status} label={statusText} /> : null}
        </div>
        {evidenceText ? (
          <p className="text-slate text-label mt-0.5 line-clamp-3 font-normal">{evidenceText}</p>
        ) : (
          <p className="text-steel text-label mt-0.5 font-normal">
            방문 전에 장소에 확인해 주세요.
          </p>
        )}
      </div>
    </div>
  );
}

function StatusBadge({ status, label }: { status: HomeEvidenceStatus; label: string }) {
  return (
    <span
      className={`text-caption inline-flex items-center rounded-md px-1.5 py-0.5 font-bold ${
        status === "unavailable"
          ? "bg-red-50 text-red-700 dark:bg-red-950/40 dark:text-red-300"
          : "bg-amber-50 text-amber-800 dark:bg-amber-950/40 dark:text-amber-200"
      }`}
    >
      {label}
    </span>
  );
}

function VisitInfoRow({
  icon: Icon,
  label,
  value,
  critical = false
}: {
  icon: ComponentType<{ className?: string; "aria-hidden"?: boolean }>;
  label: string;
  value: string | null;
  critical?: boolean;
}) {
  if (!value && !critical) return null;
  const displayValue =
    label === "이용요금" ? summarizeHomeFee(value) : formatHomeDetailValue(value, label);
  return (
    <div
      data-speakable
      className="grid grid-cols-[2.5rem_minmax(0,1fr)] items-start gap-3.5 py-3.5"
    >
      <span className="bg-surface text-slate grid size-10 place-items-center rounded-xl">
        <Icon className="h-5 w-5" aria-hidden={true} />
      </span>
      <div className="min-w-0">
        <dt className="text-steel text-label">{label}</dt>
        <dd
          className={`text-body mt-0.5 break-keep ${value ? "text-ink" : "text-gold-700 dark:text-gold-300 font-semibold"}`}
        >
          {displayValue || "방문 전 확인 필요"}
        </dd>
      </div>
    </div>
  );
}

function VisitResourceLink({
  href,
  label,
  description,
  placeTitle
}: {
  href: string;
  label: string;
  description: string;
  placeTitle: string;
}) {
  return (
    <a
      href={href}
      target="_blank"
      rel="noreferrer noopener"
      aria-label={`${placeTitle} ${label} 새 창에서 열기`}
      className="pressable bg-surface hover:bg-elevated-pressed focus-visible:ring-ring group flex min-h-16 items-center justify-between gap-3 rounded-2xl px-4 py-3 focus-visible:ring-2 focus-visible:outline-none"
    >
      <span className="min-w-0">
        <span className="text-ink text-subheading block">{label}</span>
        <span className="text-steel text-label block">{description}</span>
      </span>
      <ExternalLink className="text-steel h-5 w-5 shrink-0" aria-hidden="true" />
    </a>
  );
}

function AccessGroup({ group }: { group: HomeAccessibilityGroup }) {
  const Icon = GROUP_ICONS[group.id];
  const previewLabels = group.evidence.slice(0, 2).map((evidence) => evidence.label);
  const preview = `${previewLabels.join(" · ")}${group.evidence.length > previewLabels.length ? " 외" : ""}`;
  return (
    <details className="group/access">
      <summary
        id={`access-group-${group.id}`}
        className="pressable-row -mx-2 flex min-h-16 cursor-pointer list-none items-center justify-between gap-3 rounded-2xl px-2 py-2.5 select-none [&::-webkit-details-marker]:hidden"
      >
        <span className="flex min-w-0 items-center gap-3.5">
          <span className="bg-accent-soft text-accent-soft-foreground grid size-10 shrink-0 place-items-center rounded-xl">
            <Icon className="h-5 w-5" aria-hidden={true} />
          </span>
          <span className="min-w-0">
            <span className="text-ink text-subheading block">{group.label}</span>
            <span className="text-steel text-label line-clamp-1 block">{preview}</span>
          </span>
        </span>
        <span className="flex shrink-0 items-center gap-1.5">
          <span className="text-steel text-caption tabular">{group.evidence.length}개</span>
          <ChevronDown
            className="text-stone h-5 w-5 transition-transform group-open/access:rotate-180 motion-reduce:transition-none"
            aria-hidden="true"
          />
        </span>
      </summary>
      <dl className="bg-surface divide-hairline mb-3 divide-y rounded-2xl px-4">
        {group.evidence.map((evidence) => (
          <AccessDetail key={evidence.key} evidence={evidence} />
        ))}
      </dl>
    </details>
  );
}

function AccessDetail({ evidence }: { evidence: HomeAccessibilityEvidence }) {
  const status = getHomeEvidenceStatus(evidence);
  const statusLabel =
    status === "unavailable" ? "제한 안내" : status === "unknown" ? "문의 권장" : null;
  const displayValue = formatHomeDetailValue(evidence.value, evidence.label);

  return (
    <div className="grid grid-cols-[1.25rem_minmax(0,1fr)] gap-2.5 py-3.5">
      <StatusIcon status={status} />
      <div className="min-w-0">
        <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-1">
          <dt className="text-ink text-label font-semibold">{evidence.label}</dt>
          {statusLabel ? (
            <dd>
              <StatusBadge status={status} label={statusLabel} />
            </dd>
          ) : null}
        </div>
        <dd className="text-slate text-label mt-0.5 font-normal break-keep">{displayValue}</dd>
      </div>
    </div>
  );
}

function StatusIcon({ status }: { status: HomeEvidenceStatus }) {
  if (status === "available") {
    return (
      <CircleCheck className="text-accent mt-0.5 h-5 w-5" strokeWidth={2.25} aria-hidden="true" />
    );
  }
  if (status === "unavailable") {
    return (
      <CircleAlert
        className="mt-0.5 h-5 w-5 text-red-600 dark:text-red-400"
        strokeWidth={2.25}
        aria-hidden="true"
      />
    );
  }
  return (
    <CircleHelp
      className="text-gold-600 dark:text-gold-300 mt-0.5 h-5 w-5"
      strokeWidth={2.25}
      aria-hidden="true"
    />
  );
}

function SourceRow({ label, value }: { label: string; value: string }) {
  return (
    <div className="grid gap-0.5 py-3.5 sm:grid-cols-[9rem_minmax(0,1fr)] sm:gap-5">
      <dt className="text-steel text-label">{label}</dt>
      <dd className="text-ink text-label font-semibold break-keep">{value}</dd>
    </div>
  );
}

function ConfirmedFact({ label, value }: { label: string; value: string }) {
  return (
    <div className="bg-surface flex min-w-0 items-start gap-2.5 rounded-xl px-3 py-2.5">
      <BadgeCheck
        className="text-accent mt-px h-4 w-4 shrink-0"
        strokeWidth={2.25}
        aria-hidden="true"
      />
      <div className="min-w-0">
        <dt className="text-ink text-label font-semibold">{label}</dt>
        <dd className="text-steel text-label line-clamp-2 font-normal">
          {summarizeHomeEvidence(value)}
        </dd>
      </div>
    </div>
  );
}

function SectionHeading({
  id,
  eyebrow,
  title,
  description
}: {
  id: string;
  eyebrow?: string;
  title: string;
  description?: string;
}) {
  return (
    <div>
      {eyebrow ? <p className="text-accent text-label font-semibold">{eyebrow}</p> : null}
      <h2 id={id} className="text-ink text-heading">
        {title}
      </h2>
      {description ? (
        <p className="text-steel text-label mt-0.5 max-w-[62ch] font-normal">{description}</p>
      ) : null}
    </div>
  );
}
