import type { Config } from "tailwindcss";

const config: Config = {
  content: ["./src/**/*.{js,ts,jsx,tsx,mdx}"],
  darkMode: "class",
  theme: {
    extend: {
      colors: {
        navy: {
          950: "#0A1730",
          900: "#0E1E3D",
          800: "#14284C",
          700: "#1C355E",
        },
        cyan: {
          brand: "#5CE1E6",
          soft: "#14393D",
          pale: "#0E2A2D",
        },
        cream: "#15161C",
        ink: "#F2F3F6",
        mist: "#17181F",
        line: "#24262E",
        emerald: {
          brand: "#10B981",
        },
        alert: "#F05252",

        /* Semantic dark-mode tokens */
        base: "#090A0D",
        surface: "#0F1014",
        elevated: "#15161C",
        raised: "#1C1E26",
        primary: "#F2F3F6",
        secondary: "#B7BCC6",
        muted: "#9298A3",
        subtle: "#767C87",
        faint: "#565C67",
        frost: "#F4F5F7",
        glass: "rgba(15, 16, 20, 0.72)",
      },
      fontFamily: {
        sans: [
          "-apple-system",
          "BlinkMacSystemFont",
          "SF Pro Text",
          "SF Pro Display",
          "Segoe UI",
          "Inter",
          "Helvetica Neue",
          "Arial",
          "sans-serif",
        ],
        display: [
          "-apple-system",
          "BlinkMacSystemFont",
          "SF Pro Display",
          "Segoe UI",
          "Inter",
          "Helvetica Neue",
          "Arial",
          "sans-serif",
        ],
        mono: ["SF Mono", "ui-monospace", "Menlo", "Consolas", "monospace"],
      },
      borderRadius: {
        "4xl": "2rem",
        "5xl": "2.5rem",
      },
      boxShadow: {
        card: "inset 0 1px 0 0 rgba(255,255,255,0.05), 0 24px 48px -32px rgba(0,0,0,0.9)",
        lift: "inset 0 1px 0 0 rgba(255,255,255,0.07), 0 32px 64px -24px rgba(0,0,0,0.85)",
        sm: "0 1px 2px rgba(0,0,0,0.55)",
        "2xl": "0 40px 80px -32px rgba(0,0,0,0.9)",
        insetline: "inset 0 0 0 1px rgba(255,255,255,0.08)",
      },
      keyframes: {
        shimmer: {
          "0%": { backgroundPosition: "200% 0" },
          "100%": { backgroundPosition: "-200% 0" },
        },
        fadeUp: {
          "0%": { opacity: "0", transform: "translateY(16px)" },
          "100%": { opacity: "1", transform: "translateY(0)" },
        },
        fadeIn: {
          "0%": { opacity: "0" },
          "100%": { opacity: "1" },
        },
        scaleIn: {
          "0%": { opacity: "0", transform: "scale(0.96) translateY(10px)" },
          "100%": { opacity: "1", transform: "scale(1) translateY(0)" },
        },
        slideInRight: {
          "0%": { opacity: "0", transform: "translateX(-18px)" },
          "100%": { opacity: "1", transform: "translateX(0)" },
        },
        slideDown: {
          "0%": { opacity: "0", transform: "translateY(-12px)" },
          "100%": { opacity: "1", transform: "translateY(0)" },
        },
      },
      animation: {
        rise: "fadeUp 0.45s cubic-bezier(0.22, 1, 0.36, 1) backwards",
        "fade-up": "fadeUp 0.6s cubic-bezier(0.22, 1, 0.36, 1) backwards",
        "fade-in": "fadeIn 0.5s ease backwards",
        "scale-in": "scaleIn 0.35s cubic-bezier(0.22, 1, 0.36, 1) backwards",
        "slide-in": "slideInRight 0.4s cubic-bezier(0.22, 1, 0.36, 1) backwards",
        "slide-down": "slideDown 0.4s cubic-bezier(0.22, 1, 0.36, 1) backwards",
      },
    },
  },
  plugins: [],
};

export default config;
