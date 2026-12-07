/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{js,jsx}'],
  future: {
    hoverOnlyWhenSupported: true,
  },
  theme: {
    extend: {
      fontFamily: {
        display: ['"Bricolage Grotesque"', 'ui-sans-serif', 'system-ui', 'sans-serif'],
        sans: ['"Public Sans"', 'ui-sans-serif', 'system-ui', 'sans-serif'],
        mono: ['"JetBrains Mono"', 'ui-monospace', 'monospace'],
      },
      colors: {
        porcelain: '#faf9f6',
        stoneink: '#12181a',
        petrol: {
          50: '#eef7f6',
          100: '#d5ece9',
          200: '#aed8d3',
          700: '#0f5c5c',
          800: '#0c4a4a',
          900: '#0a3335',
          950: '#062022',
        },
      },
    },
  },
  plugins: [],
};
