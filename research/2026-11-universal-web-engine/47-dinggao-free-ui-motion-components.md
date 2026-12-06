# Dinggao：12 個 MIT UI 動效元件的光學、阻尼與分層渲染研究

查核日期：2026-12-07（Asia/Taipei）。研究範圍：全部 12 個免費元件，非 Pro 系列。

## 研究問題與證據範圍

如何把已調整的微互動原型轉化成可查找、可移植、可測試的介面工程參考，而不把展示品直接當成正式功能？Dinggao（定稿）由 Vane／@VaneAILab 整理，以單檔 HTML、光學著色器、Canvas 2D 及時間參數化動畫為核心。以下區分三類證據：**靜態核對**是實際檢視固定版本原始碼與檔案；**作者自述**是產品網站與文件的說法；**採用建議**是從技術原理推導的研究方案，不是已實作結論。

- 原作者 GitHub：[VaneAi888/dinggao-ui](https://github.com/VaneAi888/dinggao-ui)，固定 commit [2e40511bdd1ecd35f1777efdffe5926946b95c52](https://github.com/VaneAi888/dinggao-ui/commit/2e40511bdd1ecd35f1777efdffe5926946b95c52)；[英文 README](https://github.com/VaneAi888/dinggao-ui/blob/2e40511bdd1ecd35f1777efdffe5926946b95c52/README.md)、[MIT LICENSE](https://github.com/VaneAi888/dinggao-ui/blob/2e40511bdd1ecd35f1777efdffe5926946b95c52/LICENSE)。
- 原始文章：[2026-12-06 設計與動效工作流](https://x.com/VaneAILab/status/2129450720747466978)（X 直接讀取失敗，文章透過公開鏡像核對），作者官網：[完整元件清單](https://dinggao.design/library)、[液態玻璃技術指南](https://dinggao.design/liquid-glass)。
- 官網於查核日標示 126 件（12 Free／114 Pro）；固定版本倉庫中確有 12 個元件 HTML。原始 LICENSE 的範圍聲明仍寫 108+ Pro，這是舊的數字，授權排除 Pro 的原則一致。免費不等於全站免費開源。
- 已唯讀取得公開倉庫，檢視全部 12 個 HTML 的初始化、主要函式、Shader、Canvas context、指標事件與更新迴圈。總計 217,628 bytes（約 212.5 KiB），不含圖片、GIF、筆記；不代表最終應用安裝體積。
- 7 件實際建立 WebGL2 context 並搭配 2D 紋理或圖層，另外 5 件以 Canvas 2D 繪圖（其中兩件執行自行計算的 3D 投影）。共用未呼叫的 GLSL helper 不算 WebGL2 繪製。
- 未執行上游頁面、未驗證工作台互動、瀏覽器相容矩陣、FPS、功耗、真機熱負載及完整安全性；作者所稱 60fps 為產品描述，不視為本次 benchmark。

## 12 件免費元件：逐件技術條目

### 01｜液態玻璃懸浮 Dock（WebGL2 Liquid Glass Floating Dock）

- 來源：[固定版本 HTML](https://github.com/VaneAi888/dinggao-ui/blob/2e40511bdd1ecd35f1777efdffe5926946b95c52/components/01-liquid-dock/index.html)｜[設計筆記](https://github.com/VaneAi888/dinggao-ui/blob/2e40511bdd1ecd35f1777efdffe5926946b95c52/components/01-liquid-dock/README.md)｜[作者工作台](https://dinggao.design/design/motion-liquid-dock)（網址來自上游筆記，未逐頁實際操作）。
- 靜態核對：WebGL2 + Canvas 2D；HTML 22,087 bytes（未壓縮檔案大小，非網路傳輸量）。`buildBackdrop` 先繪製圖示與底層場景，片段著色器 `sdRoundedBox` 計算凸邊，利用 `u_vel`、三色分離取樣與單三角形繪製實現移動透鏡；指標左右移動驅動鏡片。
- 採用建議及待驗收：底部工具列或情境操作列；須保留按鈕的獨立點擊區及鍵盤焦點。檢查快速橫移時的畫面穩定、圖示命中、視覺放大不影響操作位置。

### 02｜光學高光指令列（Optical Specular-Beam Command Bar）

- 來源：[固定版本 HTML](https://github.com/VaneAi888/dinggao-ui/blob/2e40511bdd1ecd35f1777efdffe5926946b95c52/components/02-specular-command/index.html)｜[設計筆記](https://github.com/VaneAi888/dinggao-ui/blob/2e40511bdd1ecd35f1777efdffe5926946b95c52/components/02-specular-command/README.md)｜[作者工作台](https://dinggao.design/design/motion-specular-command)（網址來自上游筆記，未逐頁實際操作）。
- 靜態核對：Canvas 2D；HTML 19,883 bytes（未壓縮檔案大小，非網路傳輸量）。實際繪圖入口 `createCell2` 取得 2D context；`sampleRoundedRectPerimeter` 沿圓角矩形周長取樣，`renderAt` 依指標方向調整局部高光與亮度。雖然檔案含共用 GLSL helper，這項並未使用 WebGL2 畫面。
- 採用建議及待驗收：命令面板、搜尋列或語音輸入狀態；應用真實可編輯輸入及可辨識焦點，不能把 Canvas 示意文字當成表單。

### 03｜液態玻璃分段膠囊（WebGL2 Liquid Glass Segmented Capsule）

- 來源：[固定版本 HTML](https://github.com/VaneAi888/dinggao-ui/blob/2e40511bdd1ecd35f1777efdffe5926946b95c52/components/03-segmented-capsule/index.html)｜[設計筆記](https://github.com/VaneAi888/dinggao-ui/blob/2e40511bdd1ecd35f1777efdffe5926946b95c52/components/03-segmented-capsule/README.md)｜[作者工作台](https://dinggao.design/design/motion-segmented-capsule)（網址來自上游筆記，未逐頁實際操作）。
- 靜態核對：WebGL2 + Canvas 2D；HTML 19,862 bytes（未壓縮檔案大小，非網路傳輸量）。`pickFromPointer` 選擇分段，pointer capture 延續拖動；`sdRoundedBox` 著色器配合底紋及 RGB UV 分離係數 1.12 / 1.00 / 0.88，控制膠囊的滑移、速度相關形變與色散。
- 採用建議及待驗收：分頁、篩選、互斥模式。驗收單一選中值、跨段快速操作、取消拖動後的實際狀態、鍵盤方向鍵及螢幕閱讀器。

### 04｜精密阻尼旋鈕（Precision Damped Dial）

- 來源：[固定版本 HTML](https://github.com/VaneAi888/dinggao-ui/blob/2e40511bdd1ecd35f1777efdffe5926946b95c52/components/04-damped-dial/index.html)｜[設計筆記](https://github.com/VaneAi888/dinggao-ui/blob/2e40511bdd1ecd35f1777efdffe5926946b95c52/components/04-damped-dial/README.md)｜[作者工作台](https://dinggao.design/design/motion-damped-dial)（網址來自上游筆記，未逐頁實際操作）。
- 靜態核對：Canvas 2D；HTML 16,339 bytes（未壓縮檔案大小，非網路傳輸量）。`updateFromPointer` 用 atan2 把指標位置映至 270° 範圍，60 根放射刻度每五格形成主刻度；`dampFactor` 與插值將目標值平滑逼近。
- 採用建議及待驗收：亮度、音訊或連續參數調節。驗收最小／最大／精確輸入、角度跨界、極快拖曳及數值一致性，保留數字輸入替代。

### 05｜液態玻璃軌道放大鏡（WebGL2 Liquid Glass Orbital Magnifier）

- 來源：[固定版本 HTML](https://github.com/VaneAi888/dinggao-ui/blob/2e40511bdd1ecd35f1777efdffe5926946b95c52/components/05-liquid-magnifier/index.html)｜[設計筆記](https://github.com/VaneAi888/dinggao-ui/blob/2e40511bdd1ecd35f1777efdffe5926946b95c52/components/05-liquid-magnifier/README.md)｜[作者工作台](https://dinggao.design/design/motion-liquid-magnifier)（網址來自上游筆記，未逐頁實際操作）。
- 靜態核對：WebGL2 + Canvas 2D；HTML 17,018 bytes（未壓縮檔案大小，非網路傳輸量）。`buildBackdrop` 繪製排版後掛入紋理；`renderAt` 將指標位置與週期移動軌跡結合，再以 shader 偏移 UV，製作透鏡內部放大及邊緣色散。原碼僅見 pointer enter/move/leave，不等於完整抓取拖曳狀態機。
- 採用建議及待驗收：文字／圖片細節檢查或焦點放大。測試鏡片碰邊、不同字級與高 DPI；不能僅以變形畫面提供使用者必要文字。

### 06｜液態融合狀態膠囊（WebGL2 Dynamic Island Liquid Morph）

- 來源：[固定版本 HTML](https://github.com/VaneAi888/dinggao-ui/blob/2e40511bdd1ecd35f1777efdffe5926946b95c52/components/06-dynamic-island/index.html)｜[設計筆記](https://github.com/VaneAi888/dinggao-ui/blob/2e40511bdd1ecd35f1777efdffe5926946b95c52/components/06-dynamic-island/README.md)｜[作者工作台](https://dinggao.design/design/motion-dynamic-island)（網址來自上游筆記，未逐頁實際操作）。
- 靜態核對：WebGL2 + Canvas 2D；HTML 18,159 bytes（未壓縮檔案大小，非網路傳輸量）。`sdRoundedBox` 與 `smin` 形成主形體及衛星形體的平滑連接；前景 Canvas 2D 疊繪狀態文字與週期音量柱。`evalSplitAuto` 及 click 改變融合狀態，音量柱由週期函式驅動，非實測音訊。
- 採用建議及待驗收：通用任務狀態、通知聚合或播放狀態。使用自有視覺識別與外觀，進度應綁定實際任務，勿把模擬頻譜當作真聲音。

### 07｜雙液滴光學 SDF 透鏡（WebGL2 Dual-Droplet Optical SDF Lens）

- 來源：[固定版本 HTML](https://github.com/VaneAi888/dinggao-ui/blob/2e40511bdd1ecd35f1777efdffe5926946b95c52/components/07-dual-droplet/index.html)｜[設計筆記](https://github.com/VaneAi888/dinggao-ui/blob/2e40511bdd1ecd35f1777efdffe5926946b95c52/components/07-dual-droplet/README.md)｜[作者工作台](https://dinggao.design/design/motion-dual-droplet)（網址來自上游筆記，未逐頁實際操作）。
- 靜態核對：WebGL2 + Canvas 2D；HTML 16,943 bytes（未壓縮檔案大小，非網路傳輸量）。`smin` 平滑合併兩個距離場，`buildBackdrop` 建立背景文字紋理，`renderAt` 由週期軌跡與指標決定第二滴位置。UV 取樣有三色分離，因此輪廓融合與背景折射是可分離的問題。
- 採用建議及待驗收：雙狀態接合、裝飾性過場、互動光學實驗。驗收形體接觸／分離時無尖峰與閃爍、文字仍清楚、指標離開後平滑復位。

### 08｜磁力游標精密刻度尺（Precision Magnetic Vernier Scrubber）

- 來源：[固定版本 HTML](https://github.com/VaneAi888/dinggao-ui/blob/2e40511bdd1ecd35f1777efdffe5926946b95c52/components/08-vernier-scrubber/index.html)｜[設計筆記](https://github.com/VaneAi888/dinggao-ui/blob/2e40511bdd1ecd35f1777efdffe5926946b95c52/components/08-vernier-scrubber/README.md)｜[作者工作台](https://dinggao.design/design/motion-vernier-scrubber)（網址來自上游筆記，未逐頁實際操作）。
- 靜態核對：Canvas 2D；HTML 13,919 bytes（未壓縮檔案大小，非網路傳輸量）。以 pointer capture 接收水平拖動；`renderAt` 混合自動／手動值並做阻尼，中央 16–85 mm 焦距為模擬數值。高斯權重改變中央刻度伸長與亮度，每五格為主刻度。這是視覺磁吸效果，不等同離散值 snapping 或實體觸覺。
- 採用建議及待驗收：影片時間軸、焦距、音量等精密拖曳。驗收拖動與精確讀值同步、邊界、可逆方向、取消與鍵盤步進，另定義取整規則。

### 09｜液態玻璃流體開關（WebGL2 Liquid Glass Fluid Toggle）

- 來源：[固定版本 HTML](https://github.com/VaneAi888/dinggao-ui/blob/2e40511bdd1ecd35f1777efdffe5926946b95c52/components/09-fluid-toggle/index.html)｜[設計筆記](https://github.com/VaneAi888/dinggao-ui/blob/2e40511bdd1ecd35f1777efdffe5926946b95c52/components/09-fluid-toggle/README.md)｜[作者工作台](https://dinggao.design/design/motion-fluid-toggle)（網址來自上游筆記，未逐頁實際操作）。
- 靜態核對：WebGL2 + Canvas 2D；HTML 21,208 bytes（未壓縮檔案大小，非網路傳輸量）。`setValFromPointer` 根據指標更新手動值，pointerdown/move/up/cancel 及 capture 支援操作；`renderAt` 繪製動態軌道紋理，再以圓角距離場、三色 UV 取樣和形體伸展呈現滑塊。
- 採用建議及待驗收：二元設定開關。真值須由應用層管理，動畫只能反映成功／失敗狀態；驗收快速切換、操作被拒及 reduced-motion 下的可辨識性。

### 10｜3D 陀螺儀光學諧振器（3D Gyroscopic Optical Resonator）

- 來源：[固定版本 HTML](https://github.com/VaneAi888/dinggao-ui/blob/2e40511bdd1ecd35f1777efdffe5926946b95c52/components/10-gyro-resonator/index.html)｜[設計筆記](https://github.com/VaneAi888/dinggao-ui/blob/2e40511bdd1ecd35f1777efdffe5926946b95c52/components/10-gyro-resonator/README.md)｜[作者工作台](https://dinggao.design/design/motion-gyro-resonator)（網址來自上游筆記，未逐頁實際操作）。
- 靜態核對：Canvas 2D（3D 投影）；HTML 16,415 bytes（未壓縮檔案大小，非網路傳輸量）。`projectPoint` 旋轉 3D 點後透視投影；`drawRingPass` 依前後面分批繪製環、刻度與脈衝弧。這是 2D Canvas 模擬空間層次，而不是 WebGL 深度緩衝或景深模糊。
- 採用建議及待驗收：狀態指示、科幻儀表或原創多層光環。驗收環交疊是否有正確遮擋層次、快速移動穩定性，以及靜止時的清楚狀態標示。

### 11｜液態玻璃形變操作膠囊（WebGL2 Liquid Glass Morphing Action Pill）

- 來源：[固定版本 HTML](https://github.com/VaneAi888/dinggao-ui/blob/2e40511bdd1ecd35f1777efdffe5926946b95c52/components/11-liquid-pill/index.html)｜[設計筆記](https://github.com/VaneAi888/dinggao-ui/blob/2e40511bdd1ecd35f1777efdffe5926946b95c52/components/11-liquid-pill/README.md)｜[作者工作台](https://dinggao.design/design/motion-liquid-pill)（網址來自上游筆記，未逐頁實際操作）。
- 靜態核對：WebGL2 + Canvas 2D；HTML 23,400 bytes（未壓縮檔案大小，非網路傳輸量）。`renderAt` 將 5 秒循環分成三個區段，模擬 Deploy、Syncing 及 Complete；`springQuint` 產生形變回彈，動態 Canvas 紋理與 shader 合成玻璃。點擊調整相位偏移，不是真正部署或同步。
- 採用建議及待驗收：異步工作按鈕、提交或同步狀態。保留 loading/success/error/cancel 的實際事件；測試慢任務、錯誤、取消及重複點擊，不可憑動畫自行完成。

### 12｜3D 諧振微點波場（3D Harmonic Micro-Dot Wave Field）

- 來源：[固定版本 HTML](https://github.com/VaneAi888/dinggao-ui/blob/2e40511bdd1ecd35f1777efdffe5926946b95c52/components/12-harmonic-wave/index.html)｜[設計筆記](https://github.com/VaneAi888/dinggao-ui/blob/2e40511bdd1ecd35f1777efdffe5926946b95c52/components/12-harmonic-wave/README.md)｜[作者工作台](https://dinggao.design/design/motion-harmonic-wave)（網址來自上游筆記，未逐頁實際操作）。
- 靜態核對：Canvas 2D（3D 投影）；HTML 12,395 bytes（未壓縮檔案大小，非網路傳輸量）。以 22 × 18＝396 個點的基礎座標，結合主正弦波、副餘弦波與局部高斯隆起，經 yaw/pitch 旋轉、透視投影後逐列由遠到近畫出。指標改變局部起伏及光度。
- 採用建議及待驗收：非必要的背景、AI 互動提示或數據裝飾。驗收點陣密度、文字對比、可見性暫停與低功耗退化；波形不是實測信號。

## 共通工程原理

### 渲染與光學

光學效果採背景紋理與著色器分層的實作方式：先繪底圖，再以距離場（Signed Distance Field，SDF）判斷形體及邊界；利用輪廓方向修正取樣座標，再以不同 RGB 取樣偏移近似色散，最後疊加邊緣高光。這是二維影像空間的光學擬態，不是完整物理光線追蹤，也不代表可以隨意折射任意 DOM。真正的 HTML 文字、輸入、按鈕仍要有語意與焦點。

透視環或點場的 2D 路線則以座標旋轉、透視縮放、前後畫序產生立體感；可避免引入完整 3D 引擎，但交叉幾何遮擋、混色與大量粒子仍需量測。不能把前後畫序誤稱為物理景深（Depth of Field）。

### 時間模型與操作手感

全部 12 檔有 `dampFactor`（指數阻尼）、`requestAnimationFrame` 迴圈及 DPR 上限 2，並限制單步時間差上限 0.05 秒。指數阻尼的概念是讓每秒逼近行為比固定每幀一步更可預測；彈性曲線可用於形變而不應作為實際業務狀態。DPR 2 代表相較 DPR 1 擴大至最多四倍繪圖像素，仍可能佔 GPU／CPU 預算。

將即時 pointer input、目標值、顯示插值值及真實狀態分離。自動展示循環要與正式功能隔離。對照 [MDN requestAnimationFrame](https://developer.mozilla.org/en-US/docs/Web/API/Window/requestAnimationFrame) 可知更新頻率受刷新率與背景頁面策略影響；單靠 `fps: 60` 或 rAF 並不能證明固定 60fps。

### 可移植性與品質風險

固定 HTML 的靜態掃描沒有外部 script src 或 fetch 呼叫，但不是全面資安掃描。所有 12 件註冊 `message` 監聽接受 `DINGGAO_TUNE`，而此處未見 origin/source 驗證，速度輸入只有大於零和非 NaN 檢查，未見有限上界。若移植到嵌入或多視窗宿主，應限制訊息來源、驗證 schema、使用有限數值且限幅；不要直接搬入展示控制通道。

12 件都未見顯式的 cancelAnimationFrame、visibilitychange、prefers-reduced-motion 或 webglcontextlost handler；普通瀏覽器可能在背景暫停 rAF，不等同已有完備生命週期。原型大多將互動寫在 Canvas 指標事件，未見鍵盤事件或 ARIA 標記。這些是固定版本的靜態缺口提示，不是漏洞可利用性的證明或所有瀏覽器的失效結論。

正式產品可選 DOM + CSS/SVG（簡單狀態）、Canvas 2D（中等運動複雜度）或 WebGL2（可取樣的光學形變），先確保功能可用再增加視覺效果。原生應用應評估原生 Canvas、GPU 或已採用的 UI 繪圖系統，而非為一個動效直接加入完整 WebView。

## 可重現的採用與驗收流程（建議，未執行）

1. 從以上固定版本連結核對 Git tree、LICENSE、HTML 與筆記；僅使用來源合法的素材。以隔離、無憑證的瀏覽器開啟來源檔案，先檢查是否嘗試網路請求與 console error。
2. 記錄瀏覽器、裝置、視窗、CSS 尺寸、DPR、刷新率，分別採集靜止、持續滑動、快速連點、離開／返回、resize 與背景恢復；測量主執行緒與 GPU 幀時間、P50/P95/P99、long task、記憶體；不只報平均 FPS。
3. 建立等畫質 A/B：簡單 DOM/CSS 或 Canvas 路線對比光學版本。在 60 Hz 目標下以 16.67 ms 作參考幀預算，實際接受門檻由宿主決定；固定畫面與交互路徑，至少三次暖機重複，保留原始數據。
4. 測試 360/390/768/1440 像素視窗、觸控、鍵盤、螢幕閱讀器、縮放、高對比及 [降低動態偏好](https://developer.mozilla.org/en-US/docs/Web/CSS/Reference/At-rules/@media/prefers-reduced-motion)。WebGL2 不可用／context lost 應回退至清楚的靜態或 2D 元件；離頁、元件卸載應停迴圈並回收 GPU 資源。
5. 任何使用真實值、完成狀態或通知的元件，都以可驗證的應用模型綁定；外觀動畫不得觸發業務成功。壓力測試連續操作、取消、錯誤及最小／最大值。
6. AI 輔助移植時提供原始碼的固定引用、要保留的技術行為、目標框架、無障礙要求、畫質與效能預算。只採用需要的機制，使用自有視覺識別；審查修改範圍與失敗回退，避免把作者原型中的假資料或控制通道帶進生產。

## 權利與研究結論

上游固定版本 LICENSE 明確給予這 12 個公開元件 MIT 授權；若複製或散布其軟體或實質部分，仍需保留原著作權及授權聲明。Pro 元件和其他官網新增商業作品排除在此外；預覽可進入不代表授權可複製，站內的禁止再散布條款也不能直接外推到另行以 MIT 發行的原始碼。本次僅收錄自行撰寫的技術研究、固定版本來源與作者工作台連結，未鏡像原始碼、GIF、商標或 Pro 資產，也未在文章中自動嵌入第三方執行內容。

適合優先研究：04／08 的精密輸入、10／12 的低依賴投影和 01／03／07／09 的光學距離場；其餘同樣具備實用研究價值。這是採用優先序建議，並非實測排名。正式使用前需要逐件完成權利、宿主整合、互動、可及性及效能 Gate。

## 其他原始技術文件

- [MDN WebGL2RenderingContext](https://developer.mozilla.org/en-US/docs/Web/API/WebGL2RenderingContext)
- [MDN requestAnimationFrame](https://developer.mozilla.org/en-US/docs/Web/API/Window/requestAnimationFrame)
- [MDN prefers-reduced-motion](https://developer.mozilla.org/en-US/docs/Web/CSS/Reference/At-rules/@media/prefers-reduced-motion)

最後核對日期：2026-12-07。所有數量與版本均屬此日的來源快照。效能 benchmark：NOT RUN。
