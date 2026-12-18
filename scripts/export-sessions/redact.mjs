// Takes secrets, credentials and personal details out of text before it is written to `logs/` (DECISIONS 180).
// Plain Node, no packages. Every rule replaces what it finds with a placeholder that no rule matches again, so a
// second pass over cleaned text finds nothing: that is how `findLeaks` checks the finished files.

const ALLOWED_EMAIL_DOMAINS = [
  'example.com',
  'example.org',
  'example.net',
  'users.noreply.github.com',
];
const ALLOWED_EMAILS = ['noreply@anthropic.com'];
/** Words in a setting's name that make its value a secret. */
const SECRET_NAME =
  '(?:SECRET|PASSWORD|PASSWD|TOKEN|API_KEY|ACCESS_KEY_ID|ACCESS_KEY|PRIVATE_KEY|ENCRYPTION_KEY|KEY_ID|DSN|MONGODB_URI)';

const entropy = (text) => {
  const counts = new Map();
  for (const char of text) counts.set(char, (counts.get(char) ?? 0) + 1);
  return -[...counts.values()].reduce(
    (sum, n) => sum + (n / text.length) * Math.log2(n / text.length),
    0,
  );
};

/** A long run of letters and digits that looks like a generated key rather than a word or a git hash. */
const looksLikeKey = (token) =>
  /[a-z]/.test(token) &&
  /[A-Z0-9]/.test(token) &&
  /\d/.test(token) &&
  !/^[0-9a-f]{40}$/.test(token) &&
  entropy(token) >= 3.6;

const isAllowedEmail = (email) =>
  ALLOWED_EMAILS.includes(email.toLowerCase()) ||
  ALLOWED_EMAIL_DOMAINS.some((domain) => email.toLowerCase().endsWith(`@${domain}`));

const keepIfPlaceholder = (value) => /^(?:<.*>|\[redacted\]|\$\{?\w+\}?|x+|\.{3}|\*+)$/.test(value);

/** Each rule: a name for the report, a pattern, and what to put instead (a string, or a function of the match). */
export const RULES = [
  {
    name: 'private-key',
    pattern: /-----BEGIN [A-Z ]*PRIVATE KEY-----[\s\S]*?-----END [A-Z ]*PRIVATE KEY-----/g,
    to: '[private key]',
  },
  // A database address with a user and password, an error-reporting address with its key, and any other address with a login inside it.
  {
    name: 'address-login',
    pattern: /\b([a-z][a-z0-9+.-]*):\/\/[^\s/@"'<>\\`]+@/gi,
    to: '$1://[redacted]@',
  },
  {
    name: 'database-host',
    pattern: /\b[\w-]+(?:\.[\w-]+)*\.mongodb\.net\b/gi,
    to: '[database-host]',
  },
  { name: 'razorpay-key', pattern: /\brzp_(test|live)_[A-Za-z0-9]+/g, to: 'rzp_$1_[redacted]' },
  {
    name: 'service-key',
    pattern:
      /\b(?:AKIA|ASIA)[0-9A-Z]{12,}|\bAIza[\w-]{20,}|\bgh[pousr]_\w{20,}|\bgithub_pat_\w+|\bsk[-_](?:live|test|ant|proj)?[-_]?[A-Za-z0-9_-]{20,}|\bxox[baprs]-[\w-]+|\bpk\.[A-Za-z0-9]{20,}/g,
    to: '[service key]',
  },
  { name: 'jwt', pattern: /\beyJ[\w-]{10,}\.[\w-]{10,}\.[\w-]{5,}/g, to: '[jwt]' },
  { name: 'bearer', pattern: /\bBearer\s+[\w.~+/=-]{16,}/gi, to: 'Bearer [redacted]' },
  { name: 'cookie', pattern: /\b(?:Set-)?Cookie:\s*[^\n]+/gi, to: 'Cookie: [redacted]' },
  {
    name: 'session-token',
    pattern: /\b([\w.-]*session[_-]?token)=([^\s;"'`]+)/gi,
    to: '$1=[redacted]',
  },
  {
    // NAME=value, NAME: 'value' and "NAME": "value" for any setting whose name says it is secret.
    name: 'secret-setting',
    pattern: new RegExp(
      `\\b([A-Z][A-Z0-9_]*${SECRET_NAME})(["']?\\s*[=:]\\s*)(["'\`]?)([^\\s"'\`,;)}\\]]{6,})`,
      'g',
    ),
    to: (match, [name, glue, quote, value]) =>
      keepIfPlaceholder(value) ? match : `${name}${glue}${quote}[redacted]`,
  },
  {
    name: 'secret-json',
    pattern:
      /(["'](?:password|passwd|secret|token|api[_-]?key|access[_-]?key|authorization)["']\s*:\s*)(["'])([^"'\n]{6,})\2/gi,
    to: (match, [key, quote, value]) =>
      keepIfPlaceholder(value) ? match : `${key}${quote}[redacted]${quote}`,
  },
  {
    name: 'password-in-words',
    pattern: /\b(password|passcode)(\s*(?:is|was|:|=)\s*[`'"]?)([^\s`'",.;)]{8,})/gi,
    to: (match, [word, glue, value]) =>
      keepIfPlaceholder(value) ? match : `${word}${glue}[redacted]`,
  },
  { name: 'hex-id', pattern: /\b[0-9a-f]{32}\b/g, to: '[hex-id]' },
  {
    name: 'email',
    pattern: /\b[A-Za-z0-9._%+-]+@[A-Za-z0-9-]+(?:\.[A-Za-z0-9-]+)*\.[A-Za-z]{2,}\b/g,
    to: (match) => (isAllowedEmail(match) ? match : '[email]'),
  },
  { name: 'local-user', pattern: /\/Users\/muhammedfahiz\b/g, to: '~' },
  { name: 'local-name', pattern: /muhammedfahiz/gi, to: '[user]' },
  {
    name: 'ip-address',
    pattern:
      /\b(?!(?:127\.0\.0\.1|0\.0\.0\.0)\b)(?:25[0-5]|2[0-4]\d|1?\d?\d)(?:\.(?:25[0-5]|2[0-4]\d|1?\d?\d)){3}\b/g,
    to: '[ip]',
  },
  { name: 'phone', pattern: /(?<![\w.])(?:\+91[\s-]?)?[6-9]\d{9}(?![\w.])/g, to: '[phone]' },
  {
    name: 'long-token',
    pattern: /(?<![\w+/=-])[A-Za-z0-9_+=-]{32,}(?![\w+/=-])/g,
    to: (match) => (looksLikeKey(match) ? '[token]' : match),
  },
];

/** Fills `$1`, `$2` in a plain template from the captured groups. */
const fill = (template, captures) => template.replace(/\$(\d)/g, (_, n) => captures[n - 1] ?? '');

/** The captured groups of a match: what String.replace passes after the match, up to the numeric offset. */
const capturesOf = (rest) =>
  rest.slice(
    0,
    rest.findIndex((item) => typeof item === 'number'),
  );

/** Cleans one piece of text. Returns the clean text and how many times each rule fired (counts only, never content). */
export function redact(text, counts = {}) {
  let result = text;
  for (const rule of RULES) {
    result = result.replace(rule.pattern, (match, ...rest) => {
      const captures = capturesOf(rest);
      const replacement =
        typeof rule.to === 'function' ? rule.to(match, captures) : fill(rule.to, captures);
      if (replacement !== match) counts[rule.name] = (counts[rule.name] ?? 0) + 1;
      return replacement;
    });
  }
  return { text: result, counts };
}

/** A second, separate net with its own patterns, in the spirit of the pre-commit hook and CI's gitleaks. */
const INDEPENDENT_NET = [
  ['connection-string', /mongodb(?:\+srv)?:\/\/(?!\[redacted\]@)[^\s"']+:[^\s"'@]+@/],
  ['private-key', /-----BEGIN [A-Z ]*PRIVATE KEY-----/],
  ['cloud-key', /\b(?:AKIA|ASIA)[0-9A-Z]{16}\b/],
  ['live-secret', /\b(?:sk_live_|ghp_|rzp_live_)[0-9A-Za-z]{10,}/],
  ['gmail', /@gmail\.com/i],
  ['local-name', /muhammedfahiz/i],
];

/** Where, if anywhere, finished text still holds something that should have been removed. Line numbers and rule names only. */
export function findLeaks(text) {
  const found = [];
  text.split('\n').forEach((line, index) => {
    const { counts } = redact(line);
    for (const name of Object.keys(counts)) found.push({ line: index + 1, rule: name });
    for (const [name, pattern] of INDEPENDENT_NET)
      if (pattern.test(line)) found.push({ line: index + 1, rule: name });
  });
  return found;
}
