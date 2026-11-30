/**
 * Dependency-free, line-based syntax tokenizers for the small set of formats
 * Parsory shows (pretty-printed JSON, llms.txt markdown, shell, HTML and
 * TypeScript snippets). Pure functions: safe in Server and Client Components.
 */

export type CodeLanguage = "json" | "markdown" | "shell" | "html" | "typescript" | "plain";

export type TokenKind =
  | "plain"
  | "key"
  | "string"
  | "number"
  | "literal"
  | "punct"
  | "comment"
  | "heading"
  | "subheading"
  | "quote"
  | "marker"
  | "link"
  | "url"
  | "strong"
  | "code"
  | "flag"
  | "command"
  | "variable"
  | "tag"
  | "attr";

export interface Token {
  text: string;
  kind: TokenKind;
}

export type TokenLine = Token[];

function pushToken(line: TokenLine, text: string, kind: TokenKind) {
  if (!text) return;
  const last = line[line.length - 1];
  if (last && last.kind === kind) {
    last.text += text;
  } else {
    line.push({ text, kind });
  }
}

function splitLines(source: string): string[] {
  return source.replace(/\r\n?/g, "\n").split("\n");
}

/* ----------------------------------------------------------------- JSON -- */

const JSON_TOKEN =
  /("(?:[^"\\]|\\.)*")(\s*:)?|(-?\d+(?:\.\d+)?(?:[eE][+-]?\d+)?)|\b(true|false|null)\b|([{}[\],:])|(\s+)|([^\s"{}[\],:]+)/g;

export function tokenizeJson(source: string): TokenLine[] {
  return splitLines(source).map((raw) => {
    const line: TokenLine = [];
    for (const match of raw.matchAll(JSON_TOKEN)) {
      const [, str, colon, num, literal, punct, space, other] = match;
      if (str !== undefined) {
        if (colon !== undefined) {
          pushToken(line, str, "key");
          pushToken(line, colon, "punct");
        } else {
          pushToken(line, str, "string");
        }
      } else if (num !== undefined) {
        pushToken(line, num, "number");
      } else if (literal !== undefined) {
        pushToken(line, literal, "literal");
      } else if (punct !== undefined) {
        pushToken(line, punct, "punct");
      } else if (space !== undefined) {
        pushToken(line, space, "plain");
      } else if (other !== undefined) {
        pushToken(line, other, "plain");
      }
    }
    return line;
  });
}

/* ------------------------------------------------------- llms.txt / MD -- */

const MD_INLINE =
  /\[([^\]\n]*)\]\(([^)\s]*)\)|(https?:\/\/[^\s)<>]+)|\*\*([^*\n]+)\*\*|`([^`\n]+)`/g;

function tokenizeMarkdownInline(text: string, line: TokenLine) {
  let cursor = 0;
  for (const match of text.matchAll(MD_INLINE)) {
    const index = match.index ?? 0;
    pushToken(line, text.slice(cursor, index), "plain");
    const [whole, linkText, linkHref, bareUrl, strong, code] = match;
    if (linkText !== undefined && linkHref !== undefined) {
      pushToken(line, "[", "punct");
      pushToken(line, linkText, "link");
      pushToken(line, "](", "punct");
      pushToken(line, linkHref, "url");
      pushToken(line, ")", "punct");
    } else if (bareUrl !== undefined) {
      pushToken(line, bareUrl, "url");
    } else if (strong !== undefined) {
      pushToken(line, "**", "punct");
      pushToken(line, strong, "strong");
      pushToken(line, "**", "punct");
    } else if (code !== undefined) {
      pushToken(line, `\`${code}\``, "code");
    } else {
      pushToken(line, whole, "plain");
    }
    cursor = index + whole.length;
  }
  pushToken(line, text.slice(cursor), "plain");
}

export function tokenizeMarkdown(source: string): TokenLine[] {
  return splitLines(source).map((raw) => {
    const line: TokenLine = [];
    const heading = /^(#{1,6})(\s+)(.*)$/.exec(raw);
    if (heading) {
      const [, hashes = "", gap = "", rest = ""] = heading;
      pushToken(line, hashes, "marker");
      pushToken(line, gap, "plain");
      pushToken(line, rest, hashes.length === 1 ? "heading" : "subheading");
      return line;
    }
    if (/^\s*<!--.*-->\s*$/.test(raw)) {
      pushToken(line, raw, "comment");
      return line;
    }
    if (/^>\s?/.test(raw)) {
      pushToken(line, raw, "quote");
      return line;
    }
    const list = /^(\s*)([-*+]|\d+\.)(\s+)(.*)$/.exec(raw);
    if (list) {
      const [, indent = "", marker = "", gap = "", rest = ""] = list;
      pushToken(line, indent, "plain");
      pushToken(line, marker, "marker");
      pushToken(line, gap, "plain");
      tokenizeMarkdownInline(rest, line);
      return line;
    }
    tokenizeMarkdownInline(raw, line);
    return line;
  });
}

/* ---------------------------------------------------------------- Shell -- */

const SHELL_COMMANDS = new Set([
  "curl",
  "jq",
  "echo",
  "sleep",
  "seq",
  "for",
  "in",
  "do",
  "done",
  "if",
  "then",
  "fi",
  "set",
  "exit",
  "break",
]);

const SHELL_TOKEN =
  /(#.*$)|('[^']*'|"(?:[^"\\]|\\.)*")|(\$\{?[A-Za-z_][A-Za-z0-9_]*\}?|\$\()|((?:^|(?<=\s))--?[A-Za-z][\w-]*)|(https?:\/\/[^\s'"]+)|(\|\||&&|[|;\\[\]()])|(\s+)|([^\s'"$|;\\[\]()]+)/g;

export function tokenizeShell(source: string): TokenLine[] {
  return splitLines(source).map((raw) => {
    const line: TokenLine = [];
    for (const match of raw.matchAll(SHELL_TOKEN)) {
      const [, comment, str, variable, flag, url, punct, space, word] = match;
      if (comment !== undefined) pushToken(line, comment, "comment");
      else if (str !== undefined) pushToken(line, str, "string");
      else if (variable !== undefined) pushToken(line, variable, "variable");
      else if (flag !== undefined) pushToken(line, flag, "flag");
      else if (url !== undefined) pushToken(line, url, "url");
      else if (punct !== undefined) pushToken(line, punct, "punct");
      else if (space !== undefined) pushToken(line, space, "plain");
      else if (word !== undefined) {
        if (SHELL_COMMANDS.has(word)) pushToken(line, word, "command");
        else if (/^\d+$/.test(word)) pushToken(line, word, "number");
        else pushToken(line, word, "plain");
      }
    }
    return line;
  });
}

/* ----------------------------------------------------------------- HTML -- */

const HTML_TOKEN = /(<\/?)([A-Za-z][\w-]*)|(\s)([A-Za-z-:]+)(?==)|(=)("[^"]*"|'[^']*')|(\/?>)|([^<>=\s]+|\s+|[<>=])/g;

export function tokenizeHtml(source: string): TokenLine[] {
  return splitLines(source).map((raw) => {
    const line: TokenLine = [];
    for (const match of raw.matchAll(HTML_TOKEN)) {
      const [, open, tag, attrSpace, attr, equals, value, close, rest] = match;
      if (open !== undefined && tag !== undefined) {
        pushToken(line, open, "punct");
        pushToken(line, tag, "tag");
      } else if (attrSpace !== undefined && attr !== undefined) {
        pushToken(line, attrSpace, "plain");
        pushToken(line, attr, "attr");
      } else if (equals !== undefined && value !== undefined) {
        pushToken(line, equals, "punct");
        pushToken(line, value, "string");
      } else if (close !== undefined) {
        pushToken(line, close, "punct");
      } else if (rest !== undefined) {
        pushToken(line, rest, "plain");
      }
    }
    return line;
  });
}

/* ----------------------------------------------------------- TypeScript -- */

const TS_KEYWORDS = new Set([
  "as",
  "async",
  "await",
  "const",
  "else",
  "export",
  "for",
  "from",
  "function",
  "if",
  "import",
  "interface",
  "let",
  "new",
  "of",
  "return",
  "throw",
  "type",
  "typeof",
]);

const TS_LITERALS = new Set(["true", "false", "null", "undefined"]);

/**
 * Single-line snippets only (no multi-line template literals): comments,
 * strings, numbers, called identifiers, identifiers, punctuation.
 */
const TS_TOKEN =
  /(\/\/.*$)|(`(?:[^`\\]|\\.)*`|'(?:[^'\\]|\\.)*'|"(?:[^"\\]|\\.)*")|(\b\d+(?:\.\d+)?\b)|([A-Za-z_$][\w$]*)(?=\s*\()|([A-Za-z_$][\w$]*)|([{}()[\];,.:=<>+\-*/!?&|%]+)|(\s+)|(.)/g;

export function tokenizeTypeScript(source: string): TokenLine[] {
  return splitLines(source).map((raw) => {
    const line: TokenLine = [];
    for (const match of raw.matchAll(TS_TOKEN)) {
      const [, comment, str, num, call, word, punct, space, other] = match;
      if (comment !== undefined) pushToken(line, comment, "comment");
      else if (str !== undefined) pushToken(line, str, "string");
      else if (num !== undefined) pushToken(line, num, "number");
      else if (call !== undefined) pushToken(line, call, TS_KEYWORDS.has(call) ? "tag" : "command");
      else if (word !== undefined) {
        if (TS_KEYWORDS.has(word)) pushToken(line, word, "tag");
        else if (TS_LITERALS.has(word)) pushToken(line, word, "literal");
        else pushToken(line, word, "plain");
      } else if (punct !== undefined) pushToken(line, punct, "punct");
      else if (space !== undefined) pushToken(line, space, "plain");
      else if (other !== undefined) pushToken(line, other, "plain");
    }
    return line;
  });
}

export function tokenize(source: string, language: CodeLanguage): TokenLine[] {
  switch (language) {
    case "json":
      return tokenizeJson(source);
    case "markdown":
      return tokenizeMarkdown(source);
    case "shell":
      return tokenizeShell(source);
    case "html":
      return tokenizeHtml(source);
    case "typescript":
      return tokenizeTypeScript(source);
    default:
      return splitLines(source).map((text): TokenLine => (text ? [{ text, kind: "plain" }] : []));
  }
}
