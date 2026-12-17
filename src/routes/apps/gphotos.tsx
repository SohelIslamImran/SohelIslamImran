import { createFileRoute } from "@tanstack/react-router";
import { appsHead } from "../../lib/apps-head";
import { GPhotosPage } from "../../components/apps/GPhotosPage";
import * as content from "../../content/gphotos";
export const Route = createFileRoute("/apps/gphotos")({
	loader: () => ({ ...content }),
	head: () => appsHead("gphotos"),
	component: GPhotosRoute,
});
function GPhotosRoute() {
	const content = Route.useLoaderData();
	return <GPhotosPage {...content} />;
}
