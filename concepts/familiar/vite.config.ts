import { defineConfig } from "vite";

export default defineConfig({
	root: import.meta.dirname,
	base: "./",
	build: {
		outDir: "dist",
		emptyOutDir: true,
		target: "es2022",
		assetsInlineLimit: 0,
		rolldownOptions: {
			output: {
				comments: false,
				entryFileNames: "assets/familiar.js",
				assetFileNames: "assets/familiar[extname]",
			},
		},
	},
	server: { port: 5199, host: "127.0.0.1" },
	preview: { port: 5199, host: "127.0.0.1" },
});
