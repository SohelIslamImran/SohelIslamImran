import { createFileRoute } from "@tanstack/react-router";
import { Catalog } from "../../components/apps/Catalog";
import { appsHead } from "../../lib/apps-head";
import { apps, experiments } from "../../content/apps";

export const Route = createFileRoute("/apps/")({
	loader: () => ({ apps, experiments }),
	head: () =>
		appsHead(
			"/",
			"Apps by Sohel Islam Imran",
			"Explore personal apps for iPhone, iPad and Mac by Sohel Islam Imran.",
		),
	component: AppsHome,
});
function AppsHome() {
	const catalog = Route.useLoaderData();
	return <Catalog {...catalog} />;
}
