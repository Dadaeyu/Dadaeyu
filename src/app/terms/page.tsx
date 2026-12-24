import type { Metadata } from "next";
import { LegalPageShell } from "@/components/legal/LegalPageShell";
import { termsPolicy } from "@/lib/legal/policyContent";

export const metadata: Metadata = {
  title: "이용약관",
  description: termsPolicy.description
};

export default function TermsPage() {
  return (
    <LegalPageShell
      eyebrow={termsPolicy.eyebrow}
      title={termsPolicy.title}
      description={termsPolicy.description}
      effectiveDate={termsPolicy.effectiveDate}
      highlights={termsPolicy.highlights}
      sections={termsPolicy.sections}
    />
  );
}
