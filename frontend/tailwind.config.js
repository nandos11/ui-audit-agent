/** @type {import('tailwindcss').Config} */
export default {
  content: ["./index.html", "./src/**/*.{js,jsx}"],
  theme: {
    extend: {
      colors: {
        ink: "#17202A",
        mist: "#F3F5F7",
        line: "#DCE1E7",
        brand: "#087F5B",
        coral: "#D94F45",
        amber: "#B7791F"
      },
      boxShadow: {
        panel: "0 8px 24px rgba(23, 32, 42, 0.07)"
      }
    }
  },
  plugins: []
};
