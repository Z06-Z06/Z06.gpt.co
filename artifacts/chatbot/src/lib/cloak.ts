export type CloakOption = {
  id: string;
  label: string;
  title: string;
  favicon: string;
};

export const CLOAK_OPTIONS: CloakOption[] = [
  {
    id: "default",
    label: "Z06.co (default)",
    title: "Z06.co",
    favicon: "/favicon.svg",
  },
  {
    id: "google",
    label: "Google",
    title: "Google",
    favicon: "https://www.google.com/favicon.ico",
  },
  {
    id: "classroom",
    label: "Google Classroom",
    title: "Home",
    favicon: "https://ssl.gstatic.com/classroom/favicon.png",
  },
  {
    id: "docs",
    label: "Google Docs",
    title: "Untitled document - Google Docs",
    favicon:
      "https://ssl.gstatic.com/docs/documents/images/kix-favicon-2023q4.ico",
  },
  {
    id: "drive",
    label: "Google Drive",
    title: "My Drive - Google Drive",
    favicon: "https://ssl.gstatic.com/images/branding/product/1x/drive_2020q4_32dp.png",
  },
  {
    id: "khan",
    label: "Khan Academy",
    title: "Khan Academy | Free Online Courses, Lessons & Practice",
    favicon: "https://www.khanacademy.org/favicon.ico",
  },
  {
    id: "canvas",
    label: "Canvas",
    title: "Dashboard",
    favicon: "https://du11hjcvx0uqb.cloudfront.net/dist/images/favicon-e10d657a73.ico",
  },
  {
    id: "wikipedia",
    label: "Wikipedia",
    title: "Wikipedia, the free encyclopedia",
    favicon: "https://en.wikipedia.org/static/favicon/wikipedia.ico",
  },
];

const STORAGE_KEY = "z06:cloak";
const PANIC_KEY = "z06:panic";

export function getActiveCloakId(): string {
  if (typeof window === "undefined") return "default";
  return localStorage.getItem(STORAGE_KEY) || "default";
}

export function getActiveCloak(): CloakOption {
  const id = getActiveCloakId();
  return CLOAK_OPTIONS.find((c) => c.id === id) || CLOAK_OPTIONS[0];
}

export function applyCloak(id: string) {
  const cloak = CLOAK_OPTIONS.find((c) => c.id === id) || CLOAK_OPTIONS[0];
  localStorage.setItem(STORAGE_KEY, cloak.id);
  document.title = cloak.title;

  const existing = document.querySelectorAll(
    "link[rel~='icon'], link[rel='shortcut icon']",
  );
  existing.forEach((el) => el.parentElement?.removeChild(el));

  const link = document.createElement("link");
  link.rel = "icon";
  link.href = cloak.favicon;
  document.head.appendChild(link);
}

export const PANIC_DEFAULT_URL = "https://classroom.google.com/";

export function getPanicUrl(): string {
  if (typeof window === "undefined") return PANIC_DEFAULT_URL;
  return localStorage.getItem(PANIC_KEY) || PANIC_DEFAULT_URL;
}

export function setPanicUrl(url: string) {
  localStorage.setItem(PANIC_KEY, url);
}

export function triggerPanic() {
  const url = getPanicUrl();
  try {
    window.location.replace(url);
  } catch {
    window.location.href = url;
  }
}

export function openInAboutBlank() {
  const url = window.location.href;
  const w = window.open("about:blank", "_blank");
  if (!w) return false;
  const doc = w.document;
  doc.open();
  doc.write(
    `<!doctype html><html><head><title>${getActiveCloak().title}</title><link rel="icon" href="${getActiveCloak().favicon}"/><style>html,body,iframe{margin:0;padding:0;border:0;width:100%;height:100%;overflow:hidden}</style></head><body><iframe src="${url}" allow="clipboard-read; clipboard-write"></iframe></body></html>`,
  );
  doc.close();
  return true;
}
