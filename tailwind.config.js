/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{js,jsx}'],
  theme: {
    extend: {
      colors: {
        // BloodBridge Healthcare Startup Palette
        navbar: '#FFFFFF',
        primary: {
          DEFAULT: '#A61E32', // Primary Deep Crimson
          dark: '#881627',
          light: '#D94352', // Coral Red
        },
        crimson: '#A61E32',
        coral: '#D94352',
        softpink: '#FFF1F2',
        blush: '#F7F8FA', // Light Grey Canvas
        surface: '#F7F8FA',
        card: '#FFFFFF',
        heading: '#263238', // Dark Charcoal
        ink: '#263238',
        alert: '#FFF1F2', // Soft Pink
        success: {
          DEFAULT: '#2E9B65', // Success Green
          light: '#ECFDF5',
        },
      },
      fontFamily: {
        sans: ['Inter', 'system-ui', 'Avenir', 'Helvetica', 'Arial', 'sans-serif'],
        display: ['Plus Jakarta Sans', 'Inter', 'system-ui', 'sans-serif'],
      },
      boxShadow: {
        card: '0 1px 2px rgba(38, 50, 56, 0.04), 0 8px 24px -4px rgba(38, 50, 56, 0.06)',
        'card-hover': '0 4px 12px rgba(166, 30, 50, 0.08), 0 16px 32px -8px rgba(38, 50, 56, 0.1)',
        glow: '0 10px 30px -5px rgba(166, 30, 50, 0.28)',
      },
      keyframes: {
        floatSlow: {
          '0%, 100%': { transform: 'translateY(0px)' },
          '50%': { transform: 'translateY(-12px)' },
        },
        floatBubble: {
          '0%': { transform: 'translateY(0px) scale(0.95)', opacity: '0.35' },
          '50%': { transform: 'translateY(-18px) scale(1.05)', opacity: '0.75' },
          '100%': { transform: 'translateY(-36px) scale(0.9)', opacity: '0' },
        },
        ecgPulse: {
          '0%': { strokeDashoffset: '460' },
          '100%': { strokeDashoffset: '0' },
        },
        softPulse: {
          '0%, 100%': { transform: 'scale(1)', opacity: '0.6' },
          '50%': { transform: 'scale(1.08)', opacity: '0.25' },
        },
      },
      animation: {
        'float-slow': 'floatSlow 5s ease-in-out infinite',
        'float-bubble': 'floatBubble 4.2s ease-in-out infinite',
        'ecg-pulse': 'ecgPulse 3.5s linear infinite',
        'soft-pulse': 'softPulse 3.2s ease-in-out infinite',
      },
    },
  },
  plugins: [],
}
