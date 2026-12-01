# 毛孩在這里｜Demo 原型

2026 法國皇家 AI for Pets 創新徵件計畫，團隊「u你真好」。人物與資料皆為虛構。

## 這是什麼

一個網頁版 Demo，畫面分三欄：

- 左：情境腳本。按「播放下一句」依序播放第 1、7、21、22、25、40、41、60、75、90 天。
- 中：手機 LINE 畫面。可切換陳先生、王伯伯、林阿嬤、李小姐、許奶奶；也可以直接打字試系統怎麼回。
- 右：管理後台。資料卡（模組 A）、關懷分級（模組 C）、安全把關與媒合（模組 B）、陪伴與點數（模組 D）、毛孩安心卡。

上方可選版本：完整版、決選版含安心卡、決選版、錄影精華。

鍵盤：→ 或空白鍵播放；1–9、0 跳到各天；R 從頭開始。

## 執行

```
npm install
npm run dev      # 開發
npm test         # 規則測試（22 項）
npm run build    # 輸出單一檔案 dist/index.html，可直接開啟或上傳
```

## 程式結構

```
src/domain/    規則（純函式，不呼叫 API）：日曆、安全把關 gate、排序 rank、
               分級 classify、點數 computePoints、異常 detectAnomalies、安心卡
src/ai/        guards.ts：紅級、健康、產品詢問的固定範本與禁用字眼檢查
               provider.ts：回覆來源（目前為預寫回覆；保留即時模式接口）
src/demo/      scenario.ts 情境腳本；engine.ts 依天數重建狀態並套用每一步的效果；
               freeInput.ts 評審現場輸入
src/ui/        Phone.tsx 手機畫面；AdminPanel.tsx 管理後台
src/data/      種子資料（JSON）與許奶奶、阿福的資料
api/llm.ts     Vercel 函式範本：保管金鑰、轉發到語言模型
docs/          開發文件（PRD、架構、資料模型、規則、AI 模組規格、測試情境…）
prompts/       各模組的提示詞
```

## 接上語言模型

目前所有回覆都來自 `src/demo/scenario.ts` 的預寫內容，判斷則全部由 `src/domain` 的規則計算，所以 Demo 每次結果都一樣。

要改成即時模式：

1. 部署到 Vercel，設定環境變數 `LLM_PROVIDER`（anthropic 或 openai）、`LLM_MODEL`、`LLM_API_KEY`。
2. 在 `index.html` 加上 `<script>window.MAOHAI_LLM_ENDPOINT = '/api/llm'</script>`。
3. 頁面右上角的模式開關就能切到「即時（語言模型）」。8 秒沒回應或格式不符時，自動退回預寫回覆。

語言模型只負責理解口語、把程式決定的行動寫成好讀的句子；安全把關、分級、點數一律由規則決定。紅級、健康症狀、產品詢問一律用固定範本。

## 尚待補上

- 語音：目前以「語音」標示並顯示轉寫文字，尚未接語音轉文字服務。
- 模組 A、C 的欄位與訊號擷取：情境步驟使用預先整理好的結果；現場輸入時用關鍵詞擷取（`extractSignalsByKeyword`），接上語言模型後可改用 `prompts/` 的提示詞。
- 模型版本、供應商與授權條件：填入 `docs/09_AI資源揭露_範本.md` 與簡報附錄 A1。
