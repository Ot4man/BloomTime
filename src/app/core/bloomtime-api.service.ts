import { Injectable } from '@angular/core';

export class BloomtimeApiError extends Error {
  constructor(
    message: string,
    readonly status: number,
  ) {
    super(message);
    this.name = 'BloomtimeApiError';
  }
}

@Injectable({ providedIn: 'root' })
export class BloomtimeApiService {
  private accessToken: string | null = null;
  private onUnauthorized?: () => void;

  setAccessToken(token: string | null, onUnauthorized?: () => void): void {
    this.accessToken = token;
    this.onUnauthorized = onUnauthorized;
  }

  get<T>(path: string, headers?: HeadersInit): Promise<T> {
    return this.request<T>(path, { method: 'GET', headers });
  }

  post<T>(path: string, body?: unknown, headers?: HeadersInit): Promise<T> {
    return this.request<T>(path, {
      method: 'POST',
      headers,
      body: body === undefined ? undefined : JSON.stringify(body),
    });
  }

  put<T>(path: string, body: unknown): Promise<T> {
    return this.request<T>(path, { method: 'PUT', body: JSON.stringify(body) });
  }

  patch<T>(path: string, body?: unknown, headers?: HeadersInit): Promise<T> {
    return this.request<T>(path, {
      method: 'PATCH',
      headers,
      body: body === undefined ? undefined : JSON.stringify(body),
    });
  }

  delete<T>(path: string, headers?: HeadersInit): Promise<T> {
    return this.request<T>(path, { method: 'DELETE', headers });
  }

  private async request<T>(path: string, init: RequestInit): Promise<T> {
    const headers = new Headers(init.headers);
    headers.set('Accept', 'application/json');
    if (init.body !== undefined) {
      headers.set('Content-Type', 'application/json');
    }
    const publicAuthRequest = path.startsWith('/auth/') && path !== '/auth/me';
    const token = publicAuthRequest || headers.has('Authorization') ? null : this.accessToken;
    if (token) {
      headers.set('Authorization', `Bearer ${token}`);
    }

    const response = await fetch(`/api${path}`, {
      ...init,
      headers,
      credentials: 'include',
    });

    if (!response.ok) {
      // A delayed response from a previous login must not invalidate the new session.
      if (response.status === 401 && token && token === this.accessToken) {
        this.onUnauthorized?.();
      }
      let message = `Request failed (${response.status}).`;
      const text = await response.text();
      if (text) {
        try {
          const payload = JSON.parse(text) as { message?: unknown };
          if (typeof payload.message === 'string') {
            message = payload.message;
          }
        } catch {
          message = text;
        }
      }
      throw new BloomtimeApiError(message, response.status);
    }

    if (response.status === 204) {
      return undefined as T;
    }
    return (await response.json()) as T;
  }
}
