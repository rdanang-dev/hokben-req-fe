import axios from "axios";
import {
  type ApiResponse,
  type PaginatedApiResponse,
  type PaginationMeta,
  unwrapPaginatedResponse,
  unwrapResponse,
} from "./api-response";

const API_BASE = "/api/v1";

export interface ScopedPermission {
  c: string;
  s: string;
  sid?: string;
}

export interface UserProfile {
  id: string;
  tenant_id: string;
  email: string;
  full_name: string;
  roles: string[];
  role_ids?: string[];
  is_active: boolean;
  permissions?: ScopedPermission[];
}

export interface AuthResponse {
  access_token: string;
  refresh_token: string;
  expires_in: number;
  user: UserProfile;
}

export interface LoginRequest {
  email: string;
  password: string;
}

let accessToken: string | null = null;
let refreshToken: string | null = null;

export function setTokens(access: string, refresh: string) {
  accessToken = access;
  refreshToken = refresh;
  if (typeof window !== "undefined") {
    localStorage.setItem("access_token", access);
    localStorage.setItem("refresh_token", refresh);
    document.cookie = `access_token=${access}; path=/; max-age=900; SameSite=Lax`;
  }
}

export function loadTokens() {
  if (typeof window !== "undefined") {
    accessToken = localStorage.getItem("access_token");
    refreshToken = localStorage.getItem("refresh_token");
  }
  return { accessToken, refreshToken };
}

export function clearTokens() {
  accessToken = null;
  refreshToken = null;
  if (typeof window !== "undefined") {
    localStorage.removeItem("access_token");
    localStorage.removeItem("refresh_token");
    document.cookie = "access_token=; path=/; max-age=0";
  }
}

const api = axios.create({ baseURL: API_BASE });

api.interceptors.request.use((config) => {
  loadTokens();
  if (accessToken) {
    config.headers.Authorization = `Bearer ${accessToken}`;
  }
  return config;
});

let refreshPromise: Promise<string> | null = null;

api.interceptors.response.use(
  (res) => res,
  async (err) => {
    const original = err.config;
    if (err.response?.status === 401 && original && !original._retry && refreshToken) {
      original._retry = true;
      if (!refreshPromise) {
        refreshPromise = axios
          .post<ApiResponse<AuthResponse>>(`${API_BASE}/auth/refresh`, {
            refresh_token: refreshToken,
          })
          .then(({ data }) => {
            const auth = unwrapResponse(data);
            setTokens(auth.access_token, auth.refresh_token);
            return auth.access_token;
          })
          .catch((refreshErr) => {
            clearTokens();
            if (typeof window !== "undefined") window.location.href = "/login";
            return Promise.reject(refreshErr);
          })
          .finally(() => {
            refreshPromise = null;
          });
      }

      try {
        const token = await refreshPromise;
        original.headers.Authorization = `Bearer ${token}`;
        return api(original);
      } catch {
        return Promise.reject(err);
      }
    }
    return Promise.reject(err);
  }
);

export default api;

export async function fetchOne<T>(
  path: string,
  params?: Record<string, string | number | undefined>
): Promise<T> {
  const { data } = await api.get<ApiResponse<T>>(path, { params });
  return unwrapResponse(data);
}

export async function fetchPaginated<T>(
  path: string,
  params?: Record<string, string | number | undefined>
): Promise<{ items: T[]; meta: PaginationMeta }> {
  const { data } = await api.get<PaginatedApiResponse<T>>(path, { params });
  return unwrapPaginatedResponse(data);
}

export async function postData<TReq, TRes>(
  path: string,
  body: TReq,
  headers?: Record<string, string>
): Promise<TRes> {
  const { data } = await api.post<ApiResponse<TRes>>(path, body, { headers });
  return unwrapResponse(data);
}

export async function putData<TReq, TRes>(path: string, body: TReq): Promise<TRes> {
  const { data } = await api.put<ApiResponse<TRes>>(path, body);
  return unwrapResponse(data);
}

export async function deleteData(path: string): Promise<void> {
  const { data } = await api.delete<ApiResponse<unknown>>(path);
  unwrapResponse(data);
}

export async function login(req: LoginRequest): Promise<AuthResponse> {
  const auth = await postData<LoginRequest, AuthResponse>("/auth/login", req);
  setTokens(auth.access_token, auth.refresh_token);
  return auth;
}

export async function logout(): Promise<void> {
  const { refreshToken: rt } = loadTokens();
  try {
    await api.post("/auth/logout", { refresh_token: rt ?? "" });
  } catch {
    // Best-effort revoke
  } finally {
    clearTokens();
    if (typeof window !== "undefined") {
      window.location.href = "/login";
    }
  }
}
