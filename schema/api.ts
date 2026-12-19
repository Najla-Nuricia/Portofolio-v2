import * as Data from "effect/Data";

export class ApiError extends Data.TaggedError("ApiError")<{
  message: string;
  status: number;
}> {}

export const artImageName = /^[a-z0-9.-]+$/;
