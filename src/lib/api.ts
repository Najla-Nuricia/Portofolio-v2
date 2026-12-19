import { ApiError } from "../../schema/api";
import * as Effect from "effect/Effect";

export { ApiError };

export const attempt = <A>(
  evaluate: () => Promise<A>,
  error: { message: string; status: number },
) =>
  Effect.tryPromise({
    try: evaluate,
    catch: () => new ApiError(error),
  });
