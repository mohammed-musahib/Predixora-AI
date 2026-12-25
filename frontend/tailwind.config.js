/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{js,ts,jsx,tsx}'],
  theme: {
    extend: {
      fontFamily: {
        display: ['Manrope', 'Inter', '-apple-system', 'BlinkMacSystemFont', 'sans-serif'],
        sans: ['Inter', '-apple-system', 'BlinkMacSystemFont', 'Segoe UI', 'sans-serif'],
        mono: ['ui-monospace', 'SFMono-Regular', 'Menlo', 'Consolas', 'monospace'],
      },
      colors: {
        paper: '#F5F5F0',
        surface: '#FFFFFF',
        ink: '#20262D',
        muted: '#68717C',
        copper: {
          DEFAULT: '#D97736',
          hover: '#C26427',
          soft: '#FBF1E9',
          border: '#EED0B8',
        },
        navy: {
          DEFAULT: '#172B3A',
          light: '#223B4E',
          dark: '#101F2A',
        },
        line: '#E3E5E7',
        ok: {
          DEFAULT: '#27845A',
          soft: '#ECF6F1',
          border: '#BFE0CF',
        },
        warn: {
          DEFAULT: '#D99A28',
          soft: '#FCF6E9',
          border: '#EED7A8',
        },
        danger: {
          DEFAULT: '#C74747',
          soft: '#FBEFEF',
          border: '#EBC4C4',
        },
      },
      boxShadow: {
        hairline: '0 1px 2px rgba(23, 43, 58, 0.04)',
        popover: '0 8px 24px rgba(23, 43, 58, 0.10)',
      },
    },
  },
  plugins: [],
}
