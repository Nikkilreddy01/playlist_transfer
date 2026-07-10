import { AxiosError } from 'axios';

export interface RetryOptions {
  retries?: number;
  baseDelayMs?: number;
}

function isRateLimited(error: unknown): boolean {
  const status = (error as AxiosError)?.response?.status;
  return status === 429 || status === 503;
}

function retryAfterMs(error: unknown): number | null {
  const header = (error as AxiosError)?.response?.headers?.['retry-after'];
  if (!header) return null;
  const seconds = Number(header);
  return Number.isFinite(seconds) ? seconds * 1000 : null;
}

const sleep = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

/**
 * Retries a provider API call with exponential backoff, honoring
 * `Retry-After` when a platform rate-limits us (HTTP 429/503). Anything else
 * (network errors, 4xx auth failures) is rethrown immediately.
 */
export async function retryWithBackoff<T>(
  fn: () => Promise<T>,
  options: RetryOptions = {},
): Promise<T> {
  const { retries = 4, baseDelayMs = 500 } = options;

  let lastError: unknown;
  for (let attempt = 0; attempt <= retries; attempt++) {
    try {
      return await fn();
    } catch (error) {
      lastError = error;
      if (!isRateLimited(error) || attempt === retries) {
        throw error;
      }
      const delay = retryAfterMs(error) ?? baseDelayMs * 2 ** attempt;
      await sleep(delay);
    }
  }
  throw lastError;
}
