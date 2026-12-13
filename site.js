const byId = (id) => document.getElementById(id);
const header = document.querySelector(".site-header");
const toggle = document.querySelector(".nav-toggle");
const links = [...document.querySelectorAll("#navigation a")];
const sections = links.map((link) => document.querySelector(link.hash));

toggle.hidden = false;
toggle.addEventListener("click", () => {
  toggle.ariaExpanded = toggle.ariaExpanded === "false" ? "true" : "false";
});
document.addEventListener("click", (event) => {
  if (!toggle.contains(event.target)) toggle.ariaExpanded = "false";
});
document.addEventListener("keydown", (event) => {
  if (event.key === "Escape" && toggle.ariaExpanded === "true") {
    toggle.ariaExpanded = "false";
    toggle.focus();
  }
});
header.addEventListener("focusout", (event) => {
  if (!header.contains(event.relatedTarget)) toggle.ariaExpanded = "false";
});

function updateNavigation() {
  header.classList.toggle("scrolled", window.scrollY > 8);
  const atBottom = window.scrollY + window.innerHeight >= document.documentElement.scrollHeight - 2;
  const top = header.offsetHeight;
  let active = sections.findLastIndex((section) => section.getBoundingClientRect().top <= top + 48);
  if (atBottom) {
    // On tall screens the last two anchors can have the same scroll position.
    const target = sections.findIndex((section) => `#${section.id}` === location.hash);
    active = target >= 0 && sections[target].getBoundingClientRect().top >= top ? target : links.length - 1;
  }
  const current = document.querySelector("#navigation [aria-current]");
  if (current === links[active]) return;
  current?.removeAttribute("aria-current");
  links[active]?.setAttribute("aria-current", "location");
}
window.addEventListener("scroll", updateNavigation, { passive: true });
window.addEventListener("resize", updateNavigation);
window.addEventListener("hashchange", updateNavigation);
updateNavigation();

// Each thumbnail still links to the original image without dialog support.
const viewer = byId("viewer");
const thumbnails = [...document.querySelectorAll(".gallery a")];
let current = 0;

function showImage(index) {
  current = (index + thumbnails.length) % thumbnails.length;
  const item = thumbnails[current];
  const preview = item.querySelector("img");
  const image = byId("full-image");
  image.style.backgroundImage = `url("${preview.src}")`;
  image.alt = preview.alt;
  image.src = item.href;
  byId("original").href = item.href;
  byId("caption").textContent = item.dataset.caption;
  byId("counter").textContent = `${current + 1} / ${thumbnails.length}`;
  if (!viewer.open) viewer.showModal();
}

if (viewer.showModal) {
  byId("view-gallery").hidden = false;
  byId("view-gallery").addEventListener("click", () => showImage(0));
  thumbnails.forEach((item, index) => {
    item.setAttribute("aria-haspopup", "dialog");
    item.addEventListener("click", (event) => {
      if (event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return;
      event.preventDefault();
      showImage(index);
    });
  });
  byId("previous").addEventListener("click", () => showImage(current - 1));
  byId("next").addEventListener("click", () => showImage(current + 1));
  byId("close-viewer").addEventListener("click", () => viewer.close());
  viewer.addEventListener("click", (event) => {
    if (event.target === viewer) viewer.close();
  });
  viewer.addEventListener("keydown", (event) => {
    if (event.key === "ArrowLeft") showImage(current - 1);
    if (event.key === "ArrowRight") showImage(current + 1);
  });
  let start;
  viewer.addEventListener("touchstart", (event) => {
    start = event.touches.length === 1 ? event.touches[0] : null;
  }, { passive: true });
  viewer.addEventListener("touchend", (event) => {
    if (!start) return;
    const dx = event.changedTouches[0].clientX - start.clientX;
    const dy = event.changedTouches[0].clientY - start.clientY;
    if (Math.abs(dx) > Math.max(50, Math.abs(dy))) showImage(current + (dx > 0 ? -1 : 1));
  });
}

// Keep the permanent GitHub links usable even when the API is rate-limited.
const repository = new URL(byId("repository-link").href);
async function githubApi(path = "") {
  try {
    const response = await fetch(`https://api.github.com/repos${repository.pathname}${path}`, {
      headers: { Accept: "application/vnd.github+json" },
    });
    if (response.status === 404) return null;
    if (response.ok) return await response.json();
  } catch {
    // Network failures leave the static project details in place.
    return undefined;
  }
}

function formatDate(timestamp) {
  if (!timestamp) return "";
  const date = new Date(timestamp);
  if (Number.isNaN(date.getTime())) return "";
  return date.toLocaleDateString(undefined, { dateStyle: "medium", timeZone: "UTC" });
}

function showDetail(id, value) {
  if (value == null || value === "") return;
  const field = byId(id);
  field.textContent = value.toLocaleString();
  field.parentElement.hidden = false;
  field.closest("dl").hidden = false;
}

async function loadRepository() {
  const status = byId("source-status");
  const repo = await githubApi();
  if (!repo) {
    if (repo === null) status.textContent = "The repository isn’t currently public.";
    return;
  }
  showDetail("stars", repo.stargazers_count);
  showDetail("forks", repo.forks_count);
  showDetail("issues", repo.open_issues_count);
  showDetail("language", repo.language);
  showDetail("license", repo.license?.name);
  showDetail("branch", repo.default_branch);
  showDetail("pushed", formatDate(repo.pushed_at));
  status.hidden = true;
}

async function loadLatestRelease() {
  const status = byId("release-status");
  const title = byId("latest-release-link");
  const download = byId("download-link");
  const release = await githubApi("/releases/latest");
  if (release === undefined) return;
  if (release === null) {
    title.href = `${repository.href}/releases`;
    status.textContent = "No stable release is listed. Check all releases for updates.";
    download.hidden = true;
    return;
  }
  const tag = encodeURIComponent(release.tag_name);
  title.textContent = release.name || release.tag_name;
  title.href = `${repository.href}/releases/tag/${tag}`;
  download.href = title.href;
  const info = ["Latest release", formatDate(release.published_at)];
  if (release.assets?.length) {
    const count = release.assets.reduce((total, asset) => total + asset.download_count, 0);
    info.push(`${count.toLocaleString()}\u00a0downloads`);
    const zip = release.assets.find((asset) => asset.name === "compiled.zip");
    if (zip) {
      download.href = `${repository.href}/releases/download/${tag}/${zip.name}`;
      download.querySelector("span").textContent = `Download ZIP · ${(zip.size / 1e6).toFixed(1)} MB`;
    }
  }
  status.textContent = info.filter(Boolean).join(" · ");
}

loadRepository();
loadLatestRelease();
