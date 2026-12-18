import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

// base 从环境变量读取，默认根路径。
// 部署到 user.github.io/repo/ 时设置 BASE_PATH=/repo/ 或 VITE_BASE=/repo/。
export default defineConfig({
  base: process.env.VITE_BASE ?? '/',
  plugins: [react()],
})
