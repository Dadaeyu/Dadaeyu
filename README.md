<div align="center">

<img src="./public/dadaeyu-app-icon.png" alt="다대유 로고" width="84" height="84" />

# 다대유 (Dadaeyu)

**누구나 편하게 다녀오는 대전 무장애 여행 가이드**
휠체어·유모차 이용자부터 시각·청각 장애인과 어르신까지, 대전 곳곳의 출입구·화장실·충전기·동선을 미리 확인하고 여행할 수 있는 웹·앱 서비스입니다.

<p>
  <a href="https://dadaeyu.vercel.app"><strong>🌐 다대유 바로 써보기</strong></a>
  ·
  <a href="#다유-ai-챗봇">다유 챗봇</a>
  ·
  <a href="#신호등-지도--비상편의-안전망">지도 & 안전망</a>
  ·
  <a href="#ai-맞춤-코스-추천">AI 코스</a>
  ·
  <a href="#접근성-설정--모바일-앱">화면 설정</a>
  ·
  <a href="#개발-정보">개발 정보</a>
</p>

<p>
  <img src="https://img.shields.io/badge/Next.js-16.2-000000?style=flat-square&logo=nextdotjs&logoColor=white" alt="Next.js 16.2" />
  <img src="https://img.shields.io/badge/React-19-149ECA?style=flat-square&logo=react&logoColor=white" alt="React 19" />
  <img src="https://img.shields.io/badge/TypeScript-5-3178C6?style=flat-square&logo=typescript&logoColor=white" alt="TypeScript 5" />
  <img src="https://img.shields.io/badge/Supabase-Postgres_%2B_pgvector-3ECF8E?style=flat-square&logo=supabase&logoColor=white" alt="Supabase" />
  <img src="https://img.shields.io/badge/PWA_%26_Android_TWA-Ready-00B48A?style=flat-square" alt="PWA & Android TWA" />
</p>

<br />

<img src="./docs/images/home-desktop.png" alt="다대유 메인 홈 화면" width="100%" />

<sub>실시간 대전 날씨 · 통합 검색 · 내 이동 조건 선택 · 사랑나눔콜(1588-1668) 바로 연결</sub>

</div>

---

## 왜 만들었나요?

지도 앱에 **"장애인 편의시설 있음"**이라고 적혀 있어도, 막상 도착하면 입구 턱이 높거나 경사로가 너무 가파라 못 들어가는 일이 잦습니다. 전동휠체어 충전기도 평일 오후 6시가 지나면 관공서 문이 닫혀 못 쓰기 일쑤고요.

**다대유**는 이런 헛걸음을 줄이기 위해 만들었습니다. 공공 무장애 정보에 대전 실시간 날씨, 충전기·화장실 운영시간, 다녀온 사람들의 현장 제보를 한곳에 모아 출발 전에 갈 만한 곳인지 바로 확인할 수 있게 합니다.

---

## 다유 AI 챗봇

<table>
  <tr>
    <td width="38%" align="center">
      <img src="./docs/images/demo-mobile-chat.gif" alt="다유 AI 챗봇 실시간 대화 및 음성 설정 데모" width="270" />
      <br />
      <sub>홈 → 다유 챗봇 → 실시간 답변 · 음성 설정</sub>
    </td>
    <td width="62%" valign="middle">
      <h3>말로 물어보면 찾아주는 대전 여행 친구</h3>
      <p>검색어를 어렵게 고를 필요 없이, 평소 말하듯 편하게 물어보세요.</p>
      <blockquote>
        "비 오는데 휠체어로 갈 실내 코스 짜줘"<br />
        "성심당 유모차로 가기 편한 지점이 어디야?"
      </blockquote>
      <ul>
        <li><strong>대전 무장애 · 빵집 데이터 답변</strong>: 대전 관광지 편의시설과 성심당 등 지역 빵집 정보를 바탕으로 추천합니다.</li>
        <li><strong>없는 정보는 지어내지 않음</strong>: 확인되지 않은 편의시설은 추측해 말하지 않고 솔직하게 안내해 헛걸음을 막습니다.</li>
        <li><strong>음성 입력 · 읽어주기 · 핸즈프리 대화</strong>: 타자가 불편할 때는 말로 묻고 귀로 바로 들을 수 있습니다.</li>
      </ul>
    </td>
  </tr>
</table>

---

## 신호등 지도 & 비상·편의 안전망

<div align="center">
  <img src="./docs/images/demo-map.gif" alt="신호등 무장애 지도와 비상·편의 안전망 동작 데모" width="100%" />
  <br />
  <sub>신호등 지도 켜기 → 비상·편의 안전망 열기 → 지금 이용 가능한 충전기만 보기</sub>
</div>

<br />

<table>
  <tr>
    <td width="50%" valign="top">
      <strong>🚦 신호등 무장애 지도</strong>
      <p>
        내 이동 조건(계단 없는 이동, 시각·청각 지원, 유모차·영유아, 장애인 화장실)을 고르면 지도 핀이 <strong>초록(일치) · 노랑(확인 필요) · 회색(미확인)</strong>으로 바뀝니다. 운영시간, 정기 휴무, 카카오맵 길찾기도 함께 확인할 수 있습니다.
      </p>
    </td>
    <td width="50%" valign="top">
      <strong>🛡️ 비상·편의 안전망</strong>
      <p>
        지금 보고 있는 지도 주변의 <strong>전동휠체어 급속충전기</strong>(주말·야간 이용 가능 여부 자동 판정), <strong>개방 장애인 화장실</strong>, 병원·약국·안내소를 거리순으로 찾습니다. <strong>응급 119</strong>와 <strong>사랑나눔콜(1588-1668)</strong>도 바로 전화할 수 있습니다.
      </p>
    </td>
  </tr>
</table>

---

## AI 맞춤 코스 추천

<div align="center">
  <img src="./docs/images/course-recommend.png" alt="AI 맞춤 코스 추천" width="100%" />
</div>

<br />

- **조건에 맞는 하루 일정 자동 완성**: 가고 싶은 대전 구역과 이동 조건, 취향(자연·문화·맛집·빵지순례)을 고르면 최대 5곳으로 무장애 코스를 짜 줍니다.
- **공유 코스 담기 & 내 코스 관리**: 다른 사람이 다녀온 공개 코스를 내 일정에 그대로 담거나, 직접 코스를 만들어 관리할 수 있습니다.

---

## 접근성 설정 & 모바일 앱

<table>
  <tr>
    <td width="64%" align="center" valign="top">
      <img src="./docs/images/demo-accessibility.gif" alt="화면 설정 전환 데모 (라이트 · 다크 · 고대비 · 쉬운 화면)" />
      <br />
      <sub>기본 화면 → 화면 설정 → 다크모드 → 고대비 → 쉬운 화면</sub>
      <br /><br />
      <strong>⚙️ 전 화면 접근성 설정</strong>
      <p align="left">
        어르신·저시력자를 위한 <strong>쉬운 화면</strong>, <strong>음성 읽어주기</strong>, <strong>고대비</strong>, <strong>다크모드</strong>, <strong>글자 크기(100~150%)</strong>를 어느 화면에서나 바로 바꿀 수 있고, 로그인하면 계정에 그대로 저장됩니다.
      </p>
    </td>
    <td width="36%" align="center" valign="top">
      <img src="./docs/images/mobile-home.png" alt="모바일 앱 홈" width="230" />
      <br /><br />
      <strong>📱 모바일 앱 & 커뮤니티</strong>
      <p align="left">
        PWA와 Android 앱(TWA)으로 한 손 조작에 맞춰 쓸 수 있고, 실시간 대전 날씨 안내와 방문자 현장 제보·후기 게시판을 제공합니다.
      </p>
    </td>
  </tr>
</table>

---

## 개발 정보

<details>
<summary><strong>동작 구조 · 기술 스택 · 참고 문서 펼쳐보기</strong></summary>

<br />

```mermaid
flowchart LR
  User["웹 / PWA / Android TWA"] --> Next["Next.js 16 App Router"]

  subgraph Core["서비스 API"]
    Next --> Home["홈 추천 · 대전 날씨"]
    Next --> Map["무장애 지도 · 충전기/화장실/병원"]
    Next --> Course["AI 코스 추천 · 코스 관리"]
    Next --> Chat["다유 챗봇 RAG · TTS"]
  end

  subgraph Data["데이터 및 외부 API"]
    Home --> SB[("Supabase<br/>Postgres + Auth + pgvector")]
    Map --> SB
    Map --> Kakao["Kakao Maps & Local API"]
    Course --> SB
    Course --> DS["DeepSeek API"]
    Chat --> SB
    Chat --> DS
    Chat --> TTS["Google Cloud TTS"]
    Home --> Public["한국관광공사 TourAPI<br/>기상청 초단기실황 · 대전 공공데이터"]
  end
```

| 구분                  | 기술                                                              |
| --------------------- | ----------------------------------------------------------------- |
| **프론트엔드**        | Next.js 16.2, React 19, TypeScript 5, Tailwind CSS 4              |
| **백엔드 · DB**       | Supabase (PostgreSQL, Auth, Storage, `pgvector`)                  |
| **AI · 음성**         | DeepSeek (`deepseek-flash`), OpenAI Embeddings, Google Cloud TTS  |
| **지도 · 공공데이터** | Kakao Maps & Local API, TourAPI, 기상청 단기예보, 대전 공공데이터 |
| **품질 · 배포**       | `node:test` (500+ 테스트), Vercel Cron, Android TWA               |

- [프로젝트 파일 구조](./docs/PROJECT_FILES.md) · [챗봇 RAG 정리](./docs/chatbot-rag-progress.md) · [AI 코스 정리](./docs/ai-course-recommend-progress.md) · [Android 릴리스 안내](./docs/android-release.md)

</details>
