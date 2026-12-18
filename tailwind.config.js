/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{ts,tsx}'],
  theme: {
    extend: {
      colors: {
        moss: {
          50: '#f3f6f2',
          100: '#e3ebe0',
          200: '#c6d7c1',
          300: '#9fbb97',
          400: '#75996c',
          500: '#567d4d',
          600: '#42623b',
          700: '#364f31',
          800: '#2d4029',
          900: '#263623',
        },
      },
      fontFamily: {
        sans: ['-apple-system', 'BlinkMacSystemFont', 'Segoe UI', 'PingFang SC', 'Hiragino Sans GB', 'Microsoft YaHei', 'sans-serif'],
        mono: ['ui-monospace', 'SFMono-Regular', 'Menlo', 'monospace'],
      },
    },
  },
  plugins: [],
}
