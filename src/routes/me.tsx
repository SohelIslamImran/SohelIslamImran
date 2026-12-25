import { createFileRoute } from "@tanstack/react-router";
import { MePage } from "../components/me/MePage";
import { pageHead } from "../lib/seo";
import { EMPTY_PORTFOLIO_CONTENT } from "../types/content";

export const Route = createFileRoute("/me")({
	loader: ({ context }) => context.publishedContent.read(),
	head: ({ loaderData }) => {
		const content = loaderData ?? EMPTY_PORTFOLIO_CONTENT;
		const name = content.identity.name.trim() || "Sohel Islam Imran";
		return pageHead(content, {
			title: `${name} — Talk to me`,
			crumb: "Talk to me",
			description: "Ask me about my work. An AI likeness of me, sewn from thread, talks back.",
			path: "/me",
			index: false,
		});
	},
	component: Me,
});

function Me() {
	return <MePage content={Route.useLoaderData()} />;
}
