export default {
  darkMode: 'class',
  content: ['./index.html', './src/**/*.{js,jsx}'],
  theme: {
    extend: {
      colors: {
        navy: {
          DEFAULT: '#142D49',
          50: '#EEF3F8',
          100: '#D6E2EE',
          600: '#1D4168',
          700: '#142D49',
          800: '#0F233A',
          900: '#0B192B'
        },
        gold: {
          DEFAULT: '#C6A15B',
          50: '#FAF6EE',
          100: '#F2E7CF',
          500: '#C6A15B',
          600: '#AC8843',
          700: '#8B6D33'
        }
      },
      fontFamily: {
        sans: ['"Plus Jakarta Sans"', 'system-ui', '-apple-system', 'sans-serif'],
        mono: ['"JetBrains Mono"', 'ui-monospace', 'SFMono-Regular', 'monospace']
      }
    }
  },
  plugins: []
};
