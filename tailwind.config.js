/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{ts,tsx}'],
  theme: {
    extend: {
      colors: {
        canvas: '#f6f5f0',
        surface: '#ffffff',
        muted: '#efede6',
        line: '#e2dfd5',
        'line-strong': '#cfc9bc',
        ink: '#1b2420',
        'ink-2': '#53605a',
        'ink-3': '#7b8781',
        forest: '#1e3a2f',
        'forest-hover': '#162b23',
        'forest-soft': '#e6efe9',
        ember: '#d95d39',
        'ember-hover': '#be4d2c',
        'ember-soft': '#fbece7',
        ok: '#2e7d52',
        warn: '#b86e00',
        danger: '#b83227',
      },
      fontFamily: {
        sans: [
          '-apple-system',
          'BlinkMacSystemFont',
          '"PingFang SC"',
          '"Hiragino Sans GB"',
          '"Microsoft YaHei"',
          'Inter',
          'sans-serif',
        ],
        mono: ['ui-monospace', 'SFMono-Regular', 'Menlo', 'Monaco', 'Consolas', 'monospace'],
      },
      borderRadius: {
        sm: '8px',
        DEFAULT: '8px',
        md: '12px',
        lg: '16px',
      },
      boxShadow: {
        card: '0 1px 3px rgba(27, 36, 32, 0.05)',
        lift: '0 8px 24px rgba(27, 36, 32, 0.08)',
        modal: '0 18px 44px rgba(27, 36, 32, 0.16)',
      },
      maxWidth: {
        page: '1180px',
      },
    },
  },
  plugins: [],
}
