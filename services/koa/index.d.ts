import { ZodError } from "zod";

interface HandleErrorArgs {
  ctx: any;
  error: ZodError;
}
export declare function handleError(
  arg: HandleErrorArgs,
  code: number = 400,
  errorName: string = "Bad Request"
): never;
 