import { Injectable } from '@angular/core';

const REQUEST_TIMEOUT_MS = 20_000;

export class BloomtimeApiError extends Error {
  constructor(
    message: string,
    readonly status: number,
    readonly code?: string,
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

    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), REQUEST_TIMEOUT_MS);
    try {
      const response = await fetch(`/api${path}`, {
        ...init,
        headers,
        credentials: 'include',
        signal: controller.signal,
      });

      if (!response.ok) {
        // A delayed response from a previous login must not invalidate the new session.
        if (response.status === 401 && token && token === this.accessToken) {
          this.onUnauthorized?.();
        }
        let message = this.defaultMessage(response.status);
        let code: string | undefined;
        const body = await response.text();
        if (body) {
          try {
            const payload: unknown = JSON.parse(body);
            if (payload && typeof payload === 'object') {
              const error = payload as { message?: unknown; code?: unknown; fieldErrors?: unknown };
              if (typeof error.message === 'string' && error.message.trim()) message = error.message.trim();
              if (typeof error.code === 'string') code = error.code;
              if (response.status === 400 && error.fieldErrors && typeof error.fieldErrors === 'object') {
                const fields = Object.entries(error.fieldErrors).find(([, value]) => typeof value === 'string');
                if (fields) message = `Please check ${fields[0]}: ${fields[1]}`;
              }
            }
          } catch { /* Non-JSON server responses can contain internal details. */ }
        }
        throw new BloomtimeApiError(message, response.status, code);
      }

      if (response.status === 204) {
        return undefined as T;
      }
      try {
        return (await response.json()) as T;
      } catch (error) {
        if (controller.signal.aborted) throw error;
        throw new BloomtimeApiError('BloomTime returned an invalid response. Please try again.', 502);
      }
    } catch (error) {
      if (error instanceof BloomtimeApiError) throw error;
      throw new BloomtimeApiError(
        controller.signal.aborted
          ? 'The request timed out. Please try again.'
          : 'Cannot reach BloomTime. Check your connection and try again.',
        controller.signal.aborted ? 408 : 0,
      );
    } finally {
      clearTimeout(timeout);
    }
  }

  private defaultMessage(status: number): string {
    if (status === 401) return 'Your session has expired. Please sign in again.';
    if (status === 403) return 'You do not have permission to do that.';
    if (status === 404) return 'The requested item was not found.';
    if (status === 409) return 'This item changed. Refresh and try again.';
    if (status >= 500) return 'BloomTime is temporarily unavailable. Please try again.';
    return 'The request could not be completed. Please try again.';
  }
}
