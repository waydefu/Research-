# site/ — THE OBSERVATORY Agent 規範

> **先導航**：[REPO-MAP.md](./REPO-MAP.md) → 只讀任務相關原始碼與測試。現況：[CURRENT-STATUS.md](./CURRENT-STATUS.md)；文件分類：[DOCS-INDEX.md](./DOCS-INDEX.md)；歷史交接：[HANDOFF-CURRENT.md](./HANDOFF-CURRENT.md)。main／PR／CI 務必當場核對 GitHub，不引用過時 SHA 宣稱現況。

## 現況與權限

- **2026-11-29 Owner 最新授權的候選實作：** `/Research-/` 改為 Astro `src/pages/index.astro` 生成的 Liminal Field 原生首頁，與典藏／搜尋／閱讀共享 `Base.astro`。`/Research-/v2/` 僅保留前往 V3 典藏的 `noindex` 相容轉址；`/Research-/v3/` 的 index 僅作 `noindex` root 轉址，其餘 V3 研究頁與來源路徑保留。原 Sanctum 靜態頁仍作 `/Research-/v3/atlas/sanctum/` 歷史預覽；`/Research-/v3/observatory/` 是獨立 `noindex` WebGL2 實驗，**不能視作已完成跨頁 3D 世界或真機驗收**。這是工作區重構目標，不能推定已合併、已部署或取得視覺簽核。不可逆向將 V2 設回 root。
- Owner 最新明示授權 > 本檔／導航 > 具日期的現況修訂 > 歷史計畫。有衝突先核對，不自行擴大需求。
- 可在 `site/` 編輯、測試、推分支與開 Draft PR。`research/` 下的原始研究檔**不得改動**（網站的來源 SHA 與審查登記綁定其內容）；`docs/`、`showcase/` 的改動限於治理與說明文件本身。
- 跨出 `site/`、改 workflow／Ruleset／Pages、安裝工具、刪檔、合併、部署，均需 Owner 當次明示同意。**2026-11-29 的六人協作與完整 UI/UX 重構授權允許合理改造網站技術、結構與路由視覺契約；不包含更改研究原文、安全／溯源要求、直接合併／部署或擴張治理權限。**歷史 2026-11-06 授權見根目錄 [AGENTS.md](../AGENTS.md)，不是常設授權。

## 技術與不可退讓的契約

- 現有工程基線為 Astro 7／TypeScript／Content Collections／remark／rehype／Shiki／Pagefind；正式 build 先產生 Astro root，再由 `site/scripts/unify-home.mjs` 原封組裝 root、V3 來源站與 V2/V3 舊入口相容轉址。
- 當次完整 UI/UX 重構授權允許評估其他呈現技術，但需記錄取捨、第三方權利與資安；不能為視覺效果犧牲來源可讀性、no-JS 入口、鍵盤、reduced-motion、明示同意載入外部服務、內容/資料安全，或偷偷增添第三方 CDN 執行時依賴。
- 來源 Markdown 原封保留；內部引用轉站內，外部原作連結保留。本站 GitHub Repo PR／Ruleset 不作外連，Git SHA 顯示為文字。
- `docs/governance/THREAT-MODEL.md` 不得出現在站內路由、Pagefind 或 graph；公開 Repo 中原檔仍可被讀取。
- HTML 正文／搜尋／導航可在無 JS 下閱讀；手機、鍵盤、無障礙、程式碼與表格都需能操作。美術不採卡片式 SaaS 模板，維持繁中閱讀與字體層次。
- 沒有真機實測的 FPS、發熱、效能、相容性或 Owner 視覺簽核，一律標示「未量測／未驗收」。
- `/v3/library/`、`/v3/search/`、12 個領域及 125 份來源文件現有路徑維持；`original-search-index.json`、Pagefind、`graph.json` 與來源 SHA 必須一致；發布組裝由 `site/scripts/verify-pages-bundle.mjs` 檢查 exact bytes 與排除路徑，不能為了翻新放寬負回歸。

## 每包驗收

`npm run check` → `npm run build` → `npm run provenance` → `npm run e2e`（含 Pagefind 繁中、無 JS、axe、360／768／1440 px、reduced-motion）。Gate 未過不得宣稱完成；CI PASS 不取代實機。

Draft PR 需記錄：變更與授權範圍、最新 HEAD／CI、原文／素材溯源、未測部分、Owner 待決事項。不得自行合併或部署。

## 必過檢查

- 未過濾的 `Research integrity / Markdown, JSON and governance integrity` job 已是完整的網站 gate，並列入 main-eag-100 的 Required Checks：所有 PR 的網站單元測試、建置、來源溯源、瀏覽器測試與高風險 npm advisory 都必須成功。（2026-11-04 提案、其後已併入 main；Ruleset 設定本身以 GitHub 當下為準。）
- `Publish Research Showcase`（單一 Pages 站點的組裝、`verify-pages-bundle` 與 `tests/pages` 瀏覽器測試）提供額外的組裝證據；它有 paths filter，不是全路徑必過的唯一來源。
- `docs/governance/` 與 `site/` 頂層的 Markdown 必須在 [DOCS-INDEX.md](./DOCS-INDEX.md) 分類，否則 `scripts/check_repository.py` 失敗。
- CI PASS 不代表真機、人工美術或第三方權利查核通過。

## 2026-11-29 UI/UX 重構補記

- 當次 Owner 指示六位代理共同討論完整重構風格與技術；候選方向為 **Liminal Field**。本次最新明示授權優先於舊 Sanctum 首頁的視覺選擇與 CSS selector 測試，但**不凌駕研究原文、證據、資安與無障礙底線**。
- `site/README.md`、`site/REPO-MAP.md`、`site/CURRENT-STATUS.md` 記錄此候選實作與待驗收狀態。2026-11-06 的舊驗證與 Sanctum 審查是歷史證據，不再足以表示新設計通過驗收。不得自行推送、合併或部署。
