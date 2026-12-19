export function validate(schema) {
  return (req, res, next) => {
    const result = schema.safeParse(req.body ?? {});

    if (!result.success) {
      const details = result.error.issues.map(({ path, message }) => ({
        path: path.join("."),
        message,
      }));
      return res.status(400).json({ error: "Validation failed", details });
    }

    req.body = result.data;
    next();
  };
}
