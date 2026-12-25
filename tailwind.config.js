/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{ts,tsx}'],
  theme: {
    extend: {
      colors: {
        forest: { DEFAULT: '#2F855A', dark: '#22643F', light: '#48A673' },
        mint: { DEFAULT: '#A7E8C3', light: '#D5F5E3' },
        cream: { DEFAULT: '#FFF5DF', dark: '#F3E3BC' },
        gold: { DEFAULT: '#FFC857', dark: '#E0A325' },
        sky: { DEFAULT: '#A7D8F0', dark: '#6FB6DB' },
        brown: { DEFAULT: '#A66B3F', dark: '#7D4D2A' },
      },
      fontSize: { xs: ['0.82rem', '1.5'], sm: ['0.92rem', '1.6'] },
      fontFamily: {
        display: ['Mitr', '"IBM Plex Sans Thai Looped"', 'system-ui', 'sans-serif'],
        sans: ['"IBM Plex Sans Thai Looped"', 'Sarabun', 'system-ui', 'sans-serif'],
      },
    },
  },
  plugins: [],
};
