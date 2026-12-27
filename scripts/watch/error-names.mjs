// The error names an issue may show outside its code block. A name is an identifier, but a forged
// one can still say something (`Para_is_a_scam`), so only one that is known goes in a title.

const JAVASCRIPT = [
  'Error',
  'AggregateError',
  'EvalError',
  'RangeError',
  'ReferenceError',
  'SyntaxError',
  'TypeError',
  'URIError',
  // Firefox's own, for too much recursion.
  'InternalError',
];

/** The browser's, by the name a DOMException carries: storage, fetch, WebGL, workers, the DOM. */
const DOM_EXCEPTIONS = [
  'DOMException',
  'AbortError',
  'ConstraintError',
  'DataCloneError',
  'DataError',
  'EncodingError',
  'HierarchyRequestError',
  'IndexSizeError',
  'InvalidAccessError',
  'InvalidCharacterError',
  'InvalidNodeTypeError',
  'InvalidStateError',
  'NetworkError',
  'NotAllowedError',
  'NotFoundError',
  'NotReadableError',
  'NotSupportedError',
  'OperationError',
  'QuotaExceededError',
  'ReadOnlyError',
  'SecurityError',
  'TimeoutError',
  'TransactionInactiveError',
  'UnknownError',
  'VersionError',
];

/** Zod's, as its two builds name it, and Supabase's. */
const LIBRARIES = [
  '$ZodError',
  'ZodError',
  'AuthApiError',
  'AuthError',
  'AuthRetryableFetchError',
  'AuthSessionMissingError',
  'AuthUnknownError',
  'PostgrestError',
];

/** Para's own fixed names (.scratch/error-reports/issues/04 and 07). */
const PARA = ['MapTimeout', 'IndexInvalid', 'LineInvalid'];

export const KNOWN_NAMES = [...JAVASCRIPT, ...DOM_EXCEPTIONS, ...LIBRARIES, ...PARA];
