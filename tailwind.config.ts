import type { Config } from "tailwindcss";

const config: Config = {
  content: [
    "./pages/**/*.{ts,tsx}",
    "./components/**/*.{ts,tsx}",
    "./app/**/*.{ts,tsx}",
    "./src/**/*.{ts,tsx}",
  ],
  theme: {
    container: {
      center: true,
      padding: "2rem",
      screens: { "2xl": "1400px" },
    },
    extend: {
      colors: {
        // ── Pop Station official palette (Berry & Marigold direction) ──
        cream: "#FAF0E0",
        "cream-deep": "#F3E4CC",
        plum: "#5C1840",
        "plum-soft": "#EBD9E2",
        berry: "#8A1F5A",
        "berry-light": "#C2578F",
        marigold: "#F6B21C",
        "marigold-tint": "#FCE9B8",
        "pill-cream": "#FFF4DC",
        ink: "#1A0F16",
        "ink-soft": "#3F2C38",
        soft: "#3F2C38",
        muted: "#6A5560",
        paper: "#FFFDF8",
        sand: "#F3E4CC",
        line: "#E6D8C2",
        hairline: "#E6D8C2",
        "warm-white": "#FFFDF8",
        clay: "#6A5560",
        // Back-compat aliases so existing utilities restyle on-brand:
        coral: "#F6B21C", // primary action → marigold
        amber: "#F6BF3C", // caution → marigold family
        blush: "#FCE9B8", // soft fill → marigold tint
        sage: "#8A1F5A", // positive/accent → berry
        "sage-bright": "#C2578F",
        teal: "#8A1F5A",
        "teal-bright": "#C2578F",
      },
      borderRadius: {
        "3xl": "1.75rem",
        "2xl": "1.25rem",
      },
      fontFamily: {
        sans: ["var(--font-outfit)", "ui-sans-serif", "system-ui", "Segoe UI", "Arial", "sans-serif"],
        display: ["var(--font-fraunces)", "Georgia", "Times New Roman", "serif"],
      },
      transitionTimingFunction: {
        "out-soft": "cubic-bezier(0.22, 1, 0.36, 1)",
      },
      boxShadow: {
        lift: "0 24px 48px -16px rgb(26 15 22 / 0.16)",
        card: "0 1px 2px rgb(26 15 22 / 0.05), 0 12px 32px -12px rgb(26 15 22 / 0.12)",
        coral: "0 8px 24px -10px rgba(246,178,28,0.55)",
      },
      keyframes: {
        "drift-a": {
          "0%, 100%": { transform: "translate3d(0,0,0) scale(1)" },
          "33%": { transform: "translate3d(4rem,-3rem,0) scale(1.08)" },
          "66%": { transform: "translate3d(-3rem,2.5rem,0) scale(0.95)" },
        },
        "drift-b": {
          "0%, 100%": { transform: "translate3d(0,0,0) scale(1)" },
          "33%": { transform: "translate3d(-4rem,2.5rem,0) scale(0.94)" },
          "66%": { transform: "translate3d(3rem,-2rem,0) scale(1.06)" },
        },
        breathe: {
          "0%, 100%": { opacity: "0.65" },
          "50%": { opacity: "1" },
        },
        "soul-bloom": {
          "0%": { transform: "scale(0.2)", opacity: "0" },
          "60%": { transform: "scale(1.06)", opacity: "1" },
          "100%": { transform: "scale(1)", opacity: "1" },
        },
        heartbeat: {
          "0%, 100%": { transform: "scale(1)" },
          "12%": { transform: "scale(1.14)" },
          "24%": { transform: "scale(1)" },
          "36%": { transform: "scale(1.07)" },
          "48%": { transform: "scale(1)" },
        },
      },
      animation: {
        "drift-a": "drift-a 26s ease-in-out infinite",
        "drift-b": "drift-b 32s ease-in-out infinite",
        breathe: "breathe 9s ease-in-out infinite",
        "soul-bloom": "soul-bloom 1.6s cubic-bezier(0.22,1,0.36,1) both",
        heartbeat: "heartbeat 2.6s ease-in-out infinite",
      },
    },
  },
  plugins: [require("tailwindcss-animate")],
};

export default config;
