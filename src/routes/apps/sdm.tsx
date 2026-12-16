import { createFileRoute } from "@tanstack/react-router";
import { appsHead } from "../../lib/apps-head";
import { SdmPage } from "../../components/apps/SdmPage";
import { links, ways, afterLeaving, features, questions } from "../../content/sdm";
export const Route = createFileRoute("/apps/sdm")({
	loader: () => ({ links, ways, afterLeaving, features, questions }),
	head: () => appsHead("sdm"),
	component: SdmRoute,
});
function SdmRoute() {
	const content = Route.useLoaderData();
	return <SdmPage {...content} />;
}
