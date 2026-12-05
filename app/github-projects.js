// Live side projects, pulled from GitHub at build time.
//
// Selection is by topic, not by last-updated. Sorting by recency put MirrorBox,
// OptimizeTV and this very portfolio repo on the page while burying the two
// repos that actually show QA work, because "recently touched" says nothing
// about "worth showing a recruiter".
//
// Case studies stay curated in app/content.json: the strongest ones are work
// projects with no public repo, and the GitHub API has no field for problem,
// approach or result.

const GITHUB_USER = "rays63";
const TOPIC = "portfolio";
const MAX_REPOS = 6;

// Unauthenticated calls are capped at 60/hour per IP, and in GitHub Actions
// that IP is shared with every other runner, so the limit is reached often.
// The workflow passes its own GITHUB_TOKEN, which raises this to 5,000/hour.
const authHeaders = () => {
  const token = process.env.GITHUB_TOKEN;
  return token ? { authorization: `Bearer ${token}` } : {};
};

const DESCRIPTION_LIMIT = 150;

// Repo descriptions are free text, so they arrive with whatever was typed:
// raw HTML from a centred README banner, or a sentence cut off mid-word.
const cleanDescription = (text) => {
  if (!text) return "";
  const stripped = text
    .replace(/<[^>]*>/g, " ")
    .replace(/&[a-z]+;/gi, " ")
    .replace(/\s+/g, " ")
    .trim();
  if (!stripped) return "";
  if (stripped.length <= DESCRIPTION_LIMIT) return stripped;
  const cut = stripped.slice(0, DESCRIPTION_LIMIT);
  const lastSpace = cut.lastIndexOf(" ");
  return `${cut.slice(0, lastSpace > 60 ? lastSpace : cut.length).trimEnd()}…`;
};

// "Playright-typescript" should read as a title, not a slug. Casing already in
// the name is kept, so "MirrorBox" and "PaisaFlow" survive untouched.
const prettifyName = (name) =>
  name
    .replace(/[-_]+/g, " ")
    .replace(/\s+/g, " ")
    .trim()
    .split(" ")
    // Only all-lowercase words get capitalised, so names that already carry
    // their own casing ("MirrorBox", "PaisaFlow") are left alone.
    .map((word) => (word === word.toLowerCase() ? word.charAt(0).toUpperCase() + word.slice(1) : word))
    .join(" ");

export const fetchSideProjects = async (overrides = []) => {
  const byName = new Map(
    overrides.filter((item) => item?.repo).map((item) => [item.repo.toLowerCase(), item])
  );

  try {
    const response = await fetch(
      `https://api.github.com/search/repositories?q=${encodeURIComponent(
        `user:${GITHUB_USER} topic:${TOPIC} fork:false`
      )}&sort=updated&per_page=${MAX_REPOS}`,
      {
        headers: {
          accept: "application/vnd.github+json",
          "x-github-api-version": "2022-11-28",
          ...authHeaders()
        }
      }
    );

    if (!response.ok) {
      console.warn(`[build] GitHub returned HTTP ${response.status}; using curated side projects`);
      return null;
    }

    const payload = await response.json();
    const repos = Array.isArray(payload.items) ? payload.items : [];

    if (!repos.length) {
      console.warn(
        `[build] No repos carry the "${TOPIC}" topic; using curated side projects. ` +
          `Add the topic on GitHub to feature a repo here.`
      );
      return null;
    }

    return repos.map((repo) => {
      // A curated entry wins over whatever the repo description happens to say,
      // so a blurb can be fixed here without editing the repo.
      const override = byName.get(repo.name.toLowerCase()) ?? {};
      return {
        name: override.name ?? prettifyName(repo.name),
        summary: override.summary ?? cleanDescription(repo.description),
        url: repo.html_url,
        language: repo.language ?? "",
        updated: repo.pushed_at ? repo.pushed_at.slice(0, 7) : ""
      };
    });
  } catch (error) {
    console.warn(`[build] GitHub fetch failed (${error?.message ?? "network error"}); using curated side projects`);
    return null;
  }
};
