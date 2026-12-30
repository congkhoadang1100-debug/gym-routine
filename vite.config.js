import react from "@vitejs/plugin-react";

// Relative paths, so the site works under any GitHub Pages address.
export default { base: "./", plugins: [react()], build: { outDir: "docs" } };
