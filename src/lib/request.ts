import { backend } from "@/axios-client";
import { AxiosError } from "axios";

export interface RequestConfig {
  body?: object;
  queryParams?: object;
}

/**
 * A single validation error from the backend ("Input error" responses).
 */
export interface FieldError {
  field: string;
  message: string;
}

interface ErrorResponse {
  statusCode: number;
  data: string;
  /** Combined `pathErrors` and `bodyErrors`, if the backend sent any */
  fieldErrors?: FieldError[];
}

interface UnknownError {
  cause: string;
}

/**
 * Result that contains a `result` or an `error`, but not both.
 */
export type Result<T> =
  | { result: T; error?: never }
  | { result?: never; error: ErrorResponse | UnknownError };

/**
 * Makes a request to the backend with the given `method` and `path`. Additionally, you
 * can provide body and query parameters in the `requestConfig`. Returns a `Result`
 * containing either `result` on success or `error` on error.
 * @param method - HTTP method
 * @param path - Resource path (not including the base URL)
 * @param requestConfig - additionally request parameters
 * @returns `Result` containing `result` key on success or `error` key on error
 */
export async function request<T>(
  method: string,
  path: string,
  requestConfig?: RequestConfig,
): Promise<Result<T>> {
  try {
    // const req: AxiosRequestConfig
    const response = await backend.request<T>({
      method: method,
      url: path,
      data: requestConfig?.body,
      params: requestConfig?.queryParams,
    });

    return {
      result: response.data,
    };
  } catch (err) {
    if (err instanceof AxiosError && err.response) {
      const fieldErrors: FieldError[] = [
        ...(err.response.data?.pathErrors ?? []),
        ...(err.response.data?.bodyErrors ?? []),
      ];

      return {
        error: {
          statusCode: err.response.status,
          data: err.response.data?.error ?? err.message,
          fieldErrors: fieldErrors.length > 0 ? fieldErrors : undefined,
        },
      };
    }

    return {
      error: {
        cause: `${method} ${path}`,
      },
    };
  }
}

/**
 * Converts the field errors of a failed request into a map of field name to error
 * message. If a field has multiple errors, only the first is kept. Returns an empty
 * object if there are no field errors.
 * @param error - `error` from a `Result`
 * @returns Map of field name to error message
 */
export function toFieldErrors(
  error: ErrorResponse | UnknownError,
): Record<string, string> {
  const fieldErrors: Record<string, string> = {};
  if (!("fieldErrors" in error) || error.fieldErrors === undefined) {
    return fieldErrors;
  }

  for (const { field, message } of error.fieldErrors) {
    fieldErrors[field] ??= message;
  }
  return fieldErrors;
}
