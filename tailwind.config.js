/** @type {import('tailwindcss').Config} */
export default {
  darkMode: 'class',
  content: ['./index.html', './src/**/*.{ts,tsx}'],
  theme: {
    extend: {
      colors: {
        // Identitas Visual Resmi HIMKI: Deep Teal & Warm Teak Gold
        navy: {
          DEFAULT: '#0D6E62',
          50: '#EEF7F5',
          100: '#D1ECE7',
          200: '#A3D9CF',
          300: '#6EC2B5',
          400: '#2DD4BF',
          500: '#0D6E62',
          600: '#095249',
          700: '#0B5E54',
          800: '#08473F',
          900: '#06332D',
          950: '#0D1917',
        },
        gold: {
          DEFAULT: '#D4A338',
          50: '#FCF7E8',
          100: '#F7E9C4',
          200: '#EED48E',
          300: '#E3BC5A',
          400: '#D4A338',
          500: '#C4912A',
          600: '#A2741F',
          700: '#7E5918',
        },
        himki: {
          teal: '#0D6E62',
          tealHover: '#095249',
          deep: '#0B5E54',
          deepDark: '#08473F',
          gold: '#D4A338',
          sage: '#4D8B7A',
          terracotta: '#B86B35',
          cream: '#F9F6F0',
          canvas: '#F7F8F6',
          darkBg: '#0D1917',
          darkCard: '#132421',
          darkBorder: '#1F3834',
        },
      },
      fontFamily: {
        sans: ['Inter', 'ui-sans-serif', 'system-ui', 'sans-serif'],
      },
    },
  },
  plugins: [],
}
