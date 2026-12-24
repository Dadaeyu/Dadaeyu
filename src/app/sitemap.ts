import type { MetadataRoute } from "next";
import { createClient } from "@supabase/supabase-js";
import { getSiteUrl } from "@/lib/siteUrl";
import { getPublicSupabaseConfig, getServerSupabaseConfig } from "@/lib/supabase/config";

export const revalidate = 3600;

type SitemapPlaceRow = {
  contentid: string | number;
  modifiedtime?: string | null;
};

function parseTourModifiedTime(raw: string | null | undefined): Date | undefined {
  if (!raw) return undefined;
  const digits = raw.replace(/\D/gu, "");
  if (digits.length >= 8) {
    const y = Number(digits.slice(0, 4));
    const m = Number(digits.slice(4, 6)) - 1;
    const d = Number(digits.slice(6, 8));
    const parsed = new Date(Date.UTC(y, m, d));
    if (!Number.isNaN(parsed.getTime())) return parsed;
  }
  const iso = new Date(raw);
  return Number.isNaN(iso.getTime()) ? undefined : iso;
}

async function fetchActivePlaceEntries(siteUrl: string): Promise<MetadataRoute.Sitemap> {
  const serverCfg = getServerSupabaseConfig();
  const cfg = serverCfg.isConfigured ? serverCfg : getPublicSupabaseConfig();
  if (!cfg.isConfigured) return [];

  try {
    const supabase = createClient(cfg.url, cfg.key, {
      auth: { persistSession: false, autoRefreshToken: false }
    });
    const { data, error } = await supabase
      .from("tb_place")
      .select("contentid,modifiedtime")
      .eq("use_yn", "Y")
      .or("delete_yn.is.null,delete_yn.eq.N")
      .not("title", "is", null)
      .order("modifiedtime", { ascending: false, nullsFirst: false })
      .limit(1000);

    if (error || !Array.isArray(data)) return [];

    return (data as SitemapPlaceRow[]).map((row) => ({
      url: `${siteUrl}/place/${encodeURIComponent(String(row.contentid))}`,
      lastModified: parseTourModifiedTime(row.modifiedtime),
      changeFrequency: "weekly" as const,
      priority: 0.7
    }));
  } catch {
    return [];
  }
}

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const siteUrl = getSiteUrl();
  const now = new Date();

  const staticRoutes: MetadataRoute.Sitemap = [
    { url: `${siteUrl}/`, lastModified: now, changeFrequency: "daily", priority: 1.0 },
    { url: `${siteUrl}/map`, lastModified: now, changeFrequency: "daily", priority: 0.9 },
    { url: `${siteUrl}/course`, lastModified: now, changeFrequency: "daily", priority: 0.85 },
    { url: `${siteUrl}/community`, lastModified: now, changeFrequency: "daily", priority: 0.8 },
    {
      url: `${siteUrl}/guide/chargers`,
      lastModified: now,
      changeFrequency: "weekly",
      priority: 0.9
    },
    {
      url: `${siteUrl}/guide/seongsimdang`,
      lastModified: now,
      changeFrequency: "weekly",
      priority: 0.9
    },
    { url: `${siteUrl}/terms`, lastModified: now, changeFrequency: "monthly", priority: 0.4 },
    { url: `${siteUrl}/privacy`, lastModified: now, changeFrequency: "monthly", priority: 0.4 },
    {
      url: `${siteUrl}/account-deletion`,
      lastModified: now,
      changeFrequency: "monthly",
      priority: 0.3
    }
  ];

  const placeRoutes = await fetchActivePlaceEntries(siteUrl);
  return [...staticRoutes, ...placeRoutes];
}
