/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{js,ts,jsx,tsx}'],
  theme: {
    extend: {
      colors: {
        mfsDark: '#628d3d',
        mfsLight: '#6ca843',
        mfsBg: '#e6e6e6',
      },
    },
  },
  plugins: [],
};

