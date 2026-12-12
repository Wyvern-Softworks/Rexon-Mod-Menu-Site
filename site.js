const githubRepository = "https://github.com/Wyvern-Softworks/Rexon-Mod-Menu";

const byId = (id) => document.getElementById(id);

function getRepositoryPath(input) {
  const path = input.trim().replace(/^https:\/\/github\.com\//i, "").replace(/\/$/, "").replace(/\.git$/i, "");
  const repository = path.split("/")[1];
  if (!/^[\w-]+\/[\w.-]+$/.test(path) || repository === "." || repository === "..") return null;
  return path;
}

async function githubApi(url) {
  const response = await fetch(url, { headers: { Accept: "application/vnd.github+json" } });
  if (response.status === 404) return null;
  if (!response.ok) throw new Error(`GitHub returned ${response.status}`);
  return response.json();
}

function showRepositoryDetail(detail, value) {
  if (value == null || value === "") return;
  const field = byId(`repository-${detail}`);
  field.textContent = typeof value === "number" ? value.toLocaleString() : value;
  field.parentElement.hidden = false;
  field.closest("dl").hidden = false;
}

function formatDate(timestamp) {
  if (!timestamp) return "";
  const date = new Date(timestamp);
  if (Number.isNaN(date.getTime())) return "";
  return date.toLocaleDateString(undefined, { dateStyle: "long", timeZone: "UTC" });
}

async function loadRepository(apiUrl) {
  const status = byId("source-status");
  try {
    const repository = await githubApi(apiUrl);
    if (!repository) {
      status.textContent = "This repository could not be found or isn’t public.";
      return;
    }

    byId("repository-name").textContent = repository.full_name;
    if (repository.description) {
      byId("repository-description").textContent = repository.description;
      byId("repository-description").hidden = false;
    }
    showRepositoryDetail("stars", repository.stargazers_count);
    showRepositoryDetail("forks", repository.forks_count);
    showRepositoryDetail("open", repository.open_issues_count);
    showRepositoryDetail("language", repository.language);
    showRepositoryDetail("license", repository.license?.name);
    showRepositoryDetail("branch", repository.default_branch);
    showRepositoryDetail("pushed", formatDate(repository.pushed_at));
    status.hidden = true;
  } catch {
    status.textContent = "GitHub stats are temporarily unavailable. You can still view the repository.";
  }
}

async function loadLatestRelease(apiUrl, repositoryUrl) {
  const status = byId("release-status");
  try {
    const release = await githubApi(`${apiUrl}/releases/latest`);
    if (!release) {
      status.textContent = "No stable release is listed. See All Releases for any prereleases or updates.";
      return;
    }

    byId("release-title").textContent = release.name || release.tag_name;
    const date = formatDate(release.published_at);
    status.textContent = [release.tag_name, date && `Published ${date}`].filter(Boolean).join(" · ");

    if (release.assets?.length) {
      const downloads = release.assets.reduce((total, asset) => total + asset.download_count, 0);
      byId("release-downloads").textContent = `Release asset downloads: ${downloads.toLocaleString()}`;
      byId("release-downloads").hidden = false;
    }

    const latestLink = byId("latest-release-link");
    latestLink.href = `${repositoryUrl}/releases/tag/${encodeURIComponent(release.tag_name)}`;
    latestLink.hidden = false;
  } catch {
    status.textContent = "Couldn’t load the latest release. You can still see all releases on GitHub.";
  }
}

const path = getRepositoryPath(githubRepository);
if (path) {
  const repositoryUrl = `https://github.com/${path}`;
  const apiUrl = `https://api.github.com/repos/${path}`;
  byId("repository-link").href = repositoryUrl;
  byId("repository").hidden = false;
  byId("source-status").textContent = "Loading GitHub stats…";
  byId("all-releases-link").href = `${repositoryUrl}/releases`;
  byId("release-links").hidden = false;
  byId("setup-note").hidden = false;
  byId("release-status").textContent = "Checking GitHub for the latest release…";

  loadRepository(apiUrl);
  loadLatestRelease(apiUrl, repositoryUrl);
}
