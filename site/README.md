# RESEARCH— THE OBSERVATORY｜現行站點與 V3 研究館

> **新接手 Agent 先看 [REPO-MAP.md](./REPO-MAP.md)**（依任務找到負責模組和測試）與 [AGENTS.md](./AGENTS.md)（授權範圍）。[CURRENT-STATUS.md](./CURRENT-STATUS.md) 是帶日期的現況、[DOCS-INDEX.md](./DOCS-INDEX.md) 說明每份文件是現行還是歷史；[HANDOFF-CURRENT.md](./HANDOFF-CURRENT.md) 是具日期的歷史交接快照；main／PR／CI 必須重新查 GitHub。不要按歷史 P0 筆記把正式 root 改回 V2。

2026-11-29 重構候選版將 `/Research-/` 統一為 **Astro 原生「Liminal Field」首頁**，源碼在 `site/src/pages/index.astro`，共用 `Base.astro` 導覽及來源支持的研究入口。原 V2 網站程式已退役，`/Research-/v2/` 只保留前往典藏的 `noindex` 轉址；`/Research-/v3/` 也保留 `noindex` 返回 root 的相容轉址，V3 的典藏、搜尋、12 領域與 125 份來源文件則沿用原路徑。原 Sanctum 靜態視覺保留於 `/Research-/v3/atlas/sanctum/` 作為歷史預覽；`/Research-/v3/observatory/` 的 WebGL2 奇點仍是獨立 `noindex` 實驗頁，不能宣稱有真機性能驗證。研究正文從 `../research/`、`../docs/governance/`、`../showcase/design/` 於建置讀取，不複製或修改原 Markdown。**本段記錄工作區方向，不表示已合併或部署**。

## 在完整 Git clone 中操作

需要 Node.js 22.12+（建議 22 LTS）、可使用 npm registry 的環境：

```sh
cd site
npm ci --no-audit --no-fund
npm run check
npm run build
npm run provenance
npx playwright install --with-deps chromium
npm run e2e
npm run preview
```

`site/package-lock.json` 已正式提交。GitHub CI 使用唯讀權限與 `npm ci`，依鎖定版本執行。

## 網址與內容約束

V3 Astro base 仍為 `/Research-/v3/`；`site/scripts/unify-home.mjs` 將 Astro 產生的 `dist/index.html` 原封寫到公開根入口。`pages-dist/v3/` 的其他檔案必須和建置源碼 byte-identical，只有 `v3/index.html` 被替換成經驗證的 `noindex` root 轉址。舊 V2 路徑 `/Research-/v2/` 保留 `noindex` 前往 V3 典藏。`site/scripts/verify-pages-bundle.mjs` 確認這些限制，並檢查來源路由、圖譜與原文索引。研究文件 slug 保持不變，畫面領域名稱為繁體中文。
`docs/governance/THREAT-MODEL.md` 不產生公開頁面，也不納入 Pagefind／graph.json。但這個檔案在公開 GitHub Repository 仍可被直接讀取。

`site/scripts/preflight.mjs` 驗證來源、連結與資產；`postbuild-verify.mjs` 檢查每篇靜態 HTML、Pagefind 與文件圖；`provenance-audit.mjs` 要求每一篇皆有真正的最後提交 SHA 和日期。

## CI 的測試與限制

`npm run e2e` 使用 Playwright Chromium＋axe-core，於 CI 自架靜態檔服務下測試：

- 20 個繁中關鍵字有實際搜尋結果，並驗證 Pagefind 返回可點開的站內網址；
- 領域篩選；
- 360、768、1440 px 的首頁、正文、領域與搜尋頁（截圖會作為 CI Artifact）；
- JavaScript 關閉時的閱讀與導覽，以及 reduced-motion 下的可讀性；
- 四種代表頁面的 axe WCAG 2.x serious／critical 問題。

以上屬於 **Chromium 自動化驗收**；未涵蓋真實 POCO／iOS 設備、TalkBack／VoiceOver 人工操作、實際觸控與熱負載。CI 綠燈也不表示 Liminal Field 美術定案、授權逐項審查或真機效能通過。

## 目前部署與驗收界線

`.github/workflows/publish-showcase.yml` 在 main push 直接從 Astro 產生、驗證並發布唯一的 `site/pages-dist` Pages 產物；**PR CI 的發布步驟仍應跳過**，不代表任何人可自行合併／部署。具體 Main 版本與證據見 [現行交接書](./HANDOFF-CURRENT.md)。正式 Pages 部署成功不等於 Android／iPhone 實機或 G0 美術簽核成功。

P0.5 工作依 19 號文件 §9 的 Blocking / Parallel / Break-glass 排序。新增實作需用獨立 PR，保留 Owner 審核與安全邊界。

## 2026-11-29 修訂與驗收界線

- 舊版以 Sanctum 靜態 HTML 作 root 的敘述僅適用於歷史快照；現行重構的唯一 root 來源是 Astro `src/pages/index.astro`。
- 完成重構仍須執行 `npm run check`、`npm run build`、`npm run provenance`、`node scripts/unify-home.mjs`、`node scripts/verify-pages-bundle.mjs`、Chromium/Pages 全套 E2E 與來源治理負回歸；實機、人工視覺與外部權利是獨立待驗收事項。
