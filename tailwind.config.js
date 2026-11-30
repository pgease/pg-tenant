/** @type {import('tailwindcss').Config} */
export default {
  darkMode: 'class',
  content: [
    "./index.html",
    "./src/**/*.{js,ts,jsx,tsx}",
  ],
  theme: {
    extend: {
      colors: {
        primary: {
          DEFAULT: '#0F766E',
          dark: '#115E59',
          light: '#14B8A6',
          50: '#F0FDFA',
          100: '#CCFBF1',
          500: '#14B8A6',
          600: '#0F766E',
          700: '#115E59',
        },
        accent: {
          DEFAULT: '#FFD166',
          hover: '#FFC84A',
          light: '#FFF5DC',
        },
        brandText: {
          DEFAULT: '#1F2937',
          muted: '#6B7280',
          light: '#9CA3AF',
        },
        surface: {
          DEFAULT: '#FFFFFF',
          muted: '#F9FAFB',
          subtle: '#F3F4F6',
        }
      },
      fontFamily: {
        outfit: ['Outfit', 'sans-serif'],
        poppins: ['Poppins', 'sans-serif'],
      },
      minHeight: {
        14: '3.5rem',
      },
      boxShadow: {
        'tab-bar': '0 -2px 10px rgba(0, 0, 0, 0.05)',
        'card-soft': '0 2px 8px -2px rgba(0, 128, 128, 0.08), 0 1px 4px -1px rgba(0, 0, 0, 0.04)',
      },
      spacing: {
        'safe-top': 'env(safe-area-inset-top)',
        'safe-bottom': 'env(safe-area-inset-bottom)',
      }
    },
  },
  plugins: [],
}
