# 🚀 agy-status-line

> A slim, ultra-responsive 2-line terminal status bar plugin redesigned for **Antigravity CLI v1.5.20**, engineered by **Tiny** ([tiny-flowlab.com](https://tiny-flowlab.com)). Displays real-time 5-hour & weekly remaining quotas with dual reset countdowns, execution mode (`Auto` / `Plan` / `Accept-Edits`), billing plan, authoritative `transcript.jsonl` token & cache hit rate metrics, and live context utilization in a split-justified ANSI dashboard.

<div align="center">

[![Author: Tiny](https://img.shields.io/badge/Author-Tiny-00f0ff?style=for-the-badge&logo=visual-studio-code)](https://tiny-flowlab.com)
[![Website: tiny-flowlab.com](https://img.shields.io/badge/Website-tiny--flowlab.com-10b981?style=for-the-badge&logo=google-chrome)](https://tiny-flowlab.com)
[![Antigravity: Plugin](https://img.shields.io/badge/Antigravity-Plugin-8b5cf6?style=for-the-badge&logo=terminal)](https://github.com/antigravity)
[![Version](https://img.shields.io/badge/Version-0.7.0-3b82f6?style=for-the-badge)](https://github.com/tiny-flowlab/agy-statusline-custom)
[![License: MIT](https://img.shields.io/badge/License-MIT-f59e0b?style=for-the-badge)](LICENSE)

</div>

---

## 🌐 Language Navigation
* 🇺🇸 **[English Documentation](#-english-documentation)** *(default below)*
* 🇰🇷 **[한국어 설명서](#-한국어-설명서)** *(expandable at bottom)*

---

<div id="english-documentation"></div>

# 🇺🇸 English Documentation

## ✨ Features

- **Slim 2-Line Responsive Dashboard** — Cleanly split across Wide (`>=132` cols), Medium (`95–131` cols), and Narrow (`<95` cols) layouts with zero line overflow.
- **Ground-Truth 5h & Weekly Remaining Quotas + Dual Resets** — Reads `data.quota` directly from Antigravity CLI `v1.5.20` `stdin` (`gemini-5h` / `gemini-weekly` / `3p-*`) and shows independent warning colors (`>=50%` green, `<50%` amber, `<20%` red) plus both reset countdowns (`4h 15m`, `2d 18h`).
- **Execution Mode & Plan Visibility** — Displays live `cycle_mode` (`[Auto]`, `[Plan]`, `[Accept-Edits]`, `[Default]`), `agent_state` (`⚡ Working`, `🔧 Tool`, `💤 Idle`, etc.), sandbox mode (`🔓 Native` / `🛡️ Sandbox`), and always-visible plan tier (`[Google AI Pro]`).
- **Authoritative Token & Cache Hit Rate (`transcript.jsonl`)** — Scans `transcript.jsonl` in a single pass to sum session uncached `In`, `In(cache)`, `Out`, and exact cache hit rate (`Hit % = cache_read / (in_uncached + cache_read) * 100`) without double-counting.
- **Accurate Current Prompt Context (`Context`)** — Uses the latest prompt step size (`lastContextTokens`, with `context_window.used_percentage` fallback) instead of cumulative session totals, complete with the `⚠️ >200k!` long-context alert and bottom-right CLI version (`v1.5.20`).
- **Diagnostics Doctor Tool (`doctor.js`) & 4 ANSI Themes** — Interactive health checker plus `aurora` (default), `cyberpunk`, `classic`, and `minimal` themes.

---

## 📸 Terminal Preview

```text
🔧 Tool [Accept-Edits] [Google AI Pro] 🔓 Native | 🤖 Orchestrator (Neon)      ● Remain: 79.6%(5h, 4h 15m) / 11.1%(w, 2d 18h)
📥 In:1.3M | ⚡ In(cache):7.2M (Hit 84.8%) | 📤 Out:113.4k                     🧠 Context: 235.8k/1M (22.5%) ⚠️ >200k! | v1.5.20
```

> [!NOTE]
> ANSI escape codes render this with independent quota colors and theme styling inside your active terminal. The preview above is plain text.

---

## 📋 Requirements & Antigravity CLI Installation

- **Node.js** `>=18.0.0`
- **Antigravity CLI** installed globally

### ⚙️ Installing Antigravity CLI
If you do not have **Antigravity CLI** installed yet, set it up using either of the methods below:

#### Method A: NPM Registry (Recommended)
```bash
npm install -g antigravity-cli
```

#### Method B: From Official Source
```bash
git clone https://github.com/antigravity/cli.git
cd cli
npm install -g .
```

---

## 🚀 Installation & Integration

### 1. Clone this Plugin Repository
```bash
git clone https://github.com/tiny-flowlab/agy-statusline-custom.git
cd agy-statusline-custom
```

### 2. Run the Portable Installer
```bash
node install.js
```
> [!TIP]
> The installer automatically scans for your Antigravity config directory (`~/.gemini/antigravity-cli` or `~/.gemini/antigravity`), makes a safe backup (`settings.json.bak`), and dynamically registers `status_line.js` under the `statusLine` hook.

### 3. Run the Doctor Diagnostics (Highly Recommended)
Ensure everything is correctly configured, files have proper write permissions, and terminal coloring is active:
```bash
node doctor.js
```

### 4. Run a New Session
Boot your Antigravity agent. The gorgeous 2-line status bar will display seamlessly at the bottom of your terminal during each thinking/execution step!

---

## 🎨 Aesthetic Themes

Customize your visual experience by exporting the `AGY_STATUS_THEME` environment variable in your shell profile (`~/.bashrc`, `~/.zshrc`):

```bash
export AGY_STATUS_THEME=cyberpunk
```

| Theme | HSL Colors | Vibe / Look |
| :--- | :--- | :--- |
| **`aurora`** *(Default)* | Purple / Cyan / Emerald | Sleek DeepMind brand identity, premium gradient |
| **`cyberpunk`** | Neon Pink / Ice Blue / Neon Yellow | High-contrast synthwave aesthetic |
| **`classic`** | Purple / Sky Blue / Green | Vintage hacker terminal |
| **`minimal`** | White / Cool Gray / Dark Gray | Zero-distraction, monochrome layout |

---

## ⚕️ Diagnostics & Self-Healing

The package comes equipped with an advanced health tool, **`doctor.js`**, and internal self-healing protocols:
- **Node.js & OS Validation**: Audits system versions and environment conditions.
- **Settings Path Scrutiny**: Verifies target path resolutions for absolute status scripts.
- **Permission Check**: Executes non-blocking read/write checks on database/state JSON configurations.
- **Double-Counting Protection**: De-duplicates context footprint updates using unique cryptographic step signatures.
- **Legacy State Realignment**: Auto-resets mathematically corrupt logs or output-heavy anomalous values.

Run diagnostics manually at any time:
```bash
node doctor.js
```

---

## 📊 v1.5.20 Metrics & Cache Hit Rate

| Metric | Formula / Data Source | Behavior |
| :--- | :--- | :--- |
| **Remain % (5h / w)** | `data.quota[bucket].remaining_fraction * 100` | Independently colored (`>=50%` green, `<50%` amber, `<20%` red) with dual reset timers |
| **In / In(cache) / Out** | Single-pass sum over `transcript.jsonl` model steps | Authoritative session totals (`stdin` fallback if transcript missing) |
| **Hit %** | `cache_read / (in_uncached + cache_read) * 100` | Placed next to `In(cache)` (`>=70%` green, `>=30%` amber, `<30%` red) |
| **Context** | Latest prompt `input + cache_read + cache_creation` | Shows actual prompt occupancy vs. window size + `⚠️ >200k!` warning |

---

## 🔧 Advanced Configuration

### Run Headless or Disable Colors
```bash
NO_COLOR=1 node status_line.js < stdin.log
```

### Enable Debug Mode
```bash
DEBUG=1 node status_line.js < stdin.log
```
*Outputs detailed runtime errors and stream-parsing details directly to `stderr`.*

---

## 📁 File Structure

```
agy-status-line/
├── status_line.js              # Core status renderer (Entry point)
├── install.js                  # Automated backup & hook injector
├── doctor.js                   # Interactive health examiner
├── plugin.json                 # Plugin meta specs (Author: Tiny)
├── session_state.example.json  # Reference schema for states
├── LICENSE                     # MIT License
├── README.md                   # This bilingual manual
├── .gitignore
├── lib/                        # Modular core status line helper libraries
│   ├── activity.js             # Telemetry parsing & process activity
│   ├── calibration.js          # Sliding log sync & calibration
│   ├── model_config.js         # Pricing structures & model rate limits
│   ├── quota.js                # Language server async fetch daemon
│   ├── render_status.js        # Split responsive layout engine
│   ├── render_utils.js         # ANSI formatting & value truncators
│   ├── state.js                # Pristine configurations & safe atomic writes
│   └── themes.js               # CLI theme mapping & emojis
├── commands/
│   ├── status.md               # Slash command integration
│   └── refresh.md              # Cache refreshing instruction command
└── skills/
    ├── status_line_plugin/
    │   └── SKILL.md            # Actionable status line skill for CLI context
    └── status-line-refresh/
        ├── SKILL.md            # Utility cache invalidation skill
        └── scripts/
            └── refresh.js      # Status bar cache busting execution script
```

---

## 🔄 Cache Management & Forced Synchronization

The plugin operates on an active 30-second background cache to ensure zero latency impact on standard CLI outputs. If you ever wish to manually flush the session caches and trigger an immediate live query from the server, run the refresh script:

```bash
node skills/status-line-refresh/scripts/refresh.js
```

You can also use the `/sync` slash command or trigger the `status-line-refresh` skill inside your active agent sessions to calibrate sliding baseline percentages.

---

## 📝 Changelog

### v0.7.0 (Antigravity CLI v1.5.20 Revamp)
- **Slim 2-Line Dashboard for `agy v1.5.20`** — Redesigned around native `stdin` telemetry (`data.quota`, `cycle_mode`, `agent_state`) and `transcript.jsonl` step logs, supporting Wide (`>=132`), Medium (`95–131`), and Narrow (`<95`) widths cleanly.
- **Execution Mode & Always-Visible Plan Tier** — Added live `cycle_mode` badges (`Auto`, `Plan`, `Accept-Edits`, `Default`) and ensured `plan_tier` remains visible even when `AGY_CLI_HIDE_ACCOUNT_INFO=1` is set.
- **Ground-Truth Quotas & Dual Reset Countdowns** — Displays exact 5h and weekly remaining percentages with independent per-bucket warning colors and both reset timers (filtering out unused `1970-01-01` epoch resets).
- **Cleaned Up & Fixed Legacy Defects**:
  - Removed dead Line-1 metrics (`Subagents`, `Tasks`, `Art`, `Progress`) that always rendered `0` on modern CLI sessions, and eliminated per-render `ps` process-scanning overhead.
  - Removed inaccurate 1M-token linear quota interpolation and hardcoded virtual `$` API cost estimation (which mismatched newer models such as `Orchestrator (Neon)` and were redundant on flat-rate plans).
  - Fixed context window calculation to track actual current prompt size instead of cumulative session tokens, and fixed cache token double-counting via single-pass `transcript.jsonl` aggregation.
  - Added Cache Hit Rate (`Hit %`) right beside `In(cache)`, renamed `Ctx` to `Context`, and moved CLI version (`v1.5.20`) to the bottom-right corner.

### v0.5.0
- **Codebase Modularization & Refactoring** — Extracted and decoupled the monolithic `status_line.js` into clean, domain-specific helper modules under the `lib/` directory, improving maintainability, error-handling boundaries, and robustness.
- **Language Server Quota Syncing (`GetUserStatus`)** — Upgraded backend quota syncing from high-latency remote HTTP endpoints to the high-performance local Antigravity Language Server API (`GetUserStatus`). This removes OAuth file dependencies, reduces latency, and enhances connection robustness.
- **Dynamic Model Configuration Mapping** — Automatically maps multiple model variants (e.g. `flash`, `pro`, `sonnet`, `opus`, `gpt`) to their respective quota limits directly from LS.
- **Advanced CLI Arguments** — Integrated CLI flags (`--version` / `-v`, `--help` / `-h`) and direct commands (`--fetch-quota <model> [project] [session]`) for independent execution and manual caching.
- **Security & Warning Badges** — Adds an explicit `🛡️ Sandbox` or `🔓 Native` security indicator, active sync indicators (`●` / `○`), and a high-priority context warning badge (`⚠️ >200k!`) when exceeding critical token boundaries.
- **Account Info Hiding** — Supports the `AGY_CLI_HIDE_ACCOUNT_INFO` environment setting to automatically conceal sensitive plan/account tier details in shared screens or demos.

### v0.4.0
- **Ground-Truth Server Quota Syncing (Preview / Experimental)** — Connects directly to the Google Cloud/API backend on `agy` session launch, fetching the actual usage statistics and ground-truth remaining quota/reset timing for perfect alignment. *(Preview/Test Feature)*
- **Real-time Live Quota Tracking** — Integrates dynamic rate-limit estimations based on 5-hour rolling token consumption and 1-minute RPM/TPM thresholds.
- **Quota Reset Countdown** — Tracks ground-truth `resetTime` provided by the API and renders remaining time dynamically on the status bar (e.g. `Reset: Xh Ym`).
- **Collapsible Bilingual Layout** — Revamped README to be English base with a collapsible Korean documentation block to improve readability.
- **Improved Script Integrity Diagnostics** — Upgraded `doctor.js` to run robust integrity and permission checks.

### v0.3.0
- Active subagent telemetry parsing conversation transcripts.
- Real-time `task.md` progress checklist percentage calculations.
- Context utilization dial showing total input/output vs context limits.
- Sliding 5-hour window cost tracking database with session auto-resets.

---

## 👤 Credits & Support
- **Author**: **Tiny**
- **Website**: [tiny-flowlab.com](https://tiny-flowlab.com)
- **License**: Released under the [MIT License](LICENSE).

---

<details>
<summary>🇰🇷 <b>한국어 설명서 (Click to expand Korean version)</b></summary>
<br>

<div id="한국어-설명서"></div>

# 🇰🇷 한국어 설명서

## ✨ 주요 기능

- **슬림 2줄 반응형 대시보드** — 터미널 너비(Wide `>=132`, Medium `95–131`, Narrow `<95`)에 맞춰 줄 넘침 없이 깔끔하게 양끝 정렬(Split-Justified)로 렌더링합니다.
- **실시간 5시간 / 주간 잔여 쿼터 & 듀얼 리셋 카운트다운** — Antigravity CLI `v1.5.20` `stdin`의 `data.quota` 실수치를 그대로 읽어 5h·주간 잔여 비율을 각각의 위험도 색상(`>=50%` 초록, `<50%` 주황, `<20%` 빨강)으로 표시하고 두 리셋 남은 시간을 모두 보여줍니다.
- **실행 모드(`cycle_mode`) 및 플랜명 상시 표시** — `[Auto]`, `[Plan]`, `[Accept-Edits]`, `[Default]` 모드와 에이전트 상태(`⚡ Working`, `🔧 Tool`, `💤 Idle` 등), 샌드박스(`🔓 Native` / `🛡️ Sandbox`), 플랜명(`[Google AI Pro]`)을 항상 표시합니다.
- **`transcript.jsonl` 기반 정확한 토큰 & 캐시 히트율** — 단일 패스로 `transcript.jsonl`의 실제 모델 호출 스텝을 합산하여 `In`(비캐시), `In(cache)` + 캐시 적중률(`Hit %`), `Out`을 중복 가산 없이 정확하게 출력합니다.
- **정확한 현재 프롬프트 컨텍스트 (`Context`)** — 세션 누적치가 아닌 최신 프롬프트 점유량을 기준으로 `Context` 사용량을 계산하며, `⚠️ >200k!` 경고 배지와 우측 하단 CLI 버전(`v1.5.20`)을 함께 표시합니다.
- **환경 자가 진단(`doctor.js`) & 4가지 디자인 테마** — `aurora`(기본값), `cyberpunk`, `classic`, `minimal`을 지원합니다.

---

## 📸 터미널 화면 예시

```text
🔧 Tool [Accept-Edits] [Google AI Pro] 🔓 Native | 🤖 Orchestrator (Neon)      ● Remain: 79.6%(5h, 4h 15m) / 11.1%(w, 2d 18h)
📥 In:1.3M | ⚡ In(cache):7.2M (Hit 84.8%) | 📤 Out:113.4k                     🧠 Context: 235.8k/1M (22.5%) ⚠️ >200k! | v1.5.20
```

> [!NOTE]
> 실제 터미널 환경에서는 5h/주간 잔여량별 개별 경고 색상과 테마 컬러가 적용됩니다. 위 예시는 일반 텍스트 표현입니다.

---

## 📋 요구 사양 및 Antigravity CLI 설치 방법

- **Node.js** `>=18.0.0`
- **Antigravity CLI** 글로벌 설치

### ⚙️ Antigravity CLI 설치 가이드
플러그인을 연동하려면 시스템에 **Antigravity CLI**가 먼저 설치되어 있어야 합니다. 아래 방법 중 하나를 선택하세요.

#### 방법 A: NPM 패키지 매니저로 설치 (권장)
```bash
npm install -g antigravity-cli
```

#### 방법 B: 소스코드 복제 후 로컬 설치
```bash
git clone https://github.com/antigravity/cli.git
cd cli
npm install -g .
```

---

## 🚀 플러그인 설치 및 연동

### 1. 플러그인 저장소 복제
```bash
git clone https://github.com/tiny-flowlab/agy-statusline-custom.git
cd agy-statusline-custom
```

### 2. 자동 설치 프로그램 실행
```bash
node install.js
```
> [!TIP]
> 설치 프로그램이 `~/.gemini/antigravity-cli` 혹은 `~/.gemini/antigravity` 내의 `settings.json` 파일을 자동으로 찾아 원본을 백업(`settings.json.bak`)한 뒤 플러그인 연결 설정을 안전하게 주입합니다.

### 3. 환경 진단 도구 실행 (강력 추천)
설치 직후 또는 문제가 의심될 경우, 자가 진단을 수행하여 문제 요소를 원클릭으로 검증할 수 있습니다:
```bash
node doctor.js
```

### 4. 새로운 세션 실행
`agy` 에이전트 세션을 구동해 보세요. 매 단계마다 터미널 하단에 깔끔하게 정돈된 2줄 상태바가 바로 표시됩니다!

---

## 🎨 스타일 테마 설정

터미널 프로필 파일(`~/.bashrc`, `~/.zshrc`)에 `AGY_STATUS_THEME` 환경 변수를 추가하여 원하는 감성으로 상태바를 커스터마이징하세요:

```bash
export AGY_STATUS_THEME=cyberpunk
```

| 테마명 | 적용 색상 구성 | 디자인 무드 |
| :--- | :--- | :--- |
| **`aurora`** *(기본값)* | 보라 / 청록 / 에메랄드 | DeepMind 브랜드 감성의 미려하고 화려한 프리미엄 그라데이션 |
| **`cyberpunk`** | 네온 핑크 / 아이스 블루 / 형광 황색 | 고대비 신스웨이브 및 사이버펑크 룩 |
| **`classic`** | 보라 / 스카이 블루 / 녹색 | 차분하고 정갈한 빈티지 해커 터미널 스타일 |
| **`minimal`** | 흰색 / 쿨 그레이 / 다크 그레이 | 텍스트 집중에 방해되지 않는 깔끔한 모노크롬 |

---

## ⚕️ 환경 자가 진단 및 예외 보정

본 플러그인은 완벽한 안정성을 추구하며, 자가 진단 툴인 **`doctor.js`** 와 함께 다음과 같은 안전장치가 내장되어 있습니다:
- **실시간 Node.js & OS 진단**: 안정적인 동작을 보장하는 실행 엔진 검사.
- **상태 파일 권한 체크**: 세션 상태(`session_state.json`)의 읽기/쓰기 차단 요소를 실시간 감증.
- **중복 방지 메커니즘**: 에이전트의 스텝별 고유 시그니처를 검증하여 토큰 및 비용이 중복 집계되는 것을 완벽히 방지합니다.
- **오염 방지 자가 보정**: 데이터에 비정상적이거나 무한 루프로 인한 극단적인 수치가 기록될 경우 플러그인이 이를 인지하여 안전하게 보정 및 초기화합니다.

진단 도구는 터미널에 언제든 아래와 같이 타이핑하여 즉시 실행할 수 있습니다:
```bash
node doctor.js
```

---

## 📊 v1.5.20 지표 및 캐시 적중률 산출 기준

| 지표 | 산출 방식 / 데이터 출처 | 동작 설명 |
| :--- | :--- | :--- |
| **Remain % (5h / w)** | `data.quota[bucket].remaining_fraction * 100` | 5h·주간 잔여 비율에 개별 경고 색상 적용 및 양쪽 리셋 카운트다운 표시 |
| **In / In(cache) / Out** | `transcript.jsonl` 모델 스텝 단일 패스 합산 | 중복 가산 없는 정확한 세션 누적 토큰(트랜스크립트 미존재 시 `stdin` 폴백) |
| **Hit %** | `cache_read / (in_uncached + cache_read) * 100` | `In(cache)` 바로 옆에 표시(`>=70%` 초록, `>=30%` 주황, `<30%` 빨강) |
| **Context** | 최신 프롬프트 스텝 `input + cache_read + cache_creation` | 실제 현재 프롬프트 점유율 및 `⚠️ >200k!` 경고 표시 |

---

## 🔧 고급 환경 변수

### 컬러 출력 끄기
```bash
NO_COLOR=1 node status_line.js < stdin.log
```

### 디버그 출력 활성화
```bash
DEBUG=1 node status_line.js < stdin.log
```
*런타임 오류 및 스트림 가공 관련 파싱 로그를 표준 에러(`stderr`)로 상세 출력합니다.*

---

## 📁 플러그인 파일 구성

```
agy-status-line/
├── status_line.js              # 상태 바 코어 메인 엔트리 렌더러
├── install.js                  # 연동 주입 및 설정 백업 자동화 스크립트
├── doctor.js                   # 직관적인 대화형 환경 진단 도구
├── plugin.json                 # 플러그인 메타 명세서 (작업자: Tiny)
├── session_state.example.json  # 로컬 상태 데이터 저장소 모형 스키마
├── LICENSE                     # MIT 라이선스
├── README.md                   # 본 이중 언어 매뉴얼 페이지
├── .gitignore
├── lib/                        # 구조적으로 분할된 핵심 헬퍼 모듈 디렉터리
│   ├── activity.js             # OS 태스크 및 서브에이전트 통계 모니터링
│   ├── calibration.js          # 대화 이력 로그 기반 실시간 보정 계산
│   ├── model_config.js         # 모델별 단가 및 TPM/RPM 속도 제한 설정
│   ├── quota.js                # 로컬 언어 서버 백그라운드 비동기 통신
│   ├── render_status.js        # 너비별 화면 분할 레이아웃 조율 빌더
│   ├── render_utils.js         # ANSI 색상 이스케이프 및 단위 축약 헬퍼
│   ├── state.js                # 원자적 세션 상태 병합 및 안전한 파일 입출력
│   └── themes.js               # CLI 시각 테마 색상표 및 에모지 매핑
├── commands/
│   ├── status.md               # /status 슬래시 명령어 통합 정의
│   └── refresh.md              # 캐시 리프레시 명세 가이드 커맨드
└── skills/
    ├── status_line_plugin/
    │   └── SKILL.md            # 에이전트 연동용 status_line_plugin 스킬 파일
    └── status-line-refresh/
        ├── SKILL.md            # 쿼타 캐시 동기화 무효화용 유틸리티 스킬
        └── scripts/
            └── refresh.js      # 수동 캐시 파괴 및 서버 강제 갱신 실행 스크립트
```

---

## 🔄 캐시 관리 및 강제 동기화 정책

본 플러그인은 CLI 명령어 반응 시 지연 시간(Latency)이 발생하는 것을 완전히 원천 방지하기 위해 30초 주기의 비동기 백그라운드 캐시를 유지합니다. 만약 수동으로 캐시 메모리를 리셋하고 즉각 서버로부터 상태 동기화를 진행하고 싶으시다면 다음 명령어를 터미널에 입력하십시오:

```bash
node skills/status-line-refresh/scripts/refresh.js
```

이외에도 세션 실행 도중 `/sync` 슬래시 명령어 또는 `status-line-refresh` 스킬을 작동시켜 최근 5시간 누적 수치와 서버 데이터를 수동 보정하실 수도 있습니다.

---

## 📝 업데이트 내역 (Changelog)

### v0.7.0 (Antigravity CLI v1.5.20 대응 개편)
- **`agy v1.5.20` 맞춤형 슬림 2줄 대시보드** — 최신 CLI가 `stdin`으로 제공하는 `data.quota`, `cycle_mode`, `agent_state` 및 `transcript.jsonl` 토큰 로그를 기준으로 Wide(`>=132`), Medium(`95–131`), Narrow(`<=94`) 레이아웃을 전면 재설계했습니다.
- **실행 모드 배지 및 플랜명 상시 표기** — `[Auto]`, `[Plan]`, `[Accept-Edits]`, `[Default]` 실행 모드를 추가하고, `AGY_CLI_HIDE_ACCOUNT_INFO=1` 환경에서도 플랜명(`[Google AI Pro]`)이 숨겨지지 않고 항상 보이도록 개선했습니다.
- **실서버 5h/주간 잔여량 & 듀얼 리셋 카운트다운** — 5h·주간 잔여 비율에 각각 독립적인 경고 색상을 적용하고, 두 리셋 남은 시간을 함께 표시합니다(미사용 3P 버킷의 `1970-01-01` 더미 리셋은 자동 제외).
- **미사용·오작동 레거시 요소 정리 및 버그 수정**:
  - 최신 CLI에서 항상 `0`만 출력되던 옛 1줄 우측 지표(`Subagents`, `Tasks`, `Art`, `Progress`)와 매 렌더마다 실행되던 `ps` 프로세스 스캔 오버헤드를 제거했습니다.
  - 실제 서버 수치와 어긋나던 임의 1M 토큰 선형 보간과 신형 모델(`Orchestrator (Neon)` 등)과 맞지 않던 하드코딩 가상 `$` 비용 계산을 제거했습니다.
  - 세션 누적 토큰으로 나누던 `Context` 계산 버그를 수정해 실제 최신 프롬프트 점유량을 표시하고, 렌더마다 캐시 토큰이 중복 합산되던 문제를 `transcript.jsonl` 단일 패스 합산으로 해결했습니다.
  - 캐시 히트율(`Hit %`)을 `In(cache)` 바로 옆으로 옮기고, `Ctx`를 `Context`로, CLI 버전(`v1.5.20`)을 우측 하단으로 이동했습니다.

### v0.5.0
- **코드베이스 모듈화 및 리팩토링** — 거대했던 단일 파일 `status_line.js` 구조를 결합도가 낮고 격리성이 뛰어난 도메인별 헬퍼 모듈(`lib/` 디렉터리)로 전면 분할 추출하여, 코드의 유지보수성, 에러 바운더리 보호 능력 및 예외 복원력을 대폭 격상했습니다.
- **로컬 랭귀지 서버 쿼터 동기화 (`GetUserStatus`)** — 기존의 구글 클라우드 원격 API 호출 방식에서 로컬에서 동작하는 고성능 Antigravity Language Server API (`GetUserStatus`) 호출 방식으로 전면 업그레이드했습니다. 이를 통해 로컬 OAuth 인증 파일에 대한 의존도를 배제하여 보안성과 속도, 연동의 견고함을 극대화했습니다.
- **동적 모델 설정 매핑 지원** — `flash`, `pro`, `sonnet`, `opus`, `gpt` 등 다양한 모델 계열에 대하여 언어 서버가 반환하는 세부 설정 데이터를 기반으로 쿼터 한도와 가용성을 자동으로 정밀 파싱하고 일치시킵니다.
- **진보된 CLI 옵션 및 도구 명령어 탑재** — 독립 실행을 위한 CLI 옵션 (`--version` / `-v`, `--help` / `-h`) 및 CLI에서 직접 쿼터 데이터를 조회하고 캐시할 수 있는 `--fetch-quota <model> [project] [session]` 도구 모드를 도입했습니다.
- **보안 및 환경 알림 배지 추가** — 현재 CLI 실행 환경의 샌드박스 여부(`🛡️ Sandbox` 또는 `🔓 Native`)를 실시간 감지하여 표기하고, 활성 동기화 여부 상태(`●` / `○`) 및 토큰 임계값 초과 경고 배지(`⚠️ >200k!`)를 추가했습니다.
- **계정 정보 마스킹 기능** — 화면 공유 또는 데모 환경 시 민감한 플랜 및 계정 정보 노출을 방지하기 위해 `AGY_CLI_HIDE_ACCOUNT_INFO` 환경 설정에 맞춰 세부 요금을 가리고 보호할 수 있는 안전 모드를 도입했습니다.

### v0.4.0
- **로그인 시 실시간 서버 쿼터 동기화 (프리뷰 / 테스트 기능)** — `agy` 세션을 시작할 때 구글 클라우드/API 백엔드 서버로부터 실제 사용 수치 및 ground-truth 리셋 카운트다운을 즉시 조회 및 동기화하여 완벽한 상태를 복원합니다. *(프리뷰 및 테스트 목적으로 실험 지원)*
- **실시간 API 잔여 쿼터 측정** — 최근 5시간 누적 토큰 소비 및 1분당 RPM/TPM 처리 제한 병목에 기반한 실시간 잔여 사용 쿼터 추적 기능 탑재.
- **쿼터 리셋 카운트다운** — API가 제공하는 ground-truth `resetTime`을 파싱하여 상태창에 실시간 리셋 대기 시간 표기 (예: `Reset: Xh Ym`).
- **접이식 다국어 문서 레이아웃 개편** — 영어 문서를 기본 노출하고, 한국어 설명서는 접이식 `<details>` 블록으로 감싸 가독성 향상.
- **환경 자가 검사 도구 고도화** — `doctor.js` 스크립트 무결성 진단 검사 및 정적 권한 감사 기능 강화.

### v0.3.0
- 대화 트랜스크립트 파싱 기반의 가동 서브에이전트 수 실시간 감지 기능.
- `task.md` 할 일 체크리스트 연동 기반의 에이전트 실시간 태스크 완수율(%) 표시.
- 입출력 토큰 비중 및 컨텍스트 상한 대비 실시간 가용량 비율 알림 연동.
- 5시간 슬라이딩 윈도우 기반 누적 요금 추적 및 에이전트 신규 세션 자동 리셋 지원.

---

## 👤 작업자 정보 & 웹사이트
- **작업자 (Developer)**: **Tiny**
- **공식 웹사이트 (Website)**: [tiny-flowlab.com](https://tiny-flowlab.com)
- **라이선스 (License)**: [MIT License](LICENSE)를 준수합니다.

</details>

