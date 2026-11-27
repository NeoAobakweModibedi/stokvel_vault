/** @type {import('tailwindcss').Config} */
export default {
  content: ["./index.html", "./src/**/*.{ts,tsx}"],
  theme: {
    extend: {
      colors: {
        navy: { 950: "#0b1b34", 900: "#10264a", 800: "#1b3560", 600: "#4a5d7e", 400: "#8795ad", 200: "#d5dbe6", 100: "#e8ecf3", 50: "#f4f6fa" },
        gold: { 50: "#fbf6e8", 100: "#f4e8c4", 400: "#d7b25a", 500: "#c39a37", 600: "#a07c26" },
      },
      fontFamily: { sans: ["Inter", "ui-sans-serif", "system-ui", "-apple-system", "Segoe UI", "sans-serif"] },
      boxShadow: { card: "0 1px 2px rgba(16,38,74,.04), 0 8px 24px -12px rgba(16,38,74,.12)" },
    },
  },
  plugins: [],
};
