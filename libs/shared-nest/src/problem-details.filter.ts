import {
  type ArgumentsHost,
  Catch,
  type ExceptionFilter,
  HttpException,
  Logger,
} from "@nestjs/common";
import type { Request, Response } from "express";
import { STATUS_CODES } from "node:http";
import { getCorrelationId } from "./logging";

/** RFC 9457 problem+json for every error. 5xx details are logged, never returned. */
@Catch()
export class ProblemDetailsFilter implements ExceptionFilter {
  private readonly logger = new Logger(ProblemDetailsFilter.name);

  catch(exception: unknown, host: ArgumentsHost) {
    const http = host.switchToHttp();
    const status = exception instanceof HttpException ? exception.getStatus() : 500;
    if (status >= 500) this.logger.error(exception);

    http
      .getResponse<Response>()
      .status(status)
      .type("application/problem+json")
      .json({
        type: "about:blank",
        title: STATUS_CODES[status] ?? "Error",
        status,
        ...(status < 500 && exception instanceof HttpException && { detail: exception.message }),
        instance: http.getRequest<Request>().originalUrl,
        correlationId: getCorrelationId(),
      });
  }
}
