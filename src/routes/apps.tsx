import { createFileRoute, Link, Outlet } from "@tanstack/react-router";
import { AppsFooter } from "../components/apps/Shell";
import "../styles/apps.css";
export const Route = createFileRoute("/apps")({
	component: AppsLayout,
	notFoundComponent: () => (
		<main className="setup">
			<h1>App not found</h1>
			<Link className="action" to="/apps">
				Browse apps
			</Link>
		</main>
	),
});
function AppsLayout() {
	return (
		<div className="apps-shell">
			<Outlet />
			<AppsFooter />
		</div>
	);
}
