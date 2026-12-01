/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{ts,tsx}'],
  theme: {
    extend: {
      colors: {
        ivory: '#FAF8F4',
        ink: '#1C1A17',
        accent: '#B45B3E',
        hairline: '#E5DFD6',
        muted: '#6F6860',
      },
      fontFamily: {
        display: ['Georgia', '"Iowan Old Style"', 'serif'],
        sans: ['-apple-system', 'BlinkMacSystemFont', '"Segoe UI"', 'Roboto', 'sans-serif'],
      },
      maxWidth: {
        shell: '1200px',
      },
    },
  },
  plugins: [],
};
