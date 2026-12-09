import type { Config } from "tailwindcss";

const config: Config = {
  content: ["./src/**/*.{ts,tsx}"],
  theme: {
    extend: {
      colors: {
        heritage: {
          ink: "#1E1915",
          cream: "#F8F4EC",
          stone: "#EAE2D3",
          bronze: "#9C6B30",
          jade: "#1F4E46",
          lacquer: "#8C2D19",
        },
      },
    },
  },
  plugins: [],
};

export default config;
