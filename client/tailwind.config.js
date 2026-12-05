/** @type {import('tailwindcss').Config} */
export default {
  content: ["./index.html", "./src/**/*.{js,ts,jsx,tsx}"],
  theme: { extend: { colors: { harvest: { 50: "#f0fdf4", 100: "#dcfce7", 600: "#16a34a", 700: "#15803d", 900: "#14532d" }, amberleaf: { 500: "#eab308", 600: "#ca8a04" } } } },
  plugins: [],
};
