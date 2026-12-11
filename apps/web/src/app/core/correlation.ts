import { HttpContextToken, HttpInterceptorFn } from "@angular/common/http";
import { inject } from "@angular/core";
import { APP_CONFIG } from "./app-config";

export const CORRELATION_HEADER = "x-correlation-id";

/** Set one ID on several requests to follow a single user action across services. */
export const CORRELATION_ID = new HttpContextToken<string>(() => crypto.randomUUID());

export const correlationInterceptor: HttpInterceptorFn = (req, next) => {
  const { apiUrl } = inject(APP_CONFIG);
  if (!req.url.startsWith(`${apiUrl}/`)) return next(req);
  return next(req.clone({ setHeaders: { [CORRELATION_HEADER]: req.context.get(CORRELATION_ID) } }));
};
