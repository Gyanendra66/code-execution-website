/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{ts,tsx}'],
  darkMode: 'class',
  theme: {
    extend: {
      // Quiet, "scientific instrument" palette — desaturated slates with one
      // muted sage accent. Never saturated.
      colors: {
        surface: {
          DEFAULT: '#0a0d12',
          panel: '#10141a',
          raised: '#161b22',
          subtle: '#1c2128',
          border: '#232830',
          'border-strong': '#2d333c',
        },
        ink: {
          DEFAULT: '#c9ced6',
          strong: '#e4e7ec',
          muted: '#8b9099',
          dim: '#5a6068',
        },
        accent: {
          DEFAULT: '#8aaa9c',
          hover: '#9bbcae',
          dim: '#5a6f66',
        },
        // Muted earth tones for statuses — keep these together so the palette
        // remains internally consistent.
        ok: '#7fa089',
        warn: '#b89a6e',
        bad: '#a07a78',
      },
      fontFamily: {
        sans: ['Inter', 'ui-sans-serif', 'system-ui', 'sans-serif'],
        mono: [
          'JetBrains Mono',
          'IBM Plex Mono',
          'ui-monospace',
          'SFMono-Regular',
          'Menlo',
          'monospace',
        ],
        display: ['Inter', 'ui-sans-serif', 'system-ui', 'sans-serif'],
      },
      letterSpacing: {
        wider: '0.08em',
        widest: '0.18em',
      },
      boxShadow: {
        soft: '0 18px 40px -28px rgba(0,0,0,0.75), 0 1px 0 rgba(255,255,255,0.02) inset',
        ring: '0 0 0 1px rgba(138,170,156,0.18)',
      },
      backgroundImage: {
        'grid-faint':
          'linear-gradient(to right, rgba(255,255,255,0.025) 1px, transparent 1px), linear-gradient(to bottom, rgba(255,255,255,0.025) 1px, transparent 1px)',
        'noise':
          "url(\"data:image/svg+xml;utf8,<svg xmlns='http://www.w3.org/2000/svg' width='180' height='180'><filter id='n'><feTurbulence type='fractalNoise' baseFrequency='0.9' numOctaves='2'/><feColorMatrix values='0 0 0 0 1 0 0 0 0 1 0 0 0 0 1 0 0 0 0.04 0'/></filter><rect width='100%' height='100%' filter='url(%23n)'/></svg>\")",
      },
      keyframes: {
        'fade-in': {
          '0%': { opacity: '0', transform: 'translateY(2px)' },
          '100%': { opacity: '1', transform: 'translateY(0)' },
        },
        'rise-in': {
          '0%': { opacity: '0', transform: 'translateY(8px) scale(0.985)' },
          '60%': { opacity: '1', transform: 'translateY(-1px) scale(1.005)' },
          '100%': { opacity: '1', transform: 'translateY(0) scale(1)' },
        },
        'slide-in-right': {
          '0%': { transform: 'translateX(20px)', opacity: '0' },
          '60%': { transform: 'translateX(-3px)', opacity: '1' },
          '100%': { transform: 'translateX(0)', opacity: '1' },
        },
        pulse: {
          '0%, 100%': { opacity: '0.55' },
          '50%': { opacity: '1' },
        },
      },
      animation: {
        // Custom cubic-bezier curves that mimic critically-damped springs.
        'fade-in': 'fade-in 200ms cubic-bezier(0.16, 1, 0.3, 1) both',
        'rise-in': 'rise-in 320ms cubic-bezier(0.34, 1.45, 0.6, 1) both',
        'slide-in-right': 'slide-in-right 280ms cubic-bezier(0.34, 1.4, 0.6, 1) both',
        'soft-pulse': 'pulse 2.4s ease-in-out infinite',
      },
    },
  },
  plugins: [],
};
