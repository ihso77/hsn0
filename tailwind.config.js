/** @type {import('tailwindcss').Config} */
module.exports = {
  content: ["./app/**/*.{js,ts,jsx,tsx,mdx}", "./components/**/*.{js,ts,jsx,tsx,mdx}"],
  theme: {
    extend: {
      colors: {
        background: "#070a0f",
        foreground: "#f5f3ed",
        hsn: {
          black: "#070a0f",
          charcoal: "#0c1118",
          surface: "#111923",
          "surface-hover": "#182430",
          red: "#c9343d",
          "red-hover": "#e14a51",
          "red-dim": "rgba(201, 52, 61, 0.16)",
          gray: "#8e9ba4",
          border: "#24313d",
          "text-dim": "#aab4bb",
          amber: "#d7ad72",
        },
      },
      fontFamily: {
        sans: ["Segoe UI", "Roboto", "Helvetica Neue", "Arial", "sans-serif"],
        mono: ["ui-monospace", "SFMono-Regular", "Menlo", "Monaco", "Consolas", "monospace"],
      },
    },
  },
  plugins: [],
};
