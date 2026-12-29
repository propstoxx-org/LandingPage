export const AUTH_CHANGE_EVENT = "auth-state-change";
export const AUTH_SESSION_EXPIRED_EVENT = "auth-session-expired";

export function notifyAuthChanged() {
  window.dispatchEvent(new Event(AUTH_CHANGE_EVENT));
}
