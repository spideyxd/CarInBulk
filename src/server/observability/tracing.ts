/**
 * Tracing helpers built on OpenTelemetry.
 *
 * `withSpan` wraps a unit of work (service call, external API call, DB query
 * batch) in a span. Spans record duration, attributes and exceptions; they are
 * exported when OTEL_EXPORTER_OTLP_ENDPOINT is configured (see instrumentation.ts)
 * and their IDs are stamped on every log line regardless.
 */
import { SpanStatusCode, trace, type Attributes } from "@opentelemetry/api";

const tracer = trace.getTracer("carinbulk");

/**
 * Executes `fn` inside a new active span named `name`.
 * Errors are recorded on the span and re-thrown unchanged.
 */
export async function withSpan<T>(
  name: string,
  attributes: Attributes,
  fn: () => Promise<T>,
): Promise<T> {
  return tracer.startActiveSpan(name, { attributes }, async (span) => {
    try {
      const result = await fn();
      span.setStatus({ code: SpanStatusCode.OK });
      return result;
    } catch (error) {
      span.recordException(error as Error);
      span.setStatus({ code: SpanStatusCode.ERROR, message: (error as Error)?.message });
      throw error;
    } finally {
      span.end();
    }
  });
}
