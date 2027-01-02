import { splitStop } from "@/components/home/hero/headline";

export function HeadlineStop({ children }: { children: string }) {
	const [text, stop] = splitStop(children);
	return (
		<>
			{text}
			{stop ? <span data-wisp-home="">{stop}</span> : null}
		</>
	);
}
