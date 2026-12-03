import PortfolioClient from "./portfolio-client";
import projectsFallback from "./projects-fallback.json";
import content from "./content.json";

const GITHUB_USERNAME = "rays63";
const PROJECT_LIMIT = 6;

const extractReadmeSummary = (readmeText, fallback) => {
  if (!readmeText) return fallback;

  const lines = readmeText.split("\n").map((line) => line.trim());
  const cleanLines = lines.filter((line) => {
    if (!line) return false;
    if (line.startsWith("#")) return false;
    if (line.startsWith("![")) return false;
    if (line.startsWith("[") && line.includes("]:")) return false;
    if (line.startsWith("---")) return false;
    return true;
  });

  const summary = cleanLines.find((line) => /[a-zA-Z]/.test(line));
  if (!summary) return fallback;
  return summary.length > 160 ? `${summary.slice(0, 157)}...` : summary;
};

const fetchReadmeSummary = async (owner, repoName, fallback) => {
  try {
    const readmeResponse = await fetch(`https://api.github.com/repos/${owner}/${repoName}/readme`, {
      headers: { Accept: "application/vnd.github.raw+json" }
    });

    if (!readmeResponse.ok) return fallback;
    const rawReadme = await readmeResponse.text();
    return extractReadmeSummary(rawReadme, fallback);
  } catch {
    return fallback;
  }
};

// Runs at build time so the project cards ship inside the static HTML,
// which is what search engines index reliably.
const useFallback = (reason) => {
  console.warn(`[build] GitHub fetch failed (${reason}); using app/projects-fallback.json`);
  return { projects: projectsFallback, projectsStatus: "" };
};

const loadGitHubProjects = async () => {
  if (!GITHUB_USERNAME || GITHUB_USERNAME === "your-github-username") {
    return useFallback("no username configured");
  }

  try {
    const reposResponse = await fetch(
      `https://api.github.com/users/${GITHUB_USERNAME}/repos?sort=updated&per_page=100&type=owner`,
      { headers: { Accept: "application/vnd.github+json" } }
    );

    if (!reposResponse.ok) {
      return useFallback(`HTTP ${reposResponse.status}`);
    }

    const repos = await reposResponse.json();
    const selectedRepos = repos.filter((repo) => !repo.fork).slice(0, PROJECT_LIMIT);

    if (!selectedRepos.length) {
      return useFallback("no public repositories returned");
    }

    const projects = await Promise.all(
      selectedRepos.map(async (repo) => {
        const fallback = repo.description || "No description provided yet.";
        const summary = await fetchReadmeSummary(repo.owner.login, repo.name, fallback);
        return {
          name: repo.name,
          summary,
          url: repo.html_url,
          language: repo.language || "Mixed stack"
        };
      })
    );

    return { projects, projectsStatus: "" };
  } catch (error) {
    return useFallback(error?.message ?? "network error");
  }
};

export default async function Page() {
  // Projects are curated in app/content.json rather than pulled from GitHub.
  //
  // The GitHub feed rendered whatever each repo's description happened to say,
  // which meant raw HTML ("<div align=\"center\">"), Flutter's default "A new
  // Flutter project.", a description truncated mid-sentence, a misspelled repo
  // name and "Mixed stack" as a language label — all on the page a recruiter
  // judges a QA engineer by. Curated entries also let each card show the
  // problem, the approach and the result, which a repo description cannot.
  const projects = content.projects ?? [];
  const sideProjects = content.sideProjects ?? [];

  return (
    <PortfolioClient
      content={content}
      projects={projects}
      sideProjects={sideProjects}
      projectsStatus=""
    />
  );
}
