import Link from "next/link";
import type React from "react";
import { ChevronDown, Mail } from "lucide-react";
import { LEGAL_LINKS } from "@/lib/legal/legalRoutes";
import type { PolicySection } from "@/lib/legal/policyContent";
import { cn } from "@/components/ui/utils";

type Highlight = {
  title: string;
  description: string;
};

type TocSection = {
  id: string;
  title: string;
};

type LegalPageShellProps = {
  eyebrow: string;
  title: string;
  description: string;
  effectiveDate?: string;
  sections: readonly TocSection[];
  highlights?: readonly Highlight[];
  renderPolicySections?: boolean;
  children?: React.ReactNode;
};

export function LegalPageShell({
  eyebrow,
  title,
  description,
  effectiveDate,
  sections,
  highlights,
  renderPolicySections = true,
  children
}: LegalPageShellProps) {
  return (
    <div className="text-ink mx-auto max-w-5xl">
      <header className="px-1 pt-1 pb-5 md:pt-4 md:pb-8">
        <div className="flex flex-col gap-4">
          <div className="text-caption flex flex-wrap items-center gap-1.5 font-semibold">
            <span className="bg-elevated text-slate rounded-md px-2 py-1">{eyebrow}</span>
            {effectiveDate ? (
              <span className="bg-accent-soft text-accent-soft-foreground tabular rounded-md px-2 py-1">
                시행일 {effectiveDate}
              </span>
            ) : null}
          </div>

          <div className="max-w-3xl">
            <h1 className="text-display text-ink break-keep md:text-[2.5rem] md:leading-tight">
              {title}
            </h1>
            <p className="text-body text-steel mt-2 break-keep md:text-lg">{description}</p>
          </div>

          <LegalRouteNav />
        </div>
      </header>

      {highlights && highlights.length > 0 ? (
        <section aria-labelledby="legal-highlights" className="pb-3">
          <h2 id="legal-highlights" className="sr-only">
            핵심 안내
          </h2>
          <div className="surface-group animate-rise divide-hairline-soft divide-y px-5 md:grid md:grid-cols-3 md:gap-6 md:divide-y-0 md:px-7 md:py-2">
            {highlights.map((highlight, index) => (
              <article key={highlight.title} className="flex gap-3 py-4">
                <span className="bg-accent-soft text-accent-soft-foreground text-label tabular flex h-7 w-7 shrink-0 items-center justify-center rounded-full font-bold">
                  {index + 1}
                </span>
                <div className="min-w-0">
                  <h3 className="text-subheading text-ink">{highlight.title}</h3>
                  <p className="text-body text-steel mt-1">{highlight.description}</p>
                </div>
              </article>
            ))}
          </div>
        </section>
      ) : null}

      <MobileSectionNav sections={sections} />

      <div className="grid gap-3 py-3 md:grid-cols-[15rem_minmax(0,1fr)] md:gap-6 md:py-6">
        <aside className="hidden md:block">
          <nav aria-label="문서 목차" className="surface-group sticky top-24 p-2">
            <p className="text-caption text-stone px-3 pt-2 pb-1 font-semibold">목차</p>
            <ol className="space-y-1">
              {sections.map((section) => (
                <li key={section.id}>
                  <a
                    href={`#${section.id}`}
                    className="text-label text-slate hover:bg-surface hover:text-ink focus-visible:ring-ring block rounded-xl px-3 py-2.5 transition-colors focus-visible:ring-2 focus-visible:outline-none"
                  >
                    {section.title}
                  </a>
                </li>
              ))}
            </ol>
          </nav>
        </aside>

        <div className="min-w-0">
          {children}
          {renderPolicySections ? (
            <div className="space-y-3">
              {(sections as readonly PolicySection[]).map((section) => (
                <PolicySectionArticle key={section.id} section={section} />
              ))}
            </div>
          ) : null}
        </div>
      </div>
    </div>
  );
}

function LegalRouteNav() {
  return (
    <nav aria-label="정책 페이지" className="flex flex-wrap gap-2">
      {LEGAL_LINKS.map((link) => (
        <Link
          key={link.href}
          href={link.href}
          className="bg-elevated text-ink hover:bg-elevated-pressed pressable text-label focus-visible:ring-ring inline-flex min-h-11 items-center rounded-full px-4 font-semibold focus-visible:ring-2 focus-visible:outline-none"
        >
          {link.label}
        </Link>
      ))}
    </nav>
  );
}

function MobileSectionNav({ sections }: { sections: readonly TocSection[] }) {
  return (
    <nav aria-label="문서 목차" className="pt-1 md:hidden">
      <details className="surface-group group">
        <summary className="text-subheading text-ink focus-visible:ring-ring flex min-h-14 cursor-pointer list-none items-center justify-between gap-3 rounded-[1.25rem] px-5 focus-visible:ring-2 focus-visible:outline-none [&::-webkit-details-marker]:hidden">
          문서 목차
          <ChevronDown
            aria-hidden="true"
            className="text-stone h-5 w-5 shrink-0 transition-transform group-open:rotate-180"
          />
        </summary>
        <ol className="border-hairline-soft grid gap-0.5 border-t p-2">
          {sections.map((section) => (
            <li key={section.id}>
              <a
                href={`#${section.id}`}
                className="text-body text-slate pressable-row hover:text-ink focus-visible:ring-ring block min-h-11 rounded-xl px-3 py-2.5 focus-visible:ring-2 focus-visible:outline-none"
              >
                {section.title}
              </a>
            </li>
          ))}
        </ol>
      </details>
    </nav>
  );
}

function PolicySectionArticle({ section }: { section: PolicySection }) {
  return (
    <section id={section.id} aria-labelledby={`${section.id}-title`} className="scroll-mt-24">
      <article className="surface-group p-5 md:p-7">
        <div className="border-hairline-soft border-b pb-4">
          <h2 id={`${section.id}-title`} className="text-heading text-ink">
            {section.title}
          </h2>
          {section.description ? (
            <p className="text-body text-steel mt-1.5">{section.description}</p>
          ) : null}
        </div>

        {section.blocks && section.blocks.length > 0 ? (
          <div className="divide-hairline-soft divide-y">
            {section.blocks.map((block) => (
              <div key={block.title} className="py-4">
                <h3 className="text-subheading text-ink">{block.title}</h3>
                {block.description ? (
                  <p className="text-body text-steel mt-1.5">{block.description}</p>
                ) : null}
                {block.items && block.items.length > 0 ? (
                  <ul className="mt-3 space-y-2">
                    {block.items.map((item) => (
                      <li key={item} className="text-body text-slate flex gap-3">
                        <span
                          aria-hidden="true"
                          className="bg-accent mt-[0.6rem] h-1.5 w-1.5 flex-none rounded-full"
                        />
                        <PolicyItemText item={item} />
                      </li>
                    ))}
                  </ul>
                ) : null}
              </div>
            ))}
          </div>
        ) : null}

        {section.note ? (
          <p className="bg-accent-soft text-accent-soft-foreground text-body mt-4 rounded-2xl p-4">
            {section.note}
          </p>
        ) : null}
      </article>
    </section>
  );
}

function PolicyItemText({ item }: { item: string }) {
  const match = item.match(/[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}/iu);
  if (!match || match.index === undefined) return <span>{item}</span>;

  const email = match[0];
  const before = item.slice(0, match.index);
  const after = item.slice(match.index + email.length);

  return (
    <span>
      {before}
      <a
        href={`mailto:${email}`}
        className="text-ink hover:text-accent-soft-foreground focus-visible:ring-ring rounded-sm font-semibold underline underline-offset-4 focus-visible:ring-2 focus-visible:outline-none"
      >
        {email}
      </a>
      {after}
    </span>
  );
}

export function OrderedSteps({
  id = "account-deletion-steps",
  title,
  steps
}: {
  id?: string;
  title: string;
  steps: readonly Highlight[];
}) {
  return (
    <section id={id} aria-labelledby={`${id}-title`} className="mb-5 scroll-mt-24">
      <div className="surface-group p-5 md:p-7">
        <h2 id={`${id}-title`} className="text-heading text-ink">
          {title}
        </h2>
        <ol className="mt-4 grid gap-2 md:grid-cols-3">
          {steps.map((step, index) => (
            <li key={step.title} className="bg-surface rounded-2xl p-4">
              <span className="bg-accent text-accent-foreground inline-flex h-8 w-8 items-center justify-center rounded-full text-sm font-semibold">
                {index + 1}
              </span>
              <h3 className="text-subheading text-ink mt-3">{step.title}</h3>
              <p className="text-body text-steel mt-1">{step.description}</p>
            </li>
          ))}
        </ol>
      </div>
    </section>
  );
}

export function EmailRequestCard({
  id = "email-request",
  title,
  description,
  email,
  subject,
  requiredItems,
  response
}: {
  id?: string;
  title: string;
  description: string;
  email: string;
  subject: string;
  requiredItems: readonly string[];
  response: string;
}) {
  const body = [
    "다대유 계정 및 개인정보 삭제를 요청합니다.",
    "",
    ...requiredItems.map((item) => (item.includes(":") ? item : `${item}: `))
  ].join("\n");
  const href = `mailto:${email}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`;

  return (
    <section id={id} aria-labelledby={`${id}-title`} className="mb-3 scroll-mt-24">
      <div className="surface-group p-5 md:p-7">
        <div className="flex flex-col gap-4 md:flex-row md:items-start md:justify-between">
          <div>
            <h2 id={`${id}-title`} className="text-heading text-ink">
              {title}
            </h2>
            <p className="text-body text-steel mt-1.5">{description}</p>
            <a
              href={href}
              className="text-ink hover:text-accent-soft-foreground focus-visible:ring-ring mt-2 inline-flex rounded-sm text-sm font-semibold underline underline-offset-4 focus-visible:ring-2 focus-visible:outline-none"
            >
              {email}
            </a>
          </div>
          <a
            href={href}
            aria-label="다대유 계정 삭제 요청 이메일 작성"
            className="bg-accent text-accent-foreground hover:bg-accent-hover active:bg-accent-pressed pressable focus-visible:ring-ring inline-flex h-12 shrink-0 items-center justify-center gap-2 rounded-2xl px-5 text-[0.9375rem] font-semibold focus-visible:ring-2 focus-visible:ring-offset-2 focus-visible:outline-none"
          >
            <Mail aria-hidden="true" className="h-4 w-4" />
            이메일로 요청
          </a>
        </div>

        <div className="mt-5 grid gap-2 md:grid-cols-[minmax(0,1fr)_minmax(0,1fr)]">
          <div className="bg-surface rounded-2xl p-4">
            <h3 className="text-subheading text-ink">메일에 포함할 내용</h3>
            <ul className="mt-3 space-y-2">
              {requiredItems.map((item) => (
                <li key={item} className="text-body text-slate flex gap-3">
                  <span
                    aria-hidden="true"
                    className="bg-accent mt-[0.6rem] h-1.5 w-1.5 flex-none rounded-full"
                  />
                  <span>{item}</span>
                </li>
              ))}
            </ul>
          </div>
          <div className="bg-accent-soft rounded-2xl p-4">
            <h3 className="text-subheading text-accent-soft-foreground">처리 안내</h3>
            <p className="text-body text-accent-soft-foreground mt-1.5">{response}</p>
          </div>
        </div>
      </div>
    </section>
  );
}

export function ItemListSection({
  id,
  title,
  items,
  accent = false
}: {
  id: string;
  title: string;
  items: readonly string[];
  accent?: boolean;
}) {
  return (
    <section id={id} aria-labelledby={`${id}-title`} className="scroll-mt-24">
      <article
        className={cn("p-5 md:p-7", accent ? "bg-accent-soft rounded-[1.25rem]" : "surface-group")}
      >
        <h2 id={`${id}-title`} className="text-heading text-ink">
          {title}
        </h2>
        <ul className="mt-4 space-y-3">
          {items.map((item) => (
            <li key={item} className="text-body text-slate flex gap-3">
              <span
                aria-hidden="true"
                className={cn("mt-[0.6rem] h-1.5 w-1.5 flex-none rounded-full", "bg-accent")}
              />
              <span>{item}</span>
            </li>
          ))}
        </ul>
      </article>
    </section>
  );
}
