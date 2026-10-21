export interface Stop {
  id: string;
  name: string;
  address: string;
  phone: string;
  packagesMax: number | null;
}

export type RouteMode = 'single' | 'multi';

export interface RouteStop {
  stop: Stop;
  packages: number;
  instructions: string;
}

export interface RouteDraft {
  mode: RouteMode;
  stops: RouteStop[];
}

export interface CreatedRoute {
  id: string;
  status: 'draft';
  stops: { stop_id: string; packages: number; instructions: string }[];
}

export interface LoadStopsOptions {
  signal?: AbortSignal;
  onRetryAt?: (at: number | null) => void;
}

export interface ApiClient {
  loadStops(options?: LoadStopsOptions): Promise<Stop[]>;
  createRoute(stops: RouteStop[], signal?: AbortSignal): Promise<CreatedRoute>;
}

export type ApiErrorKind = 'http' | 'network' | 'timeout' | 'invalid-response';

export class ApiError extends Error {
  constructor(
    public readonly kind: ApiErrorKind,
    message: string,
    public readonly status?: number,
    public readonly retryAt?: number,
    public readonly fields?: Record<string, string>,
  ) {
    super(message);
    this.name = 'ApiError';
  }
}
