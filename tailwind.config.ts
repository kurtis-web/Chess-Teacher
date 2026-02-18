import type { Config } from "tailwindcss";

const config: Config = {
  content: [
    "./app/**/*.{js,ts,jsx,tsx,mdx}",
    "./src/components/**/*.{js,ts,jsx,tsx,mdx}",
  ],
  theme: {
    extend: {
      colors: {
        board: {
          light: "#f0d9b5",
          dark: "#b58863",
        },
        coach: {
          bg: "#1a1a2e",
          surface: "#16213e",
          accent: "#e94560",
          text: "#eee",
          muted: "#999",
          best: "#22c55e",
          good: "#86efac",
          inaccuracy: "#facc15",
          mistake: "#f97316",
          blunder: "#ef4444",
        },
      },
    },
  },
  plugins: [],
};
export default config;
