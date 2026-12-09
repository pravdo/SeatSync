import { ConsoleLogger, Logger } from "@nestjs/common";
import type { NextFunction, Request, Response } from "express";
import { AsyncLocalStorage } from "node:async_hooks";
import { randomUUID } from "node:crypto";

export const CORRELATION_HEADER = "x-correlation-id";

// Reuse the caller's ID only if it is short and plain, so it can't break or forge log lines.
const SAFE_ID = /^[\w.-]{1,128}$/;
const storage = new AsyncLocalStorage<string>();

export const getCorrelationId = () => storage.getStore();

/** Nest's JSON logger, plus the service name and the current request's correlation ID. */
export class JsonLogger extends ConsoleLogger {
  constructor(private readonly service: string) {
    super({ json: true, flattenParams: true });
  }

  protected override getJsonLogObject(...args: Parameters<ConsoleLogger["getJsonLogObject"]>) {
    return {
      service: this.service,
      correlationId: getCorrelationId(),
      ...super.getJsonLogObject(...args),
    };
  }
}

export function correlationMiddleware() {
  const logger = new Logger("HTTP");
  return (req: Request, res: Response, next: NextFunction) => {
    const incoming = req.header(CORRELATION_HEADER);
    const correlationId = incoming && SAFE_ID.test(incoming) ? incoming : randomUUID();
    res.setHeader(CORRELATION_HEADER, correlationId);

    const started = performance.now();
    res.on("finish", () =>
      logger.log("request completed", {
        correlationId,
        method: req.method,
        path: req.originalUrl,
        status: res.statusCode,
        durationMs: Math.round(performance.now() - started),
      }),
    );
    storage.run(correlationId, next);
  };
}
