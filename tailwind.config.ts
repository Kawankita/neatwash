import type { Config } from "tailwindcss";

const config: Config = {
  darkMode: "class",
  content: ["./src/**/*.{ts,tsx,mdx}"],
  theme: {
    extend: {
      colors: {
        primary: "#C8430A",
        "primary-deep": "#9E3306",
        "on-primary": "#FFFFFF",
        secondary: "#F6B71D",
        "on-secondary": "#1A1A1A",
        tertiary: "#0B56A4",
        "on-tertiary": "#FFFFFF",
        "slate-step": "#8D99AE",
        "on-slate-step": "#1A1A1A",
        surface: "#FFFFFF",
        "on-surface": "#1A1A1A",
        "on-surface-variant": "#4A4A4A",
        "surface-warm": "#F2EBE1",
        "on-surface-warm": "#1A1A1A",
        "surface-tint": "#E8DFD3",
        "on-surface-tint": "#1A1A1A",
        outline: "#D8CFC3",
        "outline-subtle": "#EAE4DC",
        success: "#047857",
        danger: "#B91C1C",
        warning: "#B45309",
        info: "#0E76FD",
        accent: "#F45D22",
        "accent-soft": "#FFE9DF",
        "on-accent": "#282828",
        admin: {
          canvas: "var(--admin-canvas)",
          surface: "var(--admin-surface)",
          subtle: "var(--admin-subtle)",
          border: "var(--admin-border)",
          ink: "var(--admin-ink)",
          "ink-2": "var(--admin-ink-2)",
          muted: "var(--admin-muted)",
          charcoal: "var(--admin-charcoal)",
          "on-charcoal": "var(--admin-on-charcoal)",
          success: "var(--admin-success)",
          warning: "var(--admin-warning)",
          danger: "var(--admin-danger)",
        },
      },
      borderRadius: {
        sm: "8px",
        DEFAULT: "12px",
        md: "16px",
        lg: "20px",
        xl: "24px",
        "2xl": "28px",
        full: "9999px",
      },
      fontFamily: {
        sans: ["var(--font-jakarta)", "system-ui", "sans-serif"],
        display: ["var(--font-jakarta)", "system-ui", "sans-serif"],
        body: ["var(--font-jakarta)", "system-ui", "sans-serif"],
        admin: ["var(--font-inter)", "system-ui", "sans-serif"],
      },
      boxShadow: {
        soft: "0 1px 2px rgba(26,26,26,0.04), 0 8px 24px -12px rgba(26,26,26,0.12)",
        lift: "0 18px 50px -24px rgba(26,26,26,0.35)",
      },
      keyframes: {
        "fade-up": {
          from: { opacity: "0", transform: "translateY(12px)" },
          to: { opacity: "1", transform: "translateY(0)" },
        },
        "sheet-in": {
          from: { transform: "translateX(24px)", opacity: "0" },
          to: { transform: "translateX(0)", opacity: "1" },
        },
        shimmer: {
          "100%": { transform: "translateX(100%)" },
        },
      },
      animation: {
        "fade-up": "fade-up 0.45s cubic-bezier(0.2, 0, 0, 1) both",
        "sheet-in": "sheet-in 0.28s cubic-bezier(0.2, 0, 0, 1) both",
      },
    },
  },
  plugins: [],
};

export default config;
