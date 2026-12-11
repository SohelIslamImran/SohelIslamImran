import { createLink } from "@tanstack/react-router";
import type { ComponentPropsWithRef } from "react";

export const RailRouterLink = createLink(function RailAnchor({
	currentPage,
	...props
}: ComponentPropsWithRef<"a"> & { currentPage?: boolean }) {
	return <a {...props} aria-current={currentPage ? "page" : undefined} />;
});
