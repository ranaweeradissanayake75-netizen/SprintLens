/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{js,jsx}'],
  theme: {
    extend: {
      // A restrained, professional palette: greys for structure, with three
      // semantic tones used only to convey risk severity.
      colors: {
        ink: {
          50: '#f8f9fa',
          100: '#f1f3f5',
          200: '#e6e8eb',
          300: '#d3d7dc',
          400: '#a7aeb7',
          500: '#7b838f',
          600: '#585f6a',
          700: '#3d434c',
          800: '#272b31',
          900: '#16191d',
        },
        risk: {
          high: '#b42318',
          medium: '#b54708',
          low: '#186c47',
        },
      },
      fontFamily: {
        sans: ['Inter', 'Segoe UI', 'system-ui', 'sans-serif'],
      },
      boxShadow: {
        card: '0 1px 2px rgba(16, 24, 40, 0.05)',
      },
    },
  },
  plugins: [],
};
