/** @type {import('tailwindcss').Config} */
export default {
  content: ["./index.html", "./src/**/*.{js,ts,jsx,tsx}"],
  theme: {
    extend: {
      colors: {
        'decor-navy': '#1e2444',
        'decor-beige': '#f5f1eb',
        'decor-orange': '#ff6b35',
        'decor-yellow': '#f7931e',
        'decor-beige':'#F5F5DC',
      }
    },
  },
  plugins: [],
}

