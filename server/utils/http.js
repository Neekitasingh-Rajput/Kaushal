// Consistent response envelope and errors.
export class ApiError extends Error {
  constructor(status, message, details) {
    super(message);
    this.status = status;
    this.details = details;
  }
}

export const ok = (res, data, status = 200) => res.status(status).json({ success: true, data });

/** Throws a 404 if a lookup returned nothing. */
export function found(doc, what = 'Record') {
  if (!doc) throw new ApiError(404, `${what} not found`);
  return doc;
}

export const same = (a, b) => String(a?._id ?? a) === String(b?._id ?? b);
