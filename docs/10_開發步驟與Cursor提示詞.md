# 10 開發步驟與 Cursor 提示詞

　　每一步把「提示詞」整段貼進 Cursor Agent。完成後依「驗收」逐項確認，通過才進下一步。每一步結束都 commit 一次，commit 訊息寫步驟編號。

---

## 步驟 1：專案骨架

**提示詞**

```
請讀 README.md、.cursor/rules/ 與 docs/01、docs/02。
用 Vite 建立 React 19 + TypeScript 專案，加入 Tailwind CSS v4、Zustand、zod、Vitest。
建立 docs/02 第 1 節的資料夾：src/domain、src/ai、src/demo、src/ui、src/store、api/。
全域字型依 00-project.mdc 設定。
畫面先做三欄空殼：左側手機外框（寬 420px）、中間後台面板、上方控制台列；右上角固定顯示「Demo 示意資料」。
加入 npm scripts：dev、build、test、test:live。
```

**驗收**

- `npm run dev` 看得到三欄空殼與「Demo 示意資料」。
- `npm run build`、`npm run test` 都通過（此時可以只有一個範例測試）。

---

## 步驟 2：型別與種子資料

**提示詞**

```
請讀 docs/03 與 seed/ 的所有 JSON。
把 docs/03 的型別寫進 src/domain/types.ts，並為每個型別寫對應的 zod schema（src/domain/schemas.ts）。
寫 src/domain/loadSeed.ts：讀入 seed/ 並以 zod 驗證，驗證失敗要清楚指出哪個檔案哪個欄位。
寫 src/domain/calendar.ts：dayToDate、weekRange(day)、periodOf(day)，依 docs/04 第 1 節。
為 loadSeed 與 calendar 寫測試：第 40 天是週六；第 40 天所在週為第 35–41 天；第 25 天是週五。
```

**驗收**

- 種子資料全部通過驗證。
- 日曆測試通過。

---

## 步驟 3：規則引擎

**提示詞**

```
請讀 docs/04，在 src/domain/ 實作 gate.ts、ranking.ts、levels.ts、anomalies.ts、points.ts，全部是純函式。
ranking 的 semantic 因子先用關鍵字重疊率實作（不呼叫 API），保留介面讓步驟 5 換成 embedding。
寫 src/domain/replay.ts：buildStateAtDay(day) 依 docs/06 第 1 節，從 seed 與 seed/events.json 重建狀態。
依 docs/04 第 4 節與第 6 節的兩張表、docs/07 的主線測試，以及 T02、T03、T07、T08、T09、T10、T12、T13 寫測試。
不要修改測試的預期值；結果不符時，回報是哪一條規則和規格不一致。
```

**驗收**

- 毛毛飼主分級：綠、橘、黃、黃、綠、綠。
- 第 22 天王伯伯排名第一；第 40 天 G5、G6 未通過。
- 第 90 天：22 次、550 分鐘、800 點。

---

## 步驟 4：API 與安全層

**提示詞**

```
請讀 docs/02 第 2、4、5 節、docs/05 的「共通規格」「guards.ts」「templates.ts」，以及 .cursor/rules/10-ai-safety.mdc。
建立 Vercel Serverless Functions：api/llm.ts、api/embed.ts、api/stt.ts。供應商由環境變數決定，寫成 adapter，API key 不得出現在前端。
建立 src/ai/callLLM.ts：讀 prompts/ 檔案、送出、8 秒逾時、zod 驗證、重試一次、失敗回傳 fallback 並寫 AuditLog。
建立 src/ai/guards.ts（preCheck、checkUserFacingText）與 src/ai/templates.ts（docs/05 列的 7 個範本，OFFICIAL_NOTICE 常數）。
寫 T04、T05、T06、T11、T14 的測試，以及「所有範本通過 checkUserFacingText」的測試。
建立 .env.example，列出 docs/02 第 5 節的變數。
```

**驗收**

- 沒有設定 API key 時，App 仍能啟動，AI 步驟走 fallback。
- 範本全部通過禁用詞檢查；需附官方提示的範本都有附上。

---

## 步驟 5：三個 AI 模組

**提示詞**

```
請讀 docs/05 與 prompts/ 全部檔案。
在 src/ai/ 實作 moduleA.ts（登錄擷取＋追問＋TimeSlot 解析）、moduleC.ts（C1 訊號擷取 → domain/levels → C2 回覆）、moduleB.ts（domain/gate、domain/ranking → LLM 推薦理由 → factKeys 驗證）。
C1 的 quote 必須是原訊息子字串，不是就丟棄。B 的 factKeys 任一不存在，就改用 templates.matchReasons。
ranking 的 semantic 改為呼叫 /api/embed，結果快取在 store；沒有 key 時退回關鍵字重疊率。
建立 src/ai/orchestrator.ts：依對話狀態分派到 A、B、C、D，所有使用者可見文字都經過 checkUserFacingText。
在 tests/fixtures/ 放入 C1 與 A 的固定輸出（以 scenario.json 的輸入為準），用來寫可重現的測試。
寫 T01、T03、T15 的測試。
```

**驗收**

- 以 fixtures 跑第 21 天：橘級，4 個負向訊號都有原句，行動為散步、訓練師、里長三項，回覆末尾有官方提示。
- 以 fixtures 跑第 22 天：推薦理由 3 點、注意事項 2 點，factKeys 全部存在。

---

## 步驟 6：手機聊天畫面

**提示詞**

```
請讀 docs/01 第 3 節、docs/08 第 2、4 節。
在 src/ui/phone/ 做模擬 LINE 的聊天畫面：上方顯示帳號名稱「村里毛孩」與目前角色；對話氣泡（使用者靠右、系統靠左）；
輸入框旁有按住說話的語音按鈕；系統訊息若附官方提示，以分隔線隔開、同字級顯示。
選項類訊息（例如狀態 1／2／3、點數三種用途）用大按鈕呈現，按鈕寫完整動詞。
長者角色（王伯伯、林阿嬤）字級 20px。
系統訊息出現前顯示「輸入中…」動畫，即時模式最長 8 秒。
```

**驗收**

- 在 1920×1080 投影下，手機畫面的字從會場後排看得清楚（字級不小於 18px）。
- 官方提示和建議在同一個氣泡內。

---

## 步驟 7：後台

**提示詞**

```
請讀 docs/01 第 3 節與 docs/06 第 3 節的「後台要顯示」欄。
在 src/ui/admin/ 做後台，依目前步驟自動切換卡片：
資料卡（欄位逐一出現的動畫）、安全閘門清單（通過／未通過，同時寫文字，不只靠顏色）、
排序分數拆解（五個因子的橫條）、照護支持等級（等級文字＋引用原句＋人工聯繫期限）、
陪伴紀錄與點數帳本、異常提示待辦（可按「確認為重複」）、90 天吃力度折線圖。
等級顏色：綠 #3E8E5E、黃 #C9A227、橘 #D9622B、紅 #B42318；底色用淺色，方便投影與列印。
```

**驗收**

- 第 21 天步驟播放後，後台顯示橘級、4 個原句與「48 小時內」。
- 第 40 天顯示 G5、G6 未通過，並列出替代推薦小黑。

---

## 步驟 8：情境播放器、錄製與語音

**提示詞**

```
請讀 docs/06 與 seed/scenario.json。
在 src/demo/ 實作控制台：天數按鈕、角色切換、播放下一句、即時／回放／混合模式、錄製下載、重置、快捷鍵。
跳天使用 domain/replay.buildStateAtDay。
回放以「步驟 id + 輸入文字雜湊」查 recordings.json；找不到用 scenario.json 的 fallbackReply。
語音步驟：若 seed/audio/ 有對應錄音就播放後送 /api/stt；沒有錄音就直接顯示轉寫文字。STT 信心值低於 0.7 時，請使用者確認轉寫（T15）。
```

**驗收**

- 回放模式下拔掉網路，5 分鐘版本（docs/06 第 4 節）可以完整演完。
- 連續按兩次同一天的按鈕，畫面結果相同。

---

## 步驟 9：測試、錄製與部署

**提示詞**

```
請跑 npm run test，修正失敗項目（不得修改預期值）。
設定 API key 後切到即時模式，依 scenario.json 從第 1 天播到第 90 天，開啟錄製，存成 recordings.json 並放進專案。
執行 npm run test:live，輸出 test-report.json。
部署到 Vercel，環境變數只設在 Vercel 專案設定中。
在 README 補上：部署網址、如何切換模式、上台前檢查清單。
```

**驗收**

- T01–T15 與主線測試全數通過。
- 部署網址在手機與投影電腦都能開啟；回放模式不需網路也能演完。

---

## 上台前檢查清單

- 模式切到回放；控制台的快捷鍵可用。
- 投影解析度 1920×1080，瀏覽器全螢幕，縮放 100%。
- 準備評審現場輸入的兩個情境（docs/06 第 5 節），先在即時模式試一次。
- 同時備好 2 分鐘錄影檔，放在桌面。
