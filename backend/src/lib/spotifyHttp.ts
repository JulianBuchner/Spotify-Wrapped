import axios from "axios";

/**
 * The HTTP client for every Spotify call. An AxiosError carries the whole request, so logging
 * one writes the client secret and the tokens to the journal. This client rejects with a
 * SpotifyApiError instead, which holds nothing but the outcome.
 */
export class SpotifyApiError extends Error {
  constructor(
    message: string,
    /** HTTP status; undefined when no response arrived (network error, timeout). */
    readonly status: number | undefined,
    /** Spotify's error code or message, e.g. "invalid_grant". */
    readonly reason: string | undefined
  ) {
    super(message);
    this.name = "SpotifyApiError";
  }
}

const text = (v: unknown) => (typeof v === "string" && v.length > 0 ? v : undefined);

function toSpotifyApiError(err: unknown): unknown {
  if (!axios.isAxiosError(err)) return err;
  const body = err.response?.data as any;
  // The token endpoint answers { error, error_description }, the Web API { error: { message } }.
  const reason = text(body?.error) ?? text(body?.error?.message);
  const description = text(body?.error_description);
  const request = `${err.config?.method?.toUpperCase() ?? "GET"} ${(err.config?.url ?? "").split("?")[0]}`;
  const outcome = err.response ? String(err.response.status) : (err.code ?? "no response");
  const detail = [reason, description && `(${description})`].filter(Boolean).join(" ");
  return new SpotifyApiError(
    `Spotify ${request} failed: ${outcome}${detail ? ` ${detail}` : ""}`,
    err.response?.status,
    reason
  );
}

export const spotifyHttp = axios.create();
spotifyHttp.interceptors.response.use(undefined, (err) => Promise.reject(toSpotifyApiError(err)));
