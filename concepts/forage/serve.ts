const port = Number(process.env.PORT) || 4173;
Bun.serve({
	port,
	async fetch(req) {
		const path = new URL(req.url).pathname;
		const file = Bun.file(`dist${path === "/" ? "/index.html" : path}`);
		return (await file.exists()) ? new Response(file) : new Response("not found", { status: 404 });
	},
});
console.log(`http://localhost:${port}`);
