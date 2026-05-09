import type { Config } from "tailwindcss";

// Design tokens lifted from the prototype's styles.css
const config: Config = {
  content: ["./app/**/*.{ts,tsx}", "./components/**/*.{ts,tsx}"],
  theme: {
    extend: {
      colors: {
        bg: "#f6f5f0",
        "bg-2": "#efede5",
        surface: "#ffffff",
        "surface-2": "#f9f8f3",
        line: "#e3e1d8",
        "line-2": "#cfcdc2",
        text: "#14171c",
        "text-2": "#2e3239",
        muted: "#6b7079",
        dim: "#a4a8af",
        accent: "#d6e23a",
        "accent-d": "#bccd1e",
        "accent-ink": "#0b0d10",
        warn: "#d9542b",
        ok: "#2f8a5a",
        info: "#3858c8",
        pink: "#c45fa0",
      },
      fontFamily: {
        sans: ["var(--font-inter-tight)", "Söhne", "-apple-system", "BlinkMacSystemFont", "Segoe UI", "Roboto", "sans-serif"],
        serif: ["var(--font-newsreader)", "Source Serif Pro", "Georgia", "serif"],
        mono: ["var(--font-jetbrains-mono)", "Berkeley Mono", "ui-monospace", "SFMono-Regular", "Menlo", "monospace"],
      },
      borderRadius: { xs: "2px", DEFAULT: "4px", lg: "8px" },
      maxWidth: { studio: "1600px" },
      animation: {
        shimmer: "shimmer 1.6s linear infinite",
        spin: "spin 0.8s linear infinite",
        pulse: "pulseSoft 0.8s infinite",
        "fade-in": "fadeIn 0.4s ease-out both",
        "progress-slide": "progress-slide 1.4s ease-in-out infinite",
      },
      keyframes: {
        shimmer: {
          "0%": { backgroundPosition: "-200% 0" },
          "100%": { backgroundPosition: "200% 0" },
        },
        pulseSoft: {
          "0%,100%": { opacity: "1" },
          "50%": { opacity: "0.35" },
        },
        fadeIn: {
          from: { opacity: "0", transform: "translateY(4px)" },
          to: { opacity: "1", transform: "translateY(0)" },
        },
        "progress-slide": {
          "0%": { backgroundPosition: "-30% 0" },
          "100%": { backgroundPosition: "130% 0" },
        },
      },
    },
  },
  plugins: [],
};

export default config;
