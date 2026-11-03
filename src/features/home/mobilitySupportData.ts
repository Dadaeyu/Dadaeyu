/**
 * 대전 교통약자 이동지원(사랑나눔콜) 안내.
 *
 * 출처: 대전교통약자이동지원센터 공식 홈페이지 https://www.djcall.or.kr/
 *  - 이용대상 및 서류접수(/information.php), 접수방법(/information3.php), 첫 화면 연락처
 * 확인일: 2026-11-03. 번호·기준을 바꿀 때는 공식 페이지에서 다시 확인하고 확인일을 갱신한다.
 * 공식 페이지에서 확인되지 않은 내용(요금, 동반자 탑승 등)은 적지 않는다.
 */
export const MOBILITY_SUPPORT_SERVICE = {
  name: "사랑나눔콜",
  operator: "대전교통약자이동지원센터",
  phone: "1588-1668",
  phoneHref: "tel:15881668",
  url: "https://www.djcall.or.kr/",
  sourceLabel: "대전교통약자이동지원센터 홈페이지",
  checkedAt: "2026-11-03"
} as const;

export const MOBILITY_SUPPORT_ELIGIBILITY = [
  "보행상 장애가 심한 장애인",
  "65세 이상 휠체어 이용자 중 장기요양 1~3등급인 분",
  "대전에 주민등록된 임산부(임신 중이거나 출산 후 6개월 미만)",
  "대중교통 이용이 어려운 일시적 휠체어 이용자(진단서 필요)"
] as const;

export type MobilitySupportBookingItem = {
  label: string;
  value: string;
  href?: string;
  ariaLabel?: string;
};

export const MOBILITY_SUPPORT_BOOKING: readonly MobilitySupportBookingItem[] = [
  {
    label: "전화 접수",
    value: "1588-1668 또는 042-612-1010",
    href: "tel:15881668",
    ariaLabel: "차량 접수 1588-1668로 전화하기"
  },
  {
    label: "인터넷·앱",
    value: "공식 홈페이지 인터넷 접수 또는 ‘대전교통약자이동지원센터’ 앱"
  },
  { label: "접수 시간", value: "24시간 가능, 단 매일 02시~03시는 접수가 안 돼요" },
  {
    label: "회원 가입 문의",
    value: "042-612-1050",
    href: "tel:0426121050",
    ariaLabel: "회원 가입 문의 042-612-1050으로 전화하기"
  }
];
