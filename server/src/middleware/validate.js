const validate = (schema) => (req, res, next) => {
  const result = schema.safeParse(req.body);
  if (!result.success) {
    const error = result.error.errors[0].message;
    return res.status(400).json({ message: error });
  }
  next();
};

module.exports = validate;
