import type { Config } from "tailwindcss";

// NEXORA design tokens (Phase 1). Change colours here only.
const config: Config = {
  content: ["./app/**/*.{ts,tsx}", "./components/**/*.{ts,tsx}"],
  theme: {
    extend: {
      colors: {
        navy: {
          DEFAULT: "#0B1F3A", // primary: deep navy blue
          50: "#EEF2F7",
          100: "#D5DEEA",
          600: "#1C3A63",
          800: "#0E2A4D",
        },
        teal: {
          DEFAULT: "#0D9488", // accent
          50: "#E6F6F4",
          100: "#B9E7E2",
          600: "#0D9488",
          700: "#0B7A70",
        },
        neutral: {
          DEFAULT: "#F3F5F8", // page background: light neutral grey
          200: "#E2E7EE",
          400: "#94A3B8",
          600: "#475569",
        },
      },
      boxShadow: {
        card: "0 1px 2px rgba(11,31,58,0.06), 0 4px 12px rgba(11,31,58,0.06)",
      },
      fontFamily: {
        sans: ["ui-sans-serif", "system-ui", "-apple-system", "Segoe UI", "Roboto", "Helvetica", "Arial", "sans-serif"],
      },
    },
  },
  plugins: [],
};

export default config;
