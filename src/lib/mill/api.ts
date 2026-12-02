import { API_URL, getToken } from "./config";

export type ApiResult<T> = {
  success: boolean;
  message: string;
  meta?: { page: number; limit: number; total: number } | null;
  data: T;
};

/** thrown when the server answered with an error (not a network problem) */
export class ServerError extends Error {
  status: number;
  constructor(status: number, message: string) {
    super(message);
    this.status = status;
  }
}

/** thrown when there is no connection */
export class OfflineError extends Error {
  constructor(message = "No connection") {
    super(message);
  }
}

/** token expired: keep everything on the phone until the user signs in again */
export class AuthError extends OfflineError {
  constructor() {
    super("Please sign in again");
  }
}

/** server said "too many requests" — wait and try again (not a real error) */
export class RetryLaterError extends OfflineError {
  constructor() {
    super("Server busy, will retry");
  }
}


const isAuthError = (status: number, message: string) =>
  status === 401 || /not authorized|jwt expired|invalid token|jwt malformed/i.test(message);

export const apiFetch = async <T = any>(path: string, init: RequestInit = {}): Promise<ApiResult<T>> => {
  const headers = new Headers(init.headers);
  const token = getToken();
  if (token) headers.set("Authorization", `Bearer ${token}`);
  if (init.body && !(init.body instanceof FormData) && !headers.has("Content-Type")) {
    headers.set("Content-Type", "application/json");
  }

  let res: Response;
  try {
    res = await fetch(`${API_URL}${path}`, { ...init, headers });
  } catch {
    throw new OfflineError();
  }

  let json: any = null;
  try {
    json = await res.json();
  } catch {
    /* empty body */
  }

  if (!res.ok || json?.success === false) {
    const message = json?.message || `Request failed (${res.status})`;
    if (isAuthError(res.status, message)) throw new AuthError();
    // 502/503/504 = server or proxy not reachable → treat like offline
    if ([502, 503, 504].includes(res.status)) throw new OfflineError();
    if (res.status === 429) throw new RetryLaterError();
    throw new ServerError(res.status, message);
  }

  return json as ApiResult<T>;
};

export const apiGet = <T = any>(path: string) => apiFetch<T>(path);

export const qs = (params: Record<string, string | number | boolean | undefined | null>) => {
  const s = new URLSearchParams();
  Object.entries(params).forEach(([k, v]) => {
    if (v !== undefined && v !== null && v !== "") s.set(k, String(v));
  });
  const str = s.toString();
  return str ? `?${str}` : "";
};
