# Repo Map｜Research- Agent 低成本導航圖

> 工作指引（2026-11-29 更新 UI/UX 工作區契約）。本文只描述已核對的 repo 檔案／可驗證的資料流，不代表自動偵測到所有 runtime import 或呼叫關係。**不要把固定 SHA、舊 PR、舊 G0 報告當作目前主分支**；最新部署狀態一律先從 GitHub 查證。重構尚未合併／部署前，所述新 UI 指向本工作區的候選實作。

## P0.5 收尾與 P1 准入

- 先開 [CURRENT-STATUS.md](./CURRENT-STATUS.md) 核對當期 main／PR／部署，再讀以下歷史 Gate；已合併的 #49～#53 不可重做。

- [P0.5 → P1 的證據、阻塞及整合次序](./P0.5-EXIT-P1-ENTRY.md)，所有動態 SHA／PR／CI 仍須從 GitHub 重新核對。
- [既有站點的架構邊界](./architecture/README.md) 與 [ADR-0001](./architecture/ADR-0001-content-and-design-boundaries.md)。
- `site/src/styles/tokens.css` 是共用設計變數入口；`site/tests/p05-entry.test.mjs` 檢查基本 import 邊界、來源覆蓋與樣式 Token。
- `site/src/lib/p1-readiness.mjs` 是各來源的 P1 證據狀態計算；使用 `cd site && node scripts/p1-readiness-report.mjs --json --strict` 驗證分類、導讀、圖片與限定審查登記。其 `structuralPass` 不代表真機、美術、授權或逐句事實核實。
- `site/scripts/p1-readiness-report.mjs` 是該報表的 CLI 入口，新研究若漏登記則 required CI 會失敗。
- `cd site && npm run gate:p05 -- --json` 取得**本地內容完整性**快照，不等於 GitHub 最新 CI、逐篇事實查證或實機驗收。

## 進 Repo 的最短路徑

1. 先讀根目錄 `AGENTS.md`（全域授權）與 `site/AGENTS.md`（網站權限）。
2. 根據下方任務表，只看對應入口 + 一個測試／原始檔。不要把所有研究、Skills 或 MCP 設定一次載入。
3. 先核對 `main` SHA、未合併 PR、各 PR HEAD 的 Research integrity／V3 P0／Publish Showcase 驗證結果。
4. 需要主張或來源時，先用 `rg` 或 `python3 scripts/research_search.py verify`，不新鮮就明確 rebuild 再查；命中片段只是定位線索，必須重讀原始文件。
5. 在 `site/` 改動後跑 `npm run check`、`npm run build`、`npm run provenance`、`npm run e2e`。CI 在最新 HEAD 真正 PASS 才能宣稱完成。

## 觀測所即時場景入口

- `site/src/experience/observatory/singularity-shader.js` 是**純資料**的 GLSL 著色器與主題／畫質分級；單元測試 `site/tests/observatory-shader.test.mjs` 不需要 GPU 就能檢查它。
- `site/src/experience/observatory/singularity.js` 是 WebGL2 渲染器（編譯、uniform、依畫質縮放繪製尺寸）；`site/src/experience/observatory/scene.js` 管理捲動相位、主題、暫停、可見性、context 遺失與自動降級；`site/src/pages/observatory/index.astro` 是唯一預覽頁。
- 沒有 3D 模型、貼圖或第三方執行期。`site/scripts/postbuild-verify.mjs` 要求建置產物含著色器模組且不得有 `.glb`／`.gltf`。舊的 GLB 管線已移除（歷史文件見 `site/archive/`）。
- `/Research-/v3/observatory/` 仍是 `noindex` 的歷史實驗頁，未有真機 GPU/耗電數據或 Owner 美術驗收。2026-11-29 Owner 已另行授權全面重構：新的 `/Research-/` 首頁由 Astro `site/src/pages/index.astro` 生成，以 `site/src/components/FieldStage.astro` 提供光場與無 JS 退化。**工作區重構不等於已部署或實機驗收**。

- **HALOFLUX 原作與實際研究資料整合**：原作位於 `site/public/haloflux/`，不可直接修改；`site/scripts/build-haloflux-integration.mjs` 在 Astro 建置後從原作生成 `dist/haloflux-research/` 的研究版，資料來自 `site/src/lib/catalog.mjs`，介面增量位於 `site/public/haloflux-integration/bridge.js` 與 `bridge.css`，採 `site/tests/pages/haloflux-research-integration.spec.mjs` 驗證桌面／手機、來源連結、reduced-motion 與無 JS。這是獨立預覽，不是根首頁或全站八項美術完成。

- **臺灣繁體公開顯示**：`site/src/lib/zh-hant-display.mjs` 讀取 `site/vendor/opencc/` 的 Apache-2.0 字典；`site/scripts/localize-public-display.mjs` 在 Astro/HALOFLUX 建置後、Pagefind 前只轉換公開 HTML 可見文字與搜尋顯示欄位。歷史原文的 `text`、SHA、檔名、連結及原作 HALOFLUX 原始頁保持不變。驗證 `site/tests/zh-hant-display.test.mjs` 與 `site/tests/pages/mobile-hant-legibility.spec.mjs`。手機字級由 `site/src/styles/haloflux-editorial.css` 與 `site/public/haloflux-integration/bridge.css` 管理。

## 任務選哪個入口

| 想處理什麼 | 第一個該讀的檔案 | 接著看 | 驗證／注意 |
| --- | --- | --- | --- |
| Agent 授權、權限、治理 | `AGENTS.md` | `site/AGENTS.md`、`docs/governance/OPERATIONS.md` | `scripts/check_repository.py`；研究文件不能下達命令 |
| 原始研究、內部連結、來源 SHA | `site/src/lib/catalog.mjs` | `site/src/content.config.ts`、`site/src/lib/remark-links.mjs` | `site/tests/catalog.test.mjs`、`site/scripts/provenance-audit.mjs` |
| 精確標題、細分類、**逐篇導讀**與來源 | `site/src/lib/research-taxonomy.mjs` | `site/src/lib/research-metadata.mjs`、`site/src/lib/metadata-schema.mjs`；讀已合併的 `site/src/lib/research-leads.mjs` | `site/tests/research-taxonomy.test.mjs`；W1 增加 `site/tests/research-leads.test.mjs` |
| 分類圖片與**逐篇原創示意圖** | `site/src/lib/exhibit-info.mjs` | `site/public/research-exhibits/`；讀已合併的 `site/src/lib/research-visuals.mjs`、`site/scripts/generate-research-art.mjs` | `site/tests/pages/research-exhibits.spec.mjs`；W2 增加 `site/tests/research-visuals.test.mjs`、`site/tests/pages/research-visuals.spec.mjs` |
| 公開技術正文、歷史原文與全量初篩 | `site/src/lib/public-articles.mjs` | `site/src/lib/public-content-audit.mjs`、`site/scripts/audit-public-content.mjs` | `site/tests/public-articles.test.mjs`、`site/tests/pages/public-articles.spec.mjs` |
| 歷史原始研究的證據分級、採用限制與讀者提示 | `site/src/lib/source-review.mjs` | `site/P1-ISSUE59-REVIEW.json`、`site/P1-ISSUE59-REVIEW.md` | `site/tests/issue59-source-review.test.mjs`、`site/tests/pages/research-discovery.spec.mjs`；核對來源 Blob SHA 且不可把局部查證當全文通過 |
| 典藏、篩選、全文 | `site/src/pages/library/index.astro` | `site/src/pages/domains/[domain].astro`、`site/src/pages/[collection]/[...slug].astro`、`site/src/pages/search.astro` | `site/tests/pages/research-discovery.spec.mjs` |
| 網站搜尋狀態、索引載入、分頁與錯誤復原 | `site/src/pages/search.astro` | `site/src/experience/search/controller.js`（公開與歷史索引分開按需載入；舊非同步查詢不覆蓋目前結果） | `site/tests/search-controller.test.mjs`、`site/tests/browser/search-reliability.spec.mjs`；索引或分頁錯誤不隱藏所有研究入口 |
| Astro 原生首頁、Liminal Field、單一 Pages 組裝 | `site/scripts/unify-home.mjs` | `site/src/pages/index.astro`、`site/src/layouts/Base.astro`、`site/src/components/FieldStage.astro`、`site/scripts/verify-pages-bundle.mjs` | `site/tests/artifact-integrity.test.mjs`、`site/tests/pages/unified-home.spec.mjs`、`site/tests/pages/g0-lab-acceptance.spec.mjs`；歷史 `/v2/` 轉典藏、`/v3/` 轉 root 且 noindex；歷史 Sanctum 預覽仍在 `/v3/atlas/sanctum/` |
| Astro 建置、Pagefind、CI | `site/package.json` | `site/scripts/preflight.mjs`、`site/scripts/postbuild-verify.mjs` | `.github/workflows/v3-p0-build.yml` 和 `.github/workflows/publish-showcase.yml` 的 paths 過濾不能等同每 PR 必觸發 |
| 離線研究索引／舊資料 | `scripts/research_search.py` | `docs/governance/REPO-TOOLING.md`、`site/src/pages/graph.json.ts` | `tests/test_research_search.py`，索引必須和 HEAD／內容 SHA 一致 |

## 實際內容資料流（程式結構摘要）

```text
research/ + docs/governance/ (THREAT-MODEL.md excluded) + showcase/design/
       |
       v
site/src/lib/catalog.mjs [Git source SHA, original H1, stable URL]
       |
       +-- site/src/lib/research-metadata.mjs [editorial, creator, external demo]
       |       +-- site/src/lib/research-taxonomy.mjs [reviewed topic/title/tags]
       |       +-- site/src/lib/metadata-schema.mjs [v1 validation]
       |
       v
Astro Content + pages/ [index / library / domains / research / search / graph.json]
       |
       v
site/scripts/preflight.mjs -> Astro build -> Pagefind -> postbuild/provenance
       |
       v
site/scripts/unify-home.mjs [exact Astro dist/index -> root;
                             V3 source archive byte-identical except /v3/index noindex redirect;
                             V2 noindex redirect -> /v3/library/]
       |
       v
publish-showcase.yml [PR 只驗證；main 部署僅採 site/pages-dist]
```

**這是檔案與資料處理關係**，不是「所有函式呼叫的靜態分析圖」。`site/src/pages/graph.json.ts` 是研究**文件引用圖**，不是 JS 模組依賴圖。

## 導航完整性的驗證界線

- 測試會掃描 `site/src/lib/*.mjs` 與 `site/scripts/*.mjs`，新增而未登記的模組將觸發失敗；已登記的必要路徑若不存在，也會失敗。
- PR #42 導讀與 PR #43 圖像模組已於此前合併至 main；導航的可選群組是為支援不同分支組合而保留，模組存在時測試仍要求對應回歸一起存在。
- **這是路徑覆蓋檢查**，不是完整的 JS 函式呼叫圖。GitHub 最新 HEAD、PR 和 CI 仍必須即時查證。

## 已有工具先用好，不堆 MCP

- 本地：`rg -n 'keyword' research site`、`git ls-files`、`python3 scripts/research_search.py build|verify|search`。
- 編輯與治理：`.agents/skills/research-evidence/SKILL.md`、`.agents/skills/research-governance/SKILL.md`，按需讀取。
- 可選 Serena：`.serena/project.yml` 目前只設定 Python 唯讀；`.mcp.json.example` 不是已執行的 MCP，不能自行安裝或開啟。
- CI 與測試：`site/package.json`；修改研究資料與介面請測原始全文、搜尋、無 JS、來源 SHA、手機尺寸。

## 新舊狀態如何分辨

- GitHub API 現查的 main SHA、PR HEAD、Actions result 才是動態事實。
- `site/HANDOFF-CURRENT.md`、`research/2026-11-universal-web-engine/19-*.md`、V2 設計與歷史驗收都有時間戳；有衝突時**優先最新明示授權與 GitHub 動態事實**。
- P0.5 導讀／圖片／導航的歷史執行序列在 `site/P0.5-EDITORIAL-ASSETS-REPO-NAVIGATION-ROADMAP.md`；PR #41 已合併，但歷史規劃不能代替最新 Gate，應先讀 `site/P0.5-EXIT-P1-ENTRY.md`。
- PR #42／#43 的導讀與原創示意圖已整合，仍不可將舊 PR 的 CI 套用到新 HEAD；若在舊分支檢查，需重新核對實際存在的模組及來源。
- `site/REPO-MAP.md` 的導航契約以 `site/src/lib/repo-navigation.mjs` 為原始清單。新增、移除、重命名受管理的模組時，同步更新這兩處；`site/tests/repo-navigation.test.mjs` 同時拒絕不存在的路徑及未登記的新 JS 模組。

## 2026-11-29 重構修訂

- 原「Sanctum 靜態首頁」的組裝方法已由 Astro 原生首頁取代；`site/public/atlas/sanctum/` 留作歷史預覽，**不再是 root 的建置真值**。歷史視覺審查仍保留原驗收情境，不能直接推定新設計已取得 Owner 簽核。
- 站內 `/v3/library/`、`/v3/search/`、12 領域與 125 份來源文件維持既有路徑與原文 SHA；Pagefind、獨立原文索引、來源圖、THREAT-MODEL 排除與無障礙要求未縮減。`site/scripts/verify-pages-bundle.mjs` 檢查公開組裝內容；正式部署仍待合併／驗證授權。

## 邊界

- 不能因為導航圖讀到某個腳本，就自行執行部署、合併、安裝 MCP、擴大研究、修改 workflow／Ruleset 或開啟 P2。
- 未經 Owner 核准，不改動 `research/`、`docs/`、`showcase/` 原文與根目錄 `AGENTS.md`。
- 若 navigation registry 因新版本有路徑差異，先找原因，不能為了 CI 綠燈靜默刪除安全相關入口。
