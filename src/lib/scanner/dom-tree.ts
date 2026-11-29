import * as cheerio from "cheerio";
import type { AnyNode, Element } from "domhandler";
import type { DomTreeNode } from "@/types/scan";

const SEMANTIC_LANDMARK_TAGS = new Set([
  "html",
  "head",
  "body",
  "header",
  "nav",
  "main",
  "section",
  "article",
  "aside",
  "footer",
  "form",
]);

const SKIP_TAGS = new Set([
  "script",
  "style",
  "noscript",
  "svg",
  "path",
  "iframe",
  "template",
  "link",
  "meta",
  "br",
  "hr",
]);

const UTILITY_CLASS_REGEX =
  /^(?:flex|grid|block|inline|hidden|relative|absolute|fixed|sticky|w-|h-|min-|max-|p[xytrbl]?-|m[xytrbl]?-|gap-|space-|text-|bg-|border|rounded|shadow|opacity|z-|overflow|items-|justify-|col-|row-|sm:|md:|lg:|xl:|2xl:|hover:|focus:|dark:|transition|duration|ease|cursor|select)/;

function pickSemanticClass(classAttr?: string): string | null {
  if (!classAttr) return null;
  const classes = classAttr
    .split(/\s+/)
    .map((c) => c.trim())
    .filter(Boolean);

  for (const cls of classes) {
    if (cls.length < 2 || cls.length > 36) continue;
    if (!/^[a-zA-Z][a-zA-Z0-9_-]*$/.test(cls)) continue;
    if (UTILITY_CLASS_REGEX.test(cls)) continue;
    return cls;
  }
  return null;
}

function inferRole(tag: string, roleAttr?: string): string {
  if (roleAttr) return roleAttr;
  switch (tag) {
    case "html":
      return "document";
    case "head":
      return "metadata";
    case "body":
      return "viewport";
    case "header":
      return "banner";
    case "nav":
      return "navigation";
    case "main":
      return "main-content";
    case "section":
      return "region";
    case "article":
      return "article";
    case "aside":
      return "complementary";
    case "footer":
      return "contentinfo";
    case "form":
      return "form";
    default:
      return "container";
  }
}

function buildSelector(el: Element): string {
  const tag = el.tagName.toLowerCase();
  const id = el.attribs?.id?.trim();
  if (id && /^[a-zA-Z][a-zA-Z0-9_-]{0,30}$/.test(id)) {
    return `${tag}#${id}`;
  }
  const semanticClass = pickSemanticClass(el.attribs?.class);
  if (semanticClass) {
    return `${tag}.${semanticClass}`;
  }
  return tag;
}

function isElement(node: AnyNode): node is Element {
  return node.type === "tag" || node.type === "script" || node.type === "style";
}

function extractNode(
  $: cheerio.CheerioAPI,
  el: Element,
  depth: number,
  maxDepth: number,
): DomTreeNode {
  const tag = el.tagName.toLowerCase();
  const $el = $(el);
  const descendantsCount = $el.find("*").length + 1;
  const textContent = $el
    .clone()
    .find("script,style,noscript,svg")
    .remove()
    .end()
    .text()
    .replace(/\s+/g, " ")
    .trim();
  const tokenEstimate = Math.ceil(textContent.length / 4);

  const children: DomTreeNode[] = [];

  if (depth < maxDepth && tag !== "head") {
    const rawChildren = el.children.filter(isElement);
    for (const child of rawChildren) {
      const childTag = child.tagName.toLowerCase();
      if (SKIP_TAGS.has(childTag)) continue;

      const isLandmark = SEMANTIC_LANDMARK_TAGS.has(childTag);
      const hasSemanticId = Boolean(child.attribs?.id);
      const hasSemanticClass = Boolean(pickSemanticClass(child.attribs?.class));
      const childDescendants = $(child).find("*").length;

      // Include landmarks directly, or meaningful structural containers, or unwrap single wrapper divs
      if (isLandmark || (childTag === "div" && (hasSemanticId || hasSemanticClass) && childDescendants >= 3)) {
        children.push(extractNode($, child, depth + 1, maxDepth));
      } else if (childTag === "div" && childDescendants >= 4) {
        // Transparently promote semantic grandchildren inside generic Next.js/React wrapper divs
        const promoted = child.children
          .filter(isElement)
          .filter((grand) => SEMANTIC_LANDMARK_TAGS.has(grand.tagName.toLowerCase()));
        for (const grand of promoted) {
          children.push(extractNode($, grand, depth + 1, maxDepth));
          if (children.length >= 10) break;
        }
      }

      if (children.length >= 10) break;
    }
  }

  return {
    tag,
    selector: buildSelector(el),
    role: inferRole(tag, el.attribs?.role),
    nodeCount: descendantsCount,
    tokenEstimate,
    children,
  };
}

export function buildSemanticDomTree(html: string): {
  domTree: DomTreeNode;
  totalNodes: number;
} {
  const $ = cheerio.load(html || "<html><head></head><body></body></html>");
  const totalNodes = $("*").length;

  const htmlEl = $("html").get(0);
  if (htmlEl && isElement(htmlEl)) {
    return {
      domTree: extractNode($, htmlEl, 0, 4),
      totalNodes,
    };
  }

  const bodyEl = $("body").get(0);
  if (bodyEl && isElement(bodyEl)) {
    return {
      domTree: {
        tag: "html",
        selector: "html",
        role: "document",
        nodeCount: totalNodes,
        tokenEstimate: Math.ceil($("body").text().trim().length / 4),
        children: [extractNode($, bodyEl, 1, 4)],
      },
      totalNodes,
    };
  }

  return {
    domTree: {
      tag: "html",
      selector: "html",
      role: "document",
      nodeCount: totalNodes,
      tokenEstimate: 0,
      children: [],
    },
    totalNodes,
  };
}
