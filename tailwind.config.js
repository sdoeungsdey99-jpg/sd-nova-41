/** @type {import('tailwindcss').Config} */
module.exports = {
  content: [
    './index.html',
    './app.js',
    './dataService.js',
    './shared/**/*.js'
  ],
  darkMode: 'class',
  theme: {
    extend: {
      fontFamily: {
        sans: ['"Kantumruy Pro"', '-apple-system', 'BlinkMacSystemFont', '"SF Pro Text"', '"Plus Jakarta Sans"', 'sans-serif'],
        mono: ['"SF Mono"', 'Menlo', 'Monaco', 'Consolas', 'monospace']
      },
      colors: {
        ios: {
          bg: '#070D18',
          card: '#0F1B2E',
          border: '#1E2D4A',
          orange: '#F97316',
          amber: '#F59E0B',
          blue: '#1877F2',
          abaBlue: '#007AFF',
          emerald: '#10B981',
          rose: '#F43F5E'
        }
      }
    }
  },
  safelist: [
    'hidden', 'block', 'flex', 'inline-flex', 'grid',
    'text-emerald-400', 'text-amber-400', 'text-rose-400', 'text-blue-400', 'text-orange-400',
    'bg-emerald-500/15', 'bg-amber-500/15', 'bg-rose-500/15', 'bg-blue-500/15', 'bg-orange-500/15'
  ]
};
