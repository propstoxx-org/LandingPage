const TOKEN_KEY = "token";

export function storeAuthToken(token: string) {
  window.localStorage.setItem(TOKEN_KEY, token);

  const secure = window.location.protocol === "https:" ? "; Secure" : "";
  document.cookie = `${TOKEN_KEY}=${encodeURIComponent(token)}; Path=/; SameSite=Lax${secure}`;
}

export function clearAuthToken() {
  window.localStorage.removeItem(TOKEN_KEY);

  const secure = window.location.protocol === "https:" ? "; Secure" : "";
  document.cookie = `${TOKEN_KEY}=; Path=/; Max-Age=0; SameSite=Lax${secure}`;
}
