import { createFileRoute } from "@tanstack/react-router";
import { appsHead } from "../../lib/apps-head";
import { RemacPage } from "../../components/apps/RemacPage";
import { features, steps, questions, recordings } from "../../content/remac";
export const Route = createFileRoute("/apps/remac")({
	loader: () => ({ features, steps, questions, recordings }),
	head: () =>
		appsHead(
			"/remac",
			"Remac — Mac remote for iPhone and iPad",
			"Move the pointer, type and present from your iPhone or iPad. Try four interactive demos of Remac.",
		),
	component: RemacRoute,
});
function RemacRoute() {
	const content = Route.useLoaderData();
	return <RemacPage {...content} />;
}
