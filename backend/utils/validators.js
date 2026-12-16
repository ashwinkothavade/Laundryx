// One password policy for signup (model) and reset (controller). They used to
// carry two different patterns, so a password accepted at signup could be
// refused at reset, or the reverse.
const PASSWORD_PATTERN =
  /^(?=.*[a-z])(?=.*[A-Z])(?=.*\d)(?=.*[^a-zA-Z0-9]).{8,}$/;
const PASSWORD_MESSAGE =
  'Password must be at least 8 characters long and must contain at least one lowercase letter, one uppercase letter, one numeric digit, and one special character';

// Request values reach Mongo filters, so an object such as {"$ne": ""} would
// be read as a query operator rather than a literal. Requiring a real string
// is what stops that NoSQL operator injection.
const isNonEmptyString = (value) =>
  typeof value === 'string' && value.trim() !== '';

// Casting a malformed id throws inside Mongoose and used to surface as a 500
// for what is plainly a bad request. Strict 24-hex check because Mongoose's
// isValidObjectId also accepts any 12-character string.
const isObjectId = (value) =>
  typeof value === 'string' && /^[0-9a-fA-F]{24}$/.test(value);

// Express middleware: 400 when the named route param is not an ObjectId.
const validateIdParam =
  (name = 'id') =>
  (req, resp, next) =>
    isObjectId(req.params[name])
      ? next()
      : resp.status(400).json({ message: 'Invalid id' });

module.exports = {
  PASSWORD_PATTERN,
  PASSWORD_MESSAGE,
  isNonEmptyString,
  isObjectId,
  validateIdParam,
};
