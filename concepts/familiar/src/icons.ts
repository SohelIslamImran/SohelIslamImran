const PATHS: Record<string, string> = {
	now: '<circle cx="12" cy="8" r="3.2"/><path d="M5.5 19.5c1.2-3.4 3.6-5 6.5-5s5.3 1.6 6.5 5"/>',
	"stack-overflow":
		'<path d="M5 15v4h14v-4"/><path d="M8 16h8"/><path d="M8.4 12.6l7.8 1.6"/><path d="M9.6 8.8l7.2 3.4"/><path d="M12 5.2l6 5"/>',
	kuno: '<path d="M12 4l8 4-8 4-8-4z"/><path d="M4 12l8 4 8-4"/><path d="M4 16l8 4 8-4"/>',
	security:
		'<path d="M12 3.5l7 2.6v5.2c0 4.4-3 7.6-7 9.2-4-1.6-7-4.8-7-9.2V6.1z"/><path d="M9 12l2.2 2.2L15.4 10"/>',
	native:
		'<rect x="3.5" y="5" width="11" height="8" rx="1.2"/><path d="M2.5 16h13"/><rect x="16.5" y="8" width="5" height="10" rx="1.2"/>',
	portfolio:
		'<path d="M12 3.5c3 4 5.5 7.1 5.5 10a5.5 5.5 0 0 1-11 0c0-2.9 2.5-6 5.5-10z"/><path d="M9.6 14.2a2.6 2.6 0 0 0 2.4 2.3"/>',
	"kuno-full-stack":
		'<rect x="4" y="4" width="16" height="4.5" rx="1"/><rect x="4" y="10" width="16" height="4.5" rx="1"/><rect x="4" y="16" width="16" height="4" rx="1"/><path d="M7 6.2h.01M7 12.2h.01M7 18h.01"/>',
	experiments:
		'<path d="M9.5 3.5h5"/><path d="M10.5 3.5v5.2L5.6 17.4A2 2 0 0 0 7.3 20.5h9.4a2 2 0 0 0 1.7-3.1l-4.9-8.7V3.5"/><path d="M7.8 14h8.4"/>',
	"expo-in-app-updates":
		'<path d="M12 19V8"/><path d="M7.5 12.5L12 8l4.5 4.5"/><path d="M5 5h14"/>',
	"kuno-mobile": '<rect x="7" y="3" width="10" height="18" rx="2"/><path d="M11 17.5h2"/>',
	trust:
		'<path d="M6 17c1.6-1 2.6-2.6 2.6-5V8.5H5v4h3.6"/><path d="M15 17c1.6-1 2.6-2.6 2.6-5V8.5H14v4h3.6"/>',
	tilleli:
		'<path d="M4 8.5V6h16v2.5a2.5 2.5 0 0 0 0 5V18H4v-4.5a2.5 2.5 0 0 0 0-5z"/><path d="M14 6v12" stroke-dasharray="1.6 1.8"/>',
	bugfixers: '<path d="M6 21V4.5L15 3v18"/><path d="M15 6h3v15"/><path d="M12 12.5h.01"/>',
	practice:
		'<path d="M4.5 12a7.5 7.5 0 0 1 12.8-5.3L19.5 9"/><path d="M19.5 4.5V9H15"/><path d="M19.5 12a7.5 7.5 0 0 1-12.8 5.3L4.5 15"/><path d="M4.5 19.5V15H9"/>',
	computer:
		'<rect x="3.5" y="4.5" width="17" height="11.5" rx="1.4"/><path d="M9 20h6"/><path d="M12 16v4"/>',
	phone:
		'<rect x="8" y="5" width="8" height="14" rx="1.8"/><path d="M11 16.5h2"/><path d="M4.5 9.5a8 8 0 0 0 0 5M19.5 9.5a8 8 0 0 1 0 5"/>',
};

export function icon(id: string): string {
	const paths = PATHS[id] ?? '<circle cx="12" cy="12" r="3"/>';
	return `<svg class="memory__icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${paths}</svg>`;
}
