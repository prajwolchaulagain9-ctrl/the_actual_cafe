import type { Config } from 'tailwindcss'

const config: Config = {
  darkMode: 'class',
  content: [
    './app/**/*.{js,ts,jsx,tsx,mdx}',
    './components/**/*.{js,ts,jsx,tsx,mdx}',
  ],
  theme: {
    extend: {
      colors: {
        saffron: {
          DEFAULT: 'var(--saffron)',
          light: 'var(--saffron-light)',
          dark: 'var(--saffron-dark)',
        },
        forest: {
          DEFAULT: 'var(--forest)',
          light: 'var(--forest-light)',
          dark: 'var(--forest-dark)',
        },
        turmeric: {
          DEFAULT: 'var(--turmeric)',
          light: 'var(--turmeric-light)',
        },
        crimson: {
          DEFAULT: 'var(--crimson)',
          light: 'var(--crimson-light)',
        },
        ink: {
          DEFAULT: 'var(--ink)',
          soft: 'var(--ink-soft)',
        },
        paper: {
          DEFAULT: 'var(--paper)',
          dark: 'var(--paper-dark)',
        },
        border: {
          DEFAULT: 'var(--border)',
          strong: 'var(--border-strong)',
        },
        overlay: 'var(--overlay)',
      },
      spacing: {
        xs: '4px',
        sm: '8px',
        md: '12px',
        lg: '16px',
        xl: '24px',
        '2xl': '32px',
        '3xl': '48px',
        '4xl': '64px',
      },
      borderRadius: {
        sm: '8px',
        md: '12px',
        lg: '16px',
        xl: '20px',
        '2xl': '24px',
        pill: '999px',
      },
      boxShadow: {
        card: '0 2px 8px rgba(28,18,8,0.08)',
        elevated: '0 8px 24px rgba(28,18,8,0.12)',
        'bottom-bar': '0 -4px 16px rgba(28,18,8,0.08)',
      },
      fontFamily: {
        satoshi: ['Satoshi', 'Inter', 'Helvetica Neue', 'Arial', 'sans-serif'],
        fraunces: ['var(--font-fraunces)', 'Georgia', 'serif'],
        'dm-sans': ['var(--font-dm-sans)', 'sans-serif'],
        sora: ['var(--font-sora)', 'sans-serif'],
        jakarta: ['var(--font-jakarta)', 'sans-serif'],
        devanagari: ['var(--font-devanagari)', 'sans-serif'],
        nunito: ['var(--font-nunito)', 'sans-serif'],
        playfair: ['var(--font-playfair)', 'Georgia', 'serif'],
      }
    },
  },
  plugins: [],
}
export default config
