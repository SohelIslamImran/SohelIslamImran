/**
 * Field labels keyed by content path, matching the section editors in
 * `src/components/cms/sections/*` word for word, so the Changes and History
 * diffs name a field exactly as the editor does ("Headline", not "Title").
 *
 * Paths use `[]` for any collection index (`projects[].cover`). The editors
 * still pass their own `label` props; they can import `fieldLabel` from here
 * later so both sides share one source.
 */
const LABELS: Record<string, string> = {
	// Site
	"site.title": "Site title",
	"site.description": "Meta description",
	"site.url": "Canonical URL",
	"site.locale": "Locale",
	"site.theme": "Theme ID",
	// Identity
	"identity.name": "Name",
	"identity.handle": "Handle",
	"identity.role": "Role",
	"identity.availability": "Availability",
	"identity.avatar": "Portrait",
	"identity.email": "Email",
	"identity.location": "Résumé location",
	"identity.timezone": "Time zone",
	// Home hero
	"hero.eyebrow": "Line above headline",
	"hero.title": "Headline",
	"hero.intro": "Introduction",
	"hero.actions": "Actions",
	"hero.metrics": "Metrics",
	// About
	"about.title": "Heading",
	"about.paragraphs": "Paragraphs",
	"about.facts": "Quick facts",
	// Contact
	"contact.title": "Heading",
	"contact.intro": "Introduction",
	"contact.email": "Email",
	"contact.responseTime": "Response time",
	"contact.links": "Links",
	// Résumé
	"resume.label": "Label",
	"resume.href": "Résumé link",
	"resume.summary": "Summary",
	"resume.updatedAt": "Last updated",
	// Story
	"story.eyebrow": "Line above heading",
	"story.title": "Heading",
	"story.intro": "Introduction",
	"story.quote": "Quote",
	"story.chapters": "Chapters",
	"story.sourceLabel": "Source label",
	"story.sourceHref": "Source link",
	"story.chapters[].eyebrow": "Line above heading",
	"story.chapters[].title": "Heading",
	"story.chapters[].paragraphs": "Paragraphs",
	"story.chapters[].artifact": "Artifact",
	// Projects
	projects: "Projects",
	"projects[].title": "Title",
	"projects[].slug": "Slug",
	"projects[].category": "Category",
	"projects[].featured": "Featured project",
	"projects[].summary": "Summary",
	"projects[].description": "Description",
	"projects[].year": "Year",
	"projects[].status": "Status",
	"projects[].role": "Role",
	"projects[].tags": "Tags",
	"projects[].highlights": "Highlights",
	"projects[].metrics": "Public metrics",
	"projects[].href": "Project link",
	"projects[].repository": "Repository link",
	"projects[].cover": "Cover image",
	// Experience
	experience: "Experience",
	"experience[].company": "Company",
	"experience[].role": "Role",
	"experience[].period": "Period",
	"experience[].location": "Location",
	"experience[].current": "Current role",
	"experience[].summary": "Summary",
	"experience[].highlights": "Highlights",
	"experience[].technologies": "Technologies",
	"experience[].href": "Company link",
	// Capabilities
	capabilities: "Capabilities",
	"capabilities[].title": "Title",
	"capabilities[].description": "Description",
	"capabilities[].tools": "Tools",
	// Testimonials
	testimonials: "Testimonials",
	"testimonials[].author": "Author",
	"testimonials[].role": "Author's role",
	"testimonials[].quote": "Quote",
	"testimonials[].date": "Date",
	"testimonials[].href": "Source link",
	// Credentials
	credentials: "Credentials",
	"credentials[].title": "Title",
	"credentials[].issuer": "Issuer",
	"credentials[].issuedAt": "Issue date",
	"credentials[].href": "Credential link",
	// Field notes
	writing: "Field notes",
	"writing[].title": "Title",
	"writing[].excerpt": "Excerpt",
	"writing[].publishedAt": "Publication date",
	"writing[].readingTime": "Reading time",
	"writing[].href": "Article link",
	"writing[].tags": "Tags",
	// Travel
	"travel.eyebrow": "Line above heading",
	"travel.title": "Heading",
	"travel.intro": "Introduction",
	"travel.origin": "Travel origin",
	"travel.entries": "Travel entries",
	"travel.entries[].place": "Place",
	"travel.entries[].region": "Region",
	"travel.entries[].season": "Season",
	"travel.entries[].visibility": "Visibility",
	"travel.entries[].summary": "Summary",
	"travel.entries[].reflection": "Reflection",
	"travel.entries[].latitude": "Latitude",
	"travel.entries[].longitude": "Longitude",
	"travel.entries[].mediaIds": "Photos",
	// Links
	profileLinks: "Profile links",
	"profileLinks[].label": "Label",
	"profileLinks[].platform": "Platform",
	"profileLinks[].handle": "Handle",
	"profileLinks[].href": "Destination",
	"profileLinks[].description": "Description",
	"profileLinks[].kind": "Kind",
	"profileLinks[].featured": "Featured link",
	social: "Social links",
	"social[].label": "Label",
	"social[].platform": "Platform",
	"social[].handle": "Handle",
	"social[].href": "Destination",
	// Wisp
	"wisp.enabled": "Show Wisp",
	"wisp.features.voiceInput": "Voice conversation",
	"wisp.features.studioVoice": "Studio voice",
	"wisp.features.actions": "Page actions",
	"wisp.features.themeControl": "Theme control",
	"wisp.hiddenOn": "Hide on these pages",
	"wisp.personality.tone": "Tone",
	"wisp.personality.replyLength": "Reply length",
	"wisp.personality.guidance": "Notes for Wisp",
	"wisp.knowledge.facts": "Extra facts",
	"wisp.knowledge.answers": "Prepared answers",
	"wisp.knowledge.answers[].question": "Question",
	"wisp.knowledge.answers[].answer": "Answer",
	"wisp.knowledge.avoid": "Topics to steer away from",
	"wisp.voice.character": "Character",
	"wisp.voice.fallback": "When the studio voice can't speak",
	"wisp.voice.speaker": "Speaker",
	"wisp.voice.pitch": "Pitch",
	"wisp.appearance.color": "Color",
	"wisp.appearance.size": "Size",
	"wisp.motion.energy": "Energy",
	"wisp.motion.roam": "Roam the page",
	"wisp.motion.celebrations": "Celebrations",
	"wisp.sounds.enabled": "Sound effects",
	"wisp.sounds.volume": "Volume",
	"wisp.sounds.hover": "Hover chirps",
	"wisp.sounds.petting": "Petting sounds",
	"wisp.proactive.intro": "First-visit hello",
	"wisp.proactive.introDelay": "Hello delay",
	"wisp.proactive.introLines": "Hello lines",
	"wisp.proactive.offers": "Section thoughts",
	"wisp.proactive.maxOffers": "Thoughts per visit",
	"wisp.limits.dailyNeurons": "Daily neurons",
	"wisp.limits.studioNeurons": "Studio voice share",
	"wisp.limits.visitorTurns": "Questions per visitor a day",
};

/** `projects[2].cover` → `projects[].cover`. */
export function labelPattern(path: string): string {
	return path.replace(/\[\d+\]/gu, "[]");
}

/** The editor's label for a content path, or `undefined` when the editors don't name it. */
export function fieldLabel(path: string): string | undefined {
	return LABELS[labelPattern(path)];
}
