# 기술 스택 및 아키텍처 (Tech Stack & Architecture)

이 문서는 포트폴리오에 어떤 기술을 왜 선택했는지, 그리고 각 구성 요소가 어떻게 연결되어 동작하는지를 설명합니다. 기술 용어마다 쉬운 설명을 함께 적어 비개발자와 기술 면접관 모두 흐름을 파악할 수 있도록 구성했습니다.

---

## 1. 핵심 기술 스택

| 영역 | 사용 기술 | 역할 및 선택 이유 |
| :--- | :--- | :--- |
| **웹 프레임워크** | Next.js 16.5 (App Router), React 19, TypeScript | 화면을 미리 생성해 빠르게 보여주면서 일정 주기로 자동 갱신(ISR)할 수 있고, 페이지 라우팅과 서버 API를 한 프로젝트에서 안전하게 관리할 수 있습니다. 최신 보안 패치(16.5.0)를 적용해 의존성 취약점을 제거했습니다. |
| **스타일 & 모션** | Tailwind CSS v4, Framer Motion, Headless UI | 일관된 디자인 시스템, 다크/라이트 테마, 접근성을 갖춘 모바일 메뉴와 전환 애니메이션을 빠르게 구현하기 위해 선택했습니다. |
| **3D 렌더링** | React Three Fiber, Three.js, Drei, `@use-gesture/react` | React 컴포넌트 방식으로 3D 공간을 선언적으로 관리하고, 모바일·PC 공통 드래그 제스처를 구현하기 위해 도입했습니다. |
| **AI & 벡터 검색** | Upstash Vector (`openai/text-embedding-3-small`), Groq API (`openai/gpt-oss-120b`) | Upstash Vector는 서버를 따로 관리하지 않아도 HTTP로 빠르게 의미 기반 검색을 수행할 수 있고, Groq API는 응답 지연 시간이 짧아 실시간 챗봇 경험에 적합합니다. |
| **콘텐츠 저장소** | Notion API (`@notionhq/client`) | 별도 관리자 페이지나 관계형 DB를 구축하지 않고, 노션을 콘텐츠 관리 시스템(Headless CMS)으로 활용해 유지보수 비용을 낮췄습니다. |
| **분석 & 자동화** | Vercel Analytics, Speed Insights, GitHub Actions | 무료 플랜 환경에서 페이지별 방문 흐름과 성능을 측정하고, 배포·일일 스케줄에 맞춰 AI 검색 데이터를 자동 동기화합니다. |

---

## 2. 전체 시스템 데이터 흐름

포트폴리오는 크게 **웹 페이지 렌더링 흐름**과 **AI 어시스턴트(RAG) 흐름** 두 가지로 동작합니다.

```mermaid
flowchart LR
    Notion["Notion (이력서 & 프로젝트 문서)"]

    subgraph Web["웹사이트 서빙 (Next.js ISR + 캐시)"]
        Parser["커스텀 파서 & unstable_cache (notion.ts)"]
        Pages["App Router 페이지 (/, /resume, /skills, /projects)"]
        ImgProxy["이미지 프록시 (/api/notion-image-proxy)"]
    end

    subgraph RAG["AI 어시스턴트 파이프라인 (RAG)"]
        Sync["동기화 API (/api/rag/sync) + GitHub Actions"]
        Chunker["문서 청킹 (chunker.ts)"]
        VectorDB["Upstash Vector (임베딩 & 유사도 검색)"]
        ChatAPI["챗 API (/api/chat) + Groq LLM"]
    end

    User["방문자 브라우저"]
    Analytics["Vercel Analytics (경로별 방문 집계)"]

    Notion --> Parser --> Pages --> User
    Notion --> ImgProxy --> User
    User --> Analytics

    Notion --> Sync --> Chunker --> VectorDB
    User -- "질문 입력" --> ChatAPI
    ChatAPI -- "관련 문서 Top-K 검색" --> VectorDB
    VectorDB -- "검색된 청크 + 출처 메타데이터" --> ChatAPI
    ChatAPI -- "답변 + 출처 배지 + 이동 경로" --> User
```

---

## 3. 핵심 아키텍처 설계 결정

### 3-1. 도메인 중심 구조 (Feature-Sliced Design)
- 코드를 파일 종류별(`components/`, `hooks/`)로 섞지 않고, 비즈니스 기능 단위(`about`, `resume`, `skills`, `projects`, `chat`, `rag`, `common`)로 `src/features/` 하위에 분리했습니다.
- `src/app/`은 라우팅 진입점과 서버 데이터 조립 역할에만 집중하도록 분리해, 페이지가 늘어나도 코드가 복잡해지지 않도록 관리합니다.

### 3-2. 프롬프트 전체 주입에서 벡터 검색 기반 RAG로 전환
- **초기 구조의 한계**: 초기 버전은 사용자가 질문할 때마다 클라이언트 브라우저가 프로젝트·이력서 JSON 전체를 서버로 보내고, 이를 AI 시스템 프롬프트에 통째로 넣는 방식이었습니다. 이 방식은 프로젝트 본문(트러블슈팅, 상세 설계)을 담기 어렵고, 요청 크기 증가 및 클라이언트 데이터 변조 위험이 있었습니다.
- **개선 구조**:
  1. `src/features/rag/chunker.ts`가 노션 프로젝트 본문을 제목(`Heading`) 단위로 쪼개고(최대 900자, 120자 오버랩), 각 조각에 출처와 이동 URL(`routeTarget`)을 메타데이터로 부여합니다.
  2. `src/features/rag/vector-store.ts`가 Upstash Vector에 문서를 업서트하고, 이전 동기화에서 사라진 오래된 조각만 삭제해 무중단으로 인덱스를 유지합니다.
  3. `/api/chat`은 사용자의 질문만 받아 벡터 검색으로 가장 관련 있는 상위 청크(Top-K)만 추출한 뒤 Groq LLM에 전달합니다.
  4. 응답 시 참고한 문서의 출처 배지와 이동 경로(`/projects/<id>`, `/resume?filter=...` 등)를 함께 내려주어, 질문에서 탐색으로 자연스럽게 이어지게 했습니다.

### 3-3. 모달 UX와 방문자 분석을 모두 충족하는 App Router 라우팅
- **기존 구조의 한계**: 모든 탭과 프로젝트 모달을 단일 페이지(`/`)에서 React 상태(`useState`)로만 전환했기 때문에, URL이 항상 `/`로 고정되어 Vercel Analytics에서 방문자가 어느 섹션과 프로젝트를 보았는지 구분할 수 없었습니다.
- **개선 구조**:
  - 섹션별 독립 경로(`/`, `/resume`, `/skills`, `/projects`)를 분리하고 상단 메뉴를 `next/link`로 전환했습니다.
  - 프로젝트 상세 화면에는 Next.js의 **Parallel Route + Intercepting Route (`@modal/(.)projects/[id]`)** 패턴을 적용했습니다.
    - `/projects` 갤러리에서 클릭 시: 배경 화면을 유지한 채 모달이 열리고 URL이 `/projects/[id]`로 변경되어 방문 기록이 정확히 집계됩니다.
    - URL 직접 접속 또는 새로고침 시: 독립된 전체 상세 페이지(`/projects/[id]`)가 렌더링됩니다.
  - 인트로 화면은 `sessionStorage`와 React 19의 `useSyncExternalStore`를 결합해 `/` 최초 진입 시 세션당 1회만 노출되고, 다른 경로로 직접 들어온 방문자는 불필요한 인트로 없이 바로 콘텐츠를 볼 수 있습니다.

### 3-4. 커스텀 Notion 파서와 다층 캐싱 전략
- 외부 렌더링 라이브러리에 의존하지 않고 `src/features/common/lib/notion.ts`에 재귀형 블록 파서를 직접 구현해, 중첩 목록(들여쓰기), 표, 콜아웃, 2단 컬럼 등 노션 문서를 원하는 UI 구조로 정밀하게 제어합니다.
- 서버 단에서 Next.js `unstable_cache`(50분 재검증)와 `retry-after` 기반 지수 백오프 재시도를 적용해, 빌드 시 여러 페이지가 동시에 노션 API를 호출하더라도 안정적으로 데이터를 공유합니다.
- 노션 이미지의 1시간 서명 URL 만료 문제는 `/api/notion-image-proxy`가 요청 시점에 최신 URL을 서버에서 다시 받아 스트리밍하고 브라우저 캐시(`Cache-Control`)를 적용하는 방식으로 해결했습니다.

### 3-5. 운영 자동화 (GitHub Actions RAG 동기화)
- `.github/workflows/rag-sync.yml` 워크플로우를 통해 아래 세 가지 상황에서 RAG 인덱스가 자동 갱신됩니다.
  1. 코드 푸시 후 Vercel 프로덕션 배포가 `success`로 완료된 직후 (`deployment_status`)
  2. 코드 변경 없이 노션만 수정한 경우를 대비한 매일 새벽 4시(KST) 자동 실행 (`schedule`)
  3. 필요 시 GitHub Actions 화면에서 즉시 실행하는 수동 트리거 (`workflow_dispatch`)
