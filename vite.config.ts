import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import { viteSingleFile } from 'vite-plugin-singlefile'

// 單檔輸出：dist/index.html 可直接開啟或發布成連結
export default defineConfig({
  plugins: [react(), viteSingleFile()],
  build: { target: 'es2020' },
  test: { environment: 'node' },
} as any)
