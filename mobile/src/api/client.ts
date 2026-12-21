import { mobilniApi } from '../mobilni-api';

const API_BASE_URL = process.env.EXPO_PUBLIC_API_URL?.replace(/\/$/, '');

export class ApiError extends Error {
  status?: number;

  constructor(message: string, status?: number) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
  }
}

type ApiRequestOptions = Omit<RequestInit, 'body'> & {
  body?: unknown;
};

/** Sends a request to the configured backend and returns its JSON response. */
export async function apiRequest<T>(path: string, options: ApiRequestOptions = {}): Promise<T> {
  if (!API_BASE_URL) {
    throw new ApiError('Nedostaje adresa backenda. Postavite EXPO_PUBLIC_API_URL.');
  }

  const headers = new Headers(options.headers);
  headers.set('Accept', 'application/json');

  let body: BodyInit | undefined;
  if (options.body !== undefined) {
    headers.set('Content-Type', 'application/json');
    body = JSON.stringify(options.body);
  }

  let response: Response;
  try {
    response = await mobilniApi(path.startsWith('/') ? path : `/${path}`, {
      ...options,
      headers,
      body,
    });
  } catch {
    throw new ApiError('Ne mogu se povezati s backendom. Provjerite vezu i pokušajte ponovo.');
  }

  if (!response.ok) {
    const detail = await response.text().catch(() => '');
    throw new ApiError(
      detail || `Zahtjev nije uspio (HTTP ${response.status}).`,
      response.status,
    );
  }

  if (response.status === 204) return undefined as T;

  try {
    return (await response.json()) as T;
  } catch {
    throw new ApiError('Backend je vratio odgovor koji nije moguće pročitati.', response.status);
  }
}

export function apiGet<T>(path: string, options?: Omit<ApiRequestOptions, 'method' | 'body'>) {
  return apiRequest<T>(path, { ...options, method: 'GET' });
}

export function apiPost<T>(path: string, body?: unknown) {
  return apiRequest<T>(path, { method: 'POST', body });
}
