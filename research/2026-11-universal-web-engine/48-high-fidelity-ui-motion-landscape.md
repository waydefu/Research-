# 高質感 UI 動效資源：光學材質、共享 WebGL 與可組合 Shader 的選型圖譜

最後核對日期：2026-12-07（Asia/Taipei）。研究範圍：八個新候選、三個既有研究索引的再定位。研究問題：如何以可重用技術、原始碼可取得性、授權及可驗收性篩選高質感互動元件，而不是以截圖或網站宣傳判定品質？

## 研究界線與比較方法

以具體元件（光學材質、互動回饋、傳輸狀態、空間層次）與工程能力（渲染器、框架、生命週期、組合方式）選型；免費預覽、免費複製、開源授權與原始碼再次散布是不同權利。以下「官方」是該日讀到的官方目錄、產品文件與服務條款；「固定版本」是已讀 Git commit、授權檔或指定原始碼。示範頁面是外部入口，不代表已執行，也不代表可內嵌或可重製。沒有執行上游互動、瀏覽器性能或視覺盲測，因而不以星級、FPS 或主觀優劣作為已驗證結果。公開目錄有更新可能，元件數只代表來源當時的說法。

## 八個新候選與採用門檻

| 資源 | 技術焦點與代表元件 | 證據 | 權利與研究用途 |
| --- | --- | --- | --- |
| [ApexPhase](https://www.apexphase.io/components/) | Raymarch Orb、Voxel Crystal、Mother of Pearl、Rainbow Card；光學按鈕與折射 | 官方目錄、元件文件 | FREE 與 PRO 混合；免費不等於統一 MIT，逐件查來源與授權。Pro 只列案例 |
| [Canvas UI](https://canvasui.dev/components) | HTML-in-canvas、GLSL/WGSL、Force Field、Glass、Liquid、Shatter | 官方文件、Force Field 公開程式片段 | 官網聲明 MIT + Commons Clause，免費使用但限制再次散布元件；只收錄研究索引 |
| [Atelier UI](https://www.atelier-ui.com/en/catalog/components) | React Three Fiber 共享畫布、Motion、Orbit Gallery、Fluid Distortion、Lens Media | 固定 Git 版本與官方文件 | 公開版本 MIT，付費目錄另計；優先進入隔離試驗 |
| [AnimatedWebs](https://animatedwebs.com/ui) | Uplink Loader、Performance Gauges、Constellation Field | 官方展示與執行環境標示 | 高階案例的完整原始碼屬 Pro；只收錄連結與通用技術分析 |
| [Meshh](https://www.meshh.dev/) | WebGL、Three.js、OGL；Dispersion Ring、Fluted Glass、Logo Crystal | 官方元件目錄、服務條款 | 可免費複製與調整程式；逐件核對相關授權，未假設統一開源 |
| [Shaders](https://shaders.com/) | WebGPU/WGSL、可組合漸層、金屬、折射、失真與遮罩 | 固定 Git 版本與官方文件 | 公開核心及其元件為 MIT；桌面工具、Pro 資源另有條款 |
| [Animshelf](https://www.animshelf.dev/) | 無框架的 HTML、CSS、JavaScript、Canvas；Magic Rings、Laser Flow、Metallic Paint | 官方規格與目錄 | 站方聲明 MIT；未鎖定上游 Git 版本，移植前核對個別版權 |
| [Shadercn](https://shadercn.com/) | React WebGL Shader、GLSL uniforms、passes | 官方首頁及安裝文件 | 作者自述開源，未取得對應固定 LICENSE；只作候選索引 |

### 1. ApexPhase：光學與觸感元件

[官方目錄](https://www.apexphase.io/components/)區分免費及付費元件。免費候選包括 Floating Navbar、Shader Orb、Voxel Crystal、Mother of Pearl、Rainbow Card、Flow Orb 等；有些元件展示色散或粒子形態，有些則展示空間排列與慣性操作。Pro 類包含 Liquid Metal Button、Glass Buttons 和 Card Stack；只能瀏覽其公開說明，沒有讀取受限原始碼。

[Shader Orb 的文件與免費原始碼入口](https://www.apexphase.io/components/orb-shadcn-premium/?variant=orb-31)列出 WebGPU/WebGL2、raymarch、可調整尺寸、idle/thinking/speaking 狀態及音量調變，安裝指令明示 @shadercn/orb-31。這是上游歸屬線索，不能把所有 Orb 認作 ApexPhase 原創或與 shadercn.com 的每個元件等同。研究應檢驗距離場取樣、時間與狀態更新，以及音量調變的資料邊界；聲音可用合成測試值，不需取得麥克風許可。 [服務條款](https://www.apexphase.io/terms/)主要描述商業服務及智慧財產權，未見足以涵蓋每個免費元件的統一開源聲明。待取得逐件 LICENSE 與版本後才評估實際移植。

### 2. Canvas UI：真實內容的 GPU 特效與回退

[官方目錄](https://canvasui.dev/components)在核對時標示 40 個元件；[渲染文件](https://canvasui.dev/docs/rendering)說明 WebGL2/GLSL 與 WebGPU/WGSL 兩種建置，支援 React、Vue、Svelte、Solid、Preact 及 vanilla，WebGPU 版使用 vgpu、物件效果另涉及 three。HTML-in-canvas 仍有瀏覽器限制；官網聲明不支援時保留普通 HTML，部分效果使用 GPU overlay，不應假設任意 DOM 在任何瀏覽器皆能被折射。

[Force Field 公開文件](https://canvasui.dev/docs/components/force-field)的 WebGL 程式片段可見 hit 位置/時間陣列、DPR 座標轉換、可選多階段 bloom、上／下取樣、指標事件、可見性與 reduced-motion 分支、動畫取消及 GPU 資源銷毀。這是對展示程式文字的具體靜態核對，不代表所有元件同樣完整或測試通過。 [Glass](https://canvasui.dev/docs/components/glass)是另一個適合比較的光學效果入口。對護盾或解鎖類互動，需區分資訊層、動效層和真正的授權狀態，粒子與衝擊波不能代替安全驗證。

[官網授權 FAQ](https://canvasui.dev/)聲明 MIT + Commons Clause，允許個人及商業應用使用，但限制元件本身的再散布或轉售；因此不視為無條件 MIT／可自由再散布的開源庫。公開研究只連回原文件，未匯入元件或素材。對衍生用途有疑義時需回到實際條款。

### 3. Atelier UI：在整站共享 WebGL 畫布

[官方導覽](https://www.atelier-ui.com/en)描述將多個視覺元件放在同一畫布且與 DOM 對齊，搭配 Motion 與 React Three Fiber。 [Orbit Gallery](https://www.atelier-ui.com/en/docs/components/background/orbit-gallery)與 [Fluid Distortion](https://www.atelier-ui.com/en/docs/components/cursor/fluid-distortion)適合作為前後景、視差與指標變形的研究入口。

固定 Git 版本：[whatisjery/atelier-ui @ f7071e4](https://github.com/whatisjery/atelier-ui/tree/f7071e425863e9a7acecb0e44f3ae688ceca9f2a)，[MIT LICENSE](https://github.com/whatisjery/atelier-ui/blob/f7071e425863e9a7acecb0e44f3ae688ceca9f2a/LICENSE.md)，[WebGL Provider](https://github.com/whatisjery/atelier-ui/blob/f7071e425863e9a7acecb0e44f3ae688ceca9f2a/src/registry/base/webgl-provider/webgl-provider.tsx)、[WebGL Scene](https://github.com/whatisjery/atelier-ui/blob/f7071e425863e9a7acecb0e44f3ae688ceca9f2a/src/registry/base/webgl-scene/webgl-scene.tsx)。目錄包含 25+ 免費元件為站方說法，付費元件的 token／授權流程見[授權文件](https://www.atelier-ui.com/en/docs/getting-started/license)，不能用公開 Git 的 MIT 外推到 Pro。

固定版本靜態核對：Provider 用一組 Motion postRender 驅動已掛載的 Canvas store，透過 advance 更新活躍 store，最後一個 store 卸載時取消該 driver。Scene 的 texture 路線將個別場景繪到 FBO，再加入合成；scissor 路線直接限制繪製區域，略過全域後製；autoReflow 可選逐幀重測 DOM 位置，代價是增加 layout read。這些是原始碼行為與註解，不是已驗證的效能收益。

採用核心是 DOM layout 與 GPU scene 生命週期同步，而非一個裝飾元件掛一個渲染 context。共享畫布可作為降低 context 數與多重 render loop 的假說，但不保證更快；多 view 的 scissor、clip、透明混合、z-order、resize、scroll、pointer routing 與資源回收都需驗證。

### 4. AnimatedWebs：科幻控制介面的狀態敘事

[Uplink Loader](https://animatedwebs.com/ui/uplink-loader)將連線進度拆成階段與狀態提示，官方標示 DOM/CSS/JavaScript；[Performance Gauges](https://animatedwebs.com/ui/performance-gauges)展示刻度、指針與讀數；[Constellation Field](https://animatedwebs.com/ui/constellation-field)是網路節點與空間感的參考入口。前兩個頁面明示完整原始碼受 Pro 限制，且 loader 的自主展示序列並非真實連線證據。不下載、轉錄、逆向或重製付費實作；只研究一般資訊組織：用事件狀態機驅動進度，對成功、失敗、取消與逾時分別提供回饋；刻度與讀數以真實資料驅動，裝飾層不能干擾辨識。

### 5. Meshh：光學背景與可調整 shader

[Meshh 官網](https://www.meshh.dev/)稱每項效果可調參、取得 React 程式及整合提示詞，[Dispersion Ring](https://www.meshh.dev/component/dispersion-ring)是色散環代表，另有色散帶、絲綢波浪、玻璃與 Logo 晶體等。站方列出的底層為 Three.js、OGL 或原生 WebGL；不推定每個元件皆採相同引擎。分離材質的取樣色散、背景噪聲、指標輸入與幀率限制是可移植的研究方向。

[服務條款](https://www.meshh.dev/terms)要求使用者自行檢驗每個來源的授權、安全、可及性、GPU 效能與發布品質。免費可複製不授予所有第三方素材的再散布權；只保留原稿連結及一般方法，不收錄未確認的 shader 程式。

### 6. Shaders：可組合的 GPU 效果與 Agent 整合

[Shaders 官方網站](https://shaders.com/)將互動 Shader 編輯與 Agent 協助結合。固定 Git 版本：[shader-effects-inc/shaders @ 2ec1d92](https://github.com/shader-effects-inc/shaders/tree/2ec1d92664475defd215d264ad9a2b66e91e0853)、[MIT LICENSE](https://github.com/shader-effects-inc/shaders/blob/2ec1d92664475defd215d264ad9a2b66e91e0853/LICENSE)、[README](https://github.com/shader-effects-inc/shaders/blob/2ec1d92664475defd215d264ad9a2b66e91e0853/README.md)及[核心元件目錄](https://github.com/shader-effects-inc/shaders/tree/2ec1d92664475defd215d264ad9a2b66e91e0853/packages/core/src/shaders)。固定 README 聲明 200+ 元件，包含漸層、噪聲、玻璃、金屬、光照、失真、遮罩和過渡；元件可分層混合。支援 React、Vue、Svelte、Solid 及無框架使用方式。MIT 涵蓋該 Git 原始碼和套件，非桌面工具、Pro 目錄及其他服務。

固定 Git tree 在核心 shaders 目錄下共有 201 個 index.ts 路徑（檔案計數，不代表 201 個不同可視成品）；README 宣稱的範圍與目錄數量在此層相符。

優先研究由 WGSL 著色器、參數型別、層次、合成及資源生命周期組成的模組化結構。Agent 可以把效果參數當可調整的介面，但生成與安裝仍需人的權限、依賴鎖定、授權、內容驗證與失敗回退；無需啟用 MCP 或執行下載命令即可研究公開碼。WebGPU 必須以能力探測與保真回退為門檻。

### 7. Animshelf：可逐幀理解的原生動畫

[官方首頁及目錄](https://www.animshelf.dev/)以單檔 HTML/CSS/JS/Canvas 展示動畫，聲明 MIT、逐幀檢視、緩動調整及無框架的使用方式。Magic Rings、Laser Flow、Metallic Paint、Holo Ticket 是可先查的效果。官方不同區塊的總數口徑不一致，因此不以件數當品質證據。不具固定 Git 授權與逐件來源核對前只列作候選。適合研究時間線、緩動、互動狀態及在 WebGL 不可用時的簡單裝飾；不是所有動畫都有同一種 GPU 材質能力。

### 8. Shadercn：可組合 WebGL 著色器候選

[Shadercn 首頁](https://shadercn.com/)和[安裝文件](https://shadercn.com/docs/installation)描述以 React 整合 GLSL、uniforms 與 render pass。其首頁自述開源，未取得對應 Git commit／LICENSE，且名稱相似的 shadcn registry 不能僅因名稱而認為是同一作者或授權。把它視為 GPU reusable shader 的索引候選；先核對原始發布者、安裝來源與套件版本，再比較材質表現、編譯時間及回退策略。

## 既有三個來源：交叉索引，不建立重複文章

既有研究已列 Paper Shaders、Codrops、Unicorn Studio（見[創意網頁與動畫回顧](../2026-10-retrospective/05-web-motion-3d.md)及[候選工具回顧](../2026-10-retrospective/10-candidate-backlog.md)）。此處補足角色與目前入口，不改歷史原文：

- [Paper Shaders](https://shaders.paper.design/)：fluted glass、liquid metal、dot orbit、god rays 等，適合 WebGL 材質與低依賴整合。固定 Git 版本 [paper-design/shaders @ 0b37965](https://github.com/paper-design/shaders/tree/0b37965274993bdc37217cdb70bbbed6360a3b40) 的 [Apache-2.0 LICENSE](https://github.com/paper-design/shaders/blob/0b37965274993bdc37217cdb70bbbed6360a3b40/LICENSE) 與 [NOTICE](https://github.com/paper-design/shaders/blob/0b37965274993bdc37217cdb70bbbed6360a3b40/NOTICE) 必須納入再散布審查；不外推到 Paper 編輯器或商標素材。
- [Codrops Creative Hub](https://tympanus.net/codrops/hub/)：創意網頁案例與技術教學索引，作品的程式碼、圖片、授權逐件確認，不視整個 Hub 為開源 SDK。
- [Unicorn Studio Templates](https://www.unicorn.studio/templates)：可重組的 WebGL 視覺案例，可能包含多層 shader、模型與互動；模板預覽不等於底層實作或 SDK 的開源權利，只作設計參考。

## 跨技術比較與選型建議

| 需求 | 優先試驗 | 必須驗收的差異 |
| --- | --- | --- |
| 輕量操作、旋鈕、刻度 | 原生 DOM/CSS/SVG 或 Animshelf 類時間線 | 鍵盤、觸控、取消、焦點；相同輸入下重現 |
| 玻璃、金屬及光環材質 | Shaders、Paper Shaders；ApexPhase/Meshh 作逐件候選 | 取樣、遮罩、透明混合、DPR、GPU 成本、授權 |
| 整站多場景與空間視差 | Atelier UI 共享畫布 vs 各元件獨立畫布 | 共享 context 的實際增益、座標對齊及卸載 |
| 真實內容受到視覺影響 | Canvas UI 技術研究 | HTML-in-canvas 支援、不可用時保留正常 DOM、無障礙 |
| 精密儀表、訊號與解鎖回饋 | AnimatedWebs 作設計參考，自行實作語意狀態機 | 不以動畫推進真實權限、資料精度、降級 |

依用途比較而非將 2D、WebGL2、WebGPU 視為品質階梯。推薦先從固定 MIT 的 Atelier UI、Shaders 實驗，若目標僅是幾個光學或小型操作元件，先以 ApexPhase 或 Meshh 的逐件授權篩選；Canvas UI 的文件可研究 GPU overlay 與生命週期，但不能直接散布元件；AnimatedWebs 的付費作品不作程式匯入。同樣的材質效果可用不同渲染器實現，一個經量測的 CSS/SVG 元件可能比未管理生命週期的全屏 GPU shader 更適合操作介面。

## 可重現驗證計畫（NOT RUN）

1. 固定上游 repo commit 或有日期的官方文件，建立元件、作者、原始來源、版本、LICENSE、第三方材質及依賴表；有條件／付費內容只連結，不以下載、Agent 提示詞或逆向繞過權利。
2. 先隔離小型原型；不載入第三方未知程式、不使用真實憑證、避免自動存取音訊或資料。依序測試靜態、互動、快速連點、resize、離開／返回、重複 mount/unmount、背景切換及 context lost。
3. 等畫質比較 WebGL2/WGSL 或 DOM/CSS 版本，固定 viewport、DPR、顯示更新率、渲染面積、資料量、播放路徑與測試裝置。採 P50/P95/P99 frame interval、main-thread long tasks、記憶體、GPU／電力及熱穩定。60Hz 的理論幀預算 16.67 ms 只是時間目標，不是測試結果。研究[同畫質 benchmark 方法](29-rendering-ceiling-benchmark-and-adoption-gates.md)與[渲染資源生命週期](43-webgl2-rendering-performance-visibility-and-benchmark-protocol.md)。
4. 同時測 360/390/768/1440 CSS 像素、觸控、鍵盤、字級與對比、無 JS、reduced motion、WebGPU 不可用及失去 context 的降級。區分層次遮蔽、形體透視與真正光學景深；CSS blur 或發光不代表物理景深。
5. 把實際業務狀態、指標輸入、動畫插值、GPU 資料分離。所有控制應具可理解的語意和實際功能；純裝飾 canvas 不應搶焦點或攔截按鍵。確認輸入限幅、可見性暫停、GPU resource cleanup、可從靜態介面恢復。
6. 採用決策須滿足權利、可重現來源、功能、可及性、目標裝置效能及可維護性。Agent 生成／安裝不等於驗收；記錄版本、變更及回退方法。

## 結論與未驗事項

八個新候選均有官方入口，但可信程度與權利不同；Atelier UI、Shaders、Paper Shaders 的固定 Git 授權是較強的來源證據，Canvas UI 有文件中的具體實作可讀，ApexPhase、Meshh、Shadercn 仍須逐件釐清權利，Animshelf 的 MIT 為站方聲明，AnimatedWebs Pro 與 Unicorn Studio 只作公開案例。未測量任何 FPS、功耗、跨瀏覽器相容性、使用者操作感或美術品質；未導入任何第三方執行程式、素材或付費元件。優先順序是研究建議而非實測排名。
