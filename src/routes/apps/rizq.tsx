import { createFileRoute } from "@tanstack/react-router";
import { appsHead } from "../../lib/apps-head";
import { RizqPage } from "../../components/apps/RizqPage";
import * as content from "../../content/rizq";
export const Route = createFileRoute("/apps/rizq")({
	loader: () => ({ ...content }),
	head: () => appsHead("rizq"),
	component: RizqRoute,
});
function RizqRoute() {
	const content = Route.useLoaderData();
	return <RizqPage {...content} />;
}
