import { ZodError } from "zod";

export function validate(schema, source) {
  return (req, _res, next) => {
    const result = schema.safeParse(req[source]);

    if (!result.success) {
      return next(result.error);
    }

    req.validated ??= {};
    req.validated[source] = result.data;
    return next();
  };
}

export function formatZodDetails(error) {
  if (!(error instanceof ZodError)) {
    return undefined;
  }

  return error.issues.map((issue) => ({
    path: issue.path.join("."),
    message: issue.message,
  }));
}
