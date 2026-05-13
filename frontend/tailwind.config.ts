import type { Config } from "tailwindcss";

const config: Config = {
  content: ["./app/**/*.{js,ts,jsx,tsx,mdx}", "./components/**/*.{js,ts,jsx,tsx,mdx}"],
  theme: {
    extend: {
      colors: {
        paper: "#f6f4ef",
        ink: "#141414",
        muted: "#5c5a55",
        line: "#dcd7ce",
        rust: "#b54b2c",
        slate: "#3a5164",
      },
      fontFamily: {
        serif: ["var(--font-serif)", "Georgia", "serif"],
        sans: ["var(--font-sans)", "system-ui", "sans-serif"],
      },
      boxShadow: {
        card: "0 1px 0 rgba(20, 20, 20, 0.06), 0 6px 18px rgba(20, 20, 20, 0.06)",
      },
    },
  },
  plugins: [],
};

export default config;
