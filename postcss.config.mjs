/*
 * Tailwind CSS 4 runs through its PostCSS plugin. Next.js applies this config
 * under both Turbopack and webpack, so no custom CSS loader is needed.
 */
const config = {
  plugins: {
    "@tailwindcss/postcss": {},
  },
};

export default config;
