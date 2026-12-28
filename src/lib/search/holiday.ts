import { supabase } from "@/lib/supabase";

/** 오늘(KST)이 공휴일인지 tb_holiday 로 확인한다. 조회에 실패하면 평일·주말 기준만 적용한다. */
export async function isKstHoliday(now: Date): Promise<boolean> {
  const ymd = new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Seoul" })
    .format(now)
    .replaceAll("-", "");
  const { data, error } = await supabase
    .from("tb_holiday")
    .select("locdate")
    .eq("locdate", ymd)
    .eq("isholiday", "Y")
    .limit(1);
  if (error) console.warn("[holiday] 공휴일 조회 실패:", error.message);
  return Boolean(data?.length);
}
