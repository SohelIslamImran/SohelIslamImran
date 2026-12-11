import { readFile } from "node:fs/promises";
import { resolve } from "node:path";
import { Miniflare } from "miniflare";

const migrations = [
	"0001_initial.sql",
	"0002_profile_links.sql",
	"0003_project_categories.sql",
	"0004_analytics.sql",
	"0005_wisp_usage.sql",
	"0006_query_indexes.sql",
	"0007_wisp_secret.sql",
];

export async function createTestD1(options?: { media?: boolean }) {
	const miniflare = new Miniflare({
		workers: [
			{
				config: {
					name: "portfolio-content-test",
					compatibilityDate: "2026-12-08",
					manifest: {
						mainModule: "index.js",
						modules: {
							"index.js": {
								type: "esm",
								contents: "export default { fetch() { return new Response('ok'); } };",
							},
						},
					},
					env: {
						DB: { type: "d1", name: "portfolio-content-test" },
						...(options?.media && {
							MEDIA: { type: "r2" as const, name: "portfolio-content-test-media" },
						}),
					},
				},
			},
		],
	});
	try {
		const [db, ...sql] = await Promise.all([
			miniflare.getD1Database("DB"),
			...migrations.map((migration) =>
				readFile(resolve(process.cwd(), "migrations", migration), "utf8"),
			),
		]);
		for (const migration of sql) {
			const statements = migration
				.split(";")
				.map((value) => value.trim())
				.filter(Boolean);
			await db.batch(statements.map((statement) => db.prepare(statement)));
		}
		return {
			db: db as unknown as D1Database,
			media: options?.media
				? ((await miniflare.getR2Bucket("MEDIA")) as unknown as R2Bucket)
				: undefined,
			dispose: () => miniflare.dispose(),
		};
	} catch (error) {
		await miniflare.dispose();
		throw error;
	}
}

export type TestD1 = Awaited<ReturnType<typeof createTestD1>>;
