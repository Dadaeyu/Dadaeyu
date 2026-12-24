import type { Metadata } from "next";
import { Suspense } from "react";
import { createClient } from "@supabase/supabase-js";
import Course from "@/components/screens/Course";
import { getSiteUrl } from "@/lib/siteUrl";
import { getPublicSupabaseConfig, getServerSupabaseConfig } from "@/lib/supabase/config";
import { T } from "@/lib/supabase/tables";

function getReadClient() {
  const serverCfg = getServerSupabaseConfig();
  const cfg = serverCfg.isConfigured ? serverCfg : getPublicSupabaseConfig();
  if (!cfg.isConfigured) return null;
  return createClient(cfg.url, cfg.key, {
    auth: { persistSession: false, autoRefreshToken: false }
  });
}

export async function generateMetadata({
  params
}: {
  params: Promise<{ id: string }>;
}): Promise<Metadata> {
  const { id } = await params;
  const courseId = Number(id);
  const siteUrl = getSiteUrl();
  const canonicalUrl = `${siteUrl}/course/${encodeURIComponent(id)}`;

  const supabase = getReadClient();
  if (!supabase || !Number.isInteger(courseId) || courseId <= 0) {
    return {
      title: "대전 무장애 여행 코스",
      alternates: { canonical: canonicalUrl }
    };
  }

  const { data: course } = await supabase
    .from(T.course)
    .select("course_nm,open_yn,delete_yn")
    .eq("course_id", courseId)
    .eq("open_yn", "Y")
    .or("delete_yn.is.null,delete_yn.eq.N")
    .maybeSingle();

  if (!course?.course_nm) {
    return {
      title: "대전 무장애 여행 코스",
      alternates: { canonical: canonicalUrl }
    };
  }

  const title = `${String(course.course_nm).trim()} · 대전 무장애 코스`;
  const description = `${String(course.course_nm).trim()} 일정을 다대유에서 확인하고, 휠체어·유모차 이동 정보와 지도를 한눈에 살펴보세요.`;

  return {
    title,
    description,
    alternates: { canonical: canonicalUrl },
    openGraph: {
      type: "article",
      url: canonicalUrl,
      title: `${title} | 다대유`,
      description
    }
  };
}

export default function Page() {
  return (
    <Suspense fallback={null}>
      <Course />
    </Suspense>
  );
}
