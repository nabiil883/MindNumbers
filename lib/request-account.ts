type TokenSource = () => Promise<string | undefined>;
let tokenSource: TokenSource | undefined;
export function useHostedIdentity(source: TokenSource) { tokenSource = source; }
export async function accountFetch(path: string, options: RequestInit = {}) {
  const headers = new Headers(options.headers);
  if (tokenSource) {
    const token = await tokenSource();
    if (token) headers.set("authorization", "Bearer " + token);
  }
  return fetch(path, { ...options, headers, cache: "no-store" });
}
