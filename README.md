# Interactive 3D & RAG Portfolio

개발자 김창주의 인터랙티브 웹 포트폴리오입니다.
방문자가 긴 문서를 처음부터 끝까지 읽지 않아도, **3D 갤러리로 프로젝트를 둘러보고**, **AI 어시스턴트에게 궁금한 점을 바로 질문하며**, **노션(Notion)으로 실시간 관리되는 최신 이력**을 확인할 수 있도록 설계했습니다.

- **배포 사이트**: [https://gukkaebi-portfolio.vercel.app](https://gukkaebi-portfolio.vercel.app/)

---

## 한눈에 보는 프로젝트 특징

비개발자(채용 담당자, 기획자 등)도 직관적으로 이해할 수 있도록 핵심 기능을 정리했습니다.

| 영역 | 사용자가 경험하는 가치 | 적용된 핵심 기술 |
| :--- | :--- | :--- |
| **AI 포트폴리오 비서** | "어떤 프로젝트에서 문제를 해결했나요?"처럼 자연스럽게 질문하면, 관련 내용만 찾아 출처와 함께 답변하고 해당 페이지로 바로 안내합니다. | Upstash Vector(의미·키워드 검색), Groq LLM, 커스텀 RAG 파이프라인 |
| **3D 프로젝트 갤러리** | 미술관 전시처럼 프로젝트 액자를 좌우로 넘기며 둘러보고, 클릭하면 부드러운 팝업(모달)으로 상세 내용을 확인할 수 있습니다. | React Three Fiber(Three.js), `@use-gesture/react` |
| **노션 기반 자동 관리** | 개발 코드를 수정하지 않고 노션에 이력이나 프로젝트를 작성·수정하면 웹사이트와 AI 검색 데이터가 자동으로 최신화됩니다. | Notion API, Next.js ISR, GitHub Actions 자동 동기화 |
| **방문자 경로 분석** | 방문자가 자기소개, 이력서, 기술 스택, 개별 프로젝트 중 어디에 관심이 많은지 페이지 주소 단위로 정확히 파악할 수 있습니다. | Next.js App Router, Intercepting Routes, Vercel Analytics |

---

## 설계 방향 (Architecture Overview)

이 프로젝트는 단순히 화면을 예쁘게 만드는 것을 넘어, **유지보수하기 쉬운 구조**, **안정적인 데이터 운영**, **검증 가능한 문제 해결**에 초점을 맞추었습니다.

1. **도메인 중심 폴더 구조 (Feature-Sliced Design)**
   - 화면과 기능을 `about`, `resume`, `skills`, `projects`, `chat`, `rag` 등 역할별로 분리(`src/features/`)하여, 기능을 수정하거나 추가할 때 다른 영역에 미치는 영향을 최소화했습니다.
2. **검색 증강 생성(RAG) 기반 AI 어시스턴트**
   - 포트폴리오 전체 내용을 매번 AI에게 통째로 보내는 대신, 노션의 프로젝트 본문(트러블슈팅, 아키텍처 등)과 이력서를 의미 단위로 나누어 **벡터 데이터베이스(Upstash Vector)**에 저장합니다.
   - 질문이 들어오면 가장 관련도 높은 문서 조각만 검색해 답변을 생성하므로 응답 정확도가 높고, 답변 하단에 **근거 출처 배지**와 **해당 페이지 이동 버튼**을 함께 제공합니다.
3. **모달 UX와 URL 추적을 동시에 만족하는 라우팅**
   - 소개(`/`), 이력(`/resume`), 기술(`/skills`), 프로젝트(`/projects`), 개별 프로젝트(`/projects/[id]`)를 독립된 웹 주소로 분리했습니다.
   - 갤러리에서 프로젝트를 클릭할 때는 페이지가 끊기지 않고 모달 창이 열리면서도 브라우저 주소는 `/projects/[id]`로 변경되어, 링크 공유와 방문자 분석(Vercel Analytics)이 모두 정상 동작합니다.
4. **운영 자동화 (No-Code 업데이트 & CI 동기화)**
   - 노션 문서를 웹사이트의 데이터베이스처럼 활용(Headless CMS)합니다.
   - 코드 배포가 완료되거나 매일 정해진 시각(새벽 4시)이 되면 GitHub Actions가 자동으로 `/api/rag/sync`를 호출해 AI 검색 데이터를 최신 노션 내용과 맞춥니다.

---

## 기술 스택 (Tech Stack)

| 구분 | 사용 기술 | 선정 이유 |
| :--- | :--- | :--- |
| **프레임워크** | Next.js 16.5 (App Router), React 19, TypeScript | 페이지별 정적 캐싱(ISR), 모달 라우팅, 최신 보안 패치 적용 |
| **스타일링** | Tailwind CSS v4, Framer Motion, Headless UI | 일관된 다크/라이트 테마 및 반응형 화면 구현 |
| **3D 그래픽** | React Three Fiber, Three.js, Drei | 웹 브라우저에서 부드럽게 동작하는 3D 갤러리 구성 |
| **AI / 검색(RAG)** | Upstash Vector (`openai/text-embedding-3-small`), Groq API (`openai/gpt-oss-120b`) | 별도 서버 관리 없는 벡터 검색과 빠른 AI 응답 속도 확보 |
| **콘텐츠 관리** | Notion API (자체 블록 파서 & 이미지 프록시) | 노션 문서 편집만으로 포트폴리오와 이력서 실시간 갱신 |
| **운영 / 분석** | Vercel Analytics, Speed Insights, GitHub Actions | 무료 플랜 기준 경로별 방문자 분석 및 RAG 자동 동기화 |

---

## 상세 문서 안내

각 주제별 상세 설명과 면접용 기술 정리 문서는 `docs/` 폴더에서 확인할 수 있습니다.

- [**FEATURES.md**](docs/FEATURES.md) : 사용자 관점에서 정리한 핵심 기능과 동작 흐름
- [**TECH.md**](docs/TECH.md) : 기술 선택 배경, 아키텍처 설계 원칙, 데이터·자동화 파이프라인 설명
- [**ERD.md**](docs/ERD.md) : Notion 데이터 모델과 RAG 벡터 인덱스 구조 도식
- [**TROUBLESHOOTING.md**](docs/TROUBLESHOOTING.md) : 개발·운영 중 마주친 6가지 핵심 문제와 수치 기반 해결 과정

---

## 로컬 실행 방법 (Getting Started)

1. **저장소 클론 및 패키지 설치**
   ```bash
   git clone https://github.com/micayell/portfolio.git
   cd portfolio
   npm install
   ```

2. **환경 변수 설정 (`.env` 또는 `.env.local`)**
   ```env
   # Notion (콘텐츠 관리)
   NOTION_API_KEY=your_notion_api_key
   NOTION_DATABASE_ID=your_database_id
   NOTION_PORTFOLIO_PAGE_ID=your_portfolio_page_id

   # AI 어시스턴트 (Groq + Upstash Vector)
   GROQ_API_KEY=your_groq_api_key
   UPSTASH_VECTOR_REST_URL=your_upstash_vector_url
   UPSTASH_VECTOR_REST_TOKEN=your_upstash_vector_token
   RAG_SYNC_SECRET=your_random_secret_string
   ```

3. **개발 서버 실행 및 최초 RAG 동기화**
   ```bash
   npm run dev
   ```
   서버 실행 후 아래 요청을 한 번 보내 노션 데이터를 벡터 데이터베이스에 적재합니다.
   ```bash
   curl -X POST http://localhost:3000/api/rag/sync \
     -H "Authorization: Bearer <RAG_SYNC_SECRET>"
   ```
   이후 브라우저에서 `http://localhost:3000`에 접속하면 모든 기능을 확인할 수 있습니다.
