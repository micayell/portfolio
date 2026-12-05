# 데이터 모델 및 ERD (Data Model & ERD)

이 프로젝트는 전통적인 관계형 데이터베이스(RDBMS) 대신 **노션(Notion)을 콘텐츠 원본 저장소(Headless CMS)**로 사용하고, **AI 검색을 위한 벡터 데이터베이스(Upstash Vector)**를 보조 저장소로 결합한 구조를 취하고 있습니다.

아래 도식은 실제 코드(`src/features/common/lib/notion.ts`, `src/features/projects/types/project.ts`, `src/features/rag/types.ts`)를 기준으로 데이터 간의 관계를 정리한 것입니다.

---

## 1. 전체 데이터 구조 도식 (ERD)

```mermaid
erDiagram
    %% 1. 프로젝트 도메인 (Notion Database)
    PROJECT ||--|| PROJECT_OVERVIEW : "1:1 요약 정보"
    PROJECT ||--o{ PROJECT_BLOCK : "1:N 상세 본문 블록"
    PROJECT ||--o{ VECTOR_CHUNK : "1:N RAG 청킹"

    PROJECT {
        string id PK "URL Slug 또는 Notion Page ID"
        string pageId "Notion Page ID"
        string lastEditedTime "최종 수정 시각"
        string title "프로젝트명"
        string description "한 줄 요약"
        string[] tags "기술 스택 태그 목록"
        string thumbnailUrl "썸네일 이미지 경로"
        string githubUrl "GitHub 저장소 URL"
        string demoUrl "배포 데모 URL"
        string figmaUrl "Figma 디자인 URL"
        string award "수상 내역"
    }

    PROJECT_OVERVIEW {
        string goal "프로젝트 목표"
        string background "기획 배경"
        string role "담당 역할"
        string period "진행 기간"
        string members "참여 인원"
    }

    PROJECT_BLOCK {
        string id PK "Notion Block ID"
        string type "heading, paragraph, list, table, image 등"
        number depth "들여쓰기 깊이"
        json content "리치 텍스트 및 하위 블록"
    }

    %% 2. 이력서 도메인 (Notion Single Page)
    RESUME ||--o{ WORK_EXPERIENCE : "실무 경력"
    RESUME ||--o{ EXPERIENCE : "대외활동 및 경험"
    RESUME ||--o{ EDUCATION : "학력"
    RESUME ||--o{ AWARD : "수상 내역"
    RESUME ||--o{ CERTIFICATE : "자격증"
    RESUME ||--o{ RESUME_SKILL : "분야별 기술 스택"
    RESUME ||--o{ VECTOR_CHUNK : "1:N RAG 청킹"

    RESUME {
        string id PK "NOTION_PORTFOLIO_PAGE_ID"
        string profileImageUrl "프로필 이미지 프록시 경로"
    }

    WORK_EXPERIENCE {
        string category "경력 (고정)"
        string title "회사 및 직무명"
        string period "재직 기간"
        json desc "세부 업무 및 성과 (depth 포함 배열)"
    }

    EXPERIENCE {
        string category "활동 분류"
        string title "활동명"
        string period "활동 기간"
        json desc "상세 활동 내용 (depth 포함 배열)"
    }

    EDUCATION {
        string school "학교 및 교육 기관명"
        string period "재학 및 수료 기간"
        json desc "전공 및 상세 내용 (depth 포함 배열)"
    }

    AWARD {
        string title "수상명"
        string date "수상 일자"
        string org "주관 기관"
    }

    CERTIFICATE {
        string title "자격증명"
        string date "취득 일자"
        string org "발급 기관"
    }

    RESUME_SKILL {
        string category "분야 (Programming, BE, FE, DB 등)"
        string[] skills "보유 기술 목록"
    }

    %% 3. AI 검색 도메인 (Upstash Vector)
    VECTOR_CHUNK {
        string id PK "고유 청크 ID (예: project-platepay-sec-0)"
        string data "임베딩 대상 원문 텍스트 (최대 900자)"
        string sourceType "profile, project, skills, workExperience 등"
        string title "출처 표시 제목"
        string section "본문 소제목 또는 카테고리"
        string projectId "연결된 프로젝트 Slug (선택)"
        string routeTarget "클릭 시 이동할 내부 라우트 경로"
        string lastEditedTime "원본 수정 시각"
    }
```

---

## 2. 도메인별 역할 설명 (비개발자용 요약 포함)

### A. 프로젝트 도메인 (Notion Database)
- **어디에 저장되나요?**: 노션의 프로젝트 데이터베이스(표 형태)에서 각 행(Row)이 하나의 프로젝트가 됩니다.
- **어떻게 쓰이나요?**:
  - 목록 화면(`/projects`)에서는 제목, 요약, 기간, 수상 여부, 썸네일 등 가벼운 정보만 읽어 3D 갤러리를 빠르게 띄웁니다.
  - 개별 프로젝트(`/projects/[id]`)를 열 때 해당 페이지 내부의 상세 본문 블록(트러블슈팅, 기능 설명, 표, 이미지)을 계층 구조 그대로 렌더링합니다.

### B. 이력서 도메인 (Notion Page)
- **어디에 저장되나요?**: 노션의 단일 포트폴리오 페이지에 일반 문서처럼 작성되어 있습니다.
- **어떻게 쓰이나요?**:
  - 커스텀 파서가 제목(`Heading 1~3`)을 기준으로 학력, 실무 경력, 대외활동, 수상, 자격증, 기술 스택 섹션을 자동 분류합니다.
  - 목록 하위의 세부 설명들은 들여쓰기 깊이(`depth`)를 유지한 채 타임라인 UI(`/resume`)와 기술 스택 페이지(`/skills`)로 변환됩니다.

### C. AI 검색 도메인 (Upstash Vector)
- **왜 별도 저장소가 필요한가요?**: 노션 문서는 사람이 읽기 좋게 정리되어 있지만, AI가 수십 페이지 중 질문과 관련된 문장만 순간적으로 찾아내기에는 적합하지 않습니다.
- **어떻게 쓰이나요?**:
  - `/api/rag/sync`가 실행되면 프로필, 이력서, 프로젝트 개요, 프로젝트 상세 본문을 검색하기 좋은 크기(최대 900자, 앞뒤 120자 겹침)의 `VECTOR_CHUNK`로 분할해 Upstash Vector에 저장합니다.
  - Upstash Vector가 각 문장을 의미 벡터(`openai/text-embedding-3-small`)로 자동 변환해 두며, 사용자가 질문할 때 가장 관련도 높은 청크와 이동 경로(`routeTarget`)를 즉시 반환합니다.
  - 노션에서 삭제되거나 줄어든 항목은 동기화 시 기존 ID 목록과 비교해 오래된 청크를 자동으로 정리하므로, AI가 과거의 삭제된 정보를 답변하지 않도록 관리됩니다.
