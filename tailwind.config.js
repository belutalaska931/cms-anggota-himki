/** @type {import('tailwindcss').Config} */
export default {
  darkMode: 'class',
  content: ['./index.html', './src/**/*.{ts,tsx}'],
  theme: {
    extend: {
      colors: {
        navy: {
          DEFAULT: '#0F2C59',
          50: '#EEF3FB',
          100: '#D6E2F5',
          200: '#A9C1E8',
          300: '#7C9FDA',
          400: '#4A74BE',
          500: '#24508F',
          600: '#173F75',
          700: '#0F2C59',
          800: '#0B2145',
          900: '#071630',
          950: '#040D1E',
        },
        gold: {
          DEFAULT: '#C59B27',
          50: '#FBF6E6',
          100: '#F5E9BF',
          200: '#EBD58A',
          300: '#DEBD54',
          400: '#D1A93A',
          500: '#C59B27',
          600: '#A37F1E',
          700: '#7F6118',
        },
      },
      fontFamily: {
        sans: ['Inter', 'ui-sans-serif', 'system-ui', 'sans-serif'],
      },
    },
  },
  plugins: [],
}
