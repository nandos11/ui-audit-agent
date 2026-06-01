/** @type {import('tailwindcss').Config} */
export default {
  content: ["./index.html", "./src/**/*.{js,jsx}"],
  theme: {
    extend: {
      colors: {
        ink: "#17202A",
        mist: "#F5F7FA",
        line: "#D8DEE8",
        brand: "#0F766E",
        coral: "#D94F45",
        amber: "#B7791F"
      },
      boxShadow: {
        panel: "0 16px 45px rgba(23, 32, 42, 0.10)"
      }
    }
  },
  plugins: []
};
