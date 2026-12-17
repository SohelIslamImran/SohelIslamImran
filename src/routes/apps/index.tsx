import { createFileRoute } from "@tanstack/react-router";
import { Catalog } from "../../components/apps/Catalog";
import { appsHead } from "../../lib/apps-head";
import { apps, experiments } from "../../content/apps";

export const Route = createFileRoute("/apps/")({
	loader: () => ({ apps, experiments }),
	head: () => appsHead(),
	component: AppsHome,
});
function AppsHome() {
	const catalog = Route.useLoaderData();
	return <Catalog {...catalog} />;
}
