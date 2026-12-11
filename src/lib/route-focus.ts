interface CommittedMatchLike {
	id: string;
}

export function resolveCommittedRouteKey(
	matches: readonly CommittedMatchLike[],
	pathname: string,
): string {
	return matches[matches.length - 1]?.id ?? pathname;
}
