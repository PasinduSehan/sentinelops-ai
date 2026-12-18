/** @type {import('tailwindcss').Config} */
export default {
  content: ["./index.html", "./src/**/*.{js,ts,jsx,tsx}"],
  theme: {
    extend: {
      fontFamily: {
        sans: ["Inter", "system-ui", "sans-serif"],
        mono: ["JetBrains Mono", "ui-monospace", "monospace"],
      },
      colors: {
        obsidian: "#0B0F1A",
        slatecard: "#131B2E",
        emeraldai: "#10B981",
        coralalert: "#F43F5E",
        icetext: "#E2E8F0",
      },
    },
  },
  plugins: [],
};