import PortfolioClient from "./portfolio-client";
import content from "./content.json";
import { fetchSideProjects } from "./github-projects";

// Projects are curated in app/content.json rather than pulled from GitHub.
//
// The old GitHub feed rendered whatever each repo's description happened to
// say, which meant raw HTML ("<div align=\"center\">"), Flutter's default
// "A new Flutter project.", a description truncated mid-sentence, a misspelled
// repo name and "Mixed stack" as a language label — all on the page a recruiter
// judges a QA engineer by. Curated entries also let each card show the problem,
// the approach and the result, which a repo description cannot.

// The address is encoded at build time so it never ships as scrapable plain
// text in the static HTML; the client reassembles it. app/content.json keeps
// the readable value so the admin editor stays a normal text field.
const encodeEmail = (email) => (email ? Buffer.from(email, "utf8").toString("base64") : "");

// Unfilled drafts in app/content.json are marked TODO. Dropping them here, at
// the single point content enters the page, keeps them out of the rendered
// markup *and* the serialized payload — filtering at render time still ships
// the placeholder text inside the HTML, where anyone viewing source finds it.
const isPlaceholder = (value) => typeof value === "string" && value.trim().toUpperCase().startsWith("TODO");

const stripPlaceholders = (source) => ({
  ...source,
  highlights: (source.highlights ?? []).filter((item) => !isPlaceholder(item.metric)),
  projects: (source.projects ?? []).map((project) =>
    isPlaceholder(project.result) ? { ...project, result: "" } : project
  )
});

export default async function Page() {
  const { email, ...profile } = content.profile ?? {};
  const cleaned = stripPlaceholders(content);

  // Live repos when GitHub answers, the curated list when it does not, so a
  // rate limit or an outage degrades the row instead of emptying it.
  const liveSideProjects = await fetchSideProjects(cleaned.sideProjects ?? []);
  const sideProjects = liveSideProjects ?? cleaned.sideProjects ?? [];

  const clientContent = {
    ...cleaned,
    profile: { ...profile, emailEncoded: encodeEmail(email) }
  };

  return (
    <PortfolioClient
      content={clientContent}
      projects={cleaned.projects}
      sideProjects={sideProjects}
      projectsStatus=""
    />
  );
}
