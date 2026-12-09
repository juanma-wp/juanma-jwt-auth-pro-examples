/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{ts,tsx}'],
  theme: {
    extend: {
      colors: {
        paper: '#f3efe6',
        card: '#fbf7f0',
        ink: '#1c1915',
        mute: '#5c564c',
        line: '#e4d9c8',
        moss: '#234237',
        moss2: '#3d6b56',
        clay: '#9d3b2c',
        claysoft: '#f6e6df',
      },
      fontFamily: {
        serif: ['Fraunces', 'Iowan Old Style', 'Palatino Linotype', 'Georgia', 'serif'],
        sans: ['Figtree', 'Avenir Next', 'Segoe UI', 'sans-serif'],
      },
      boxShadow: {
        card: '0 1px 0 rgba(28, 25, 21, 0.04), 0 18px 40px -28px rgba(28, 25, 21, 0.45)',
      },
    },
  },
  plugins: [],
}
