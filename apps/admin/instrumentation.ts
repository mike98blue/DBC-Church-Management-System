/** On free hosting both services sleep; wake the API as soon as the admin starts. */
export function register() {
  const base = process.env.NEXT_PUBLIC_API_URL;
  if (base) void fetch(`${base}/healthz`).catch(() => {});
}
