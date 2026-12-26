/**
 * Just enough DOM for react-dom/client under node:test, plus tap-by-testid.
 * Events are not dispatched: `click` calls the handler React stored on the node.
 * No `React.act`: the build runs these tests with NODE_ENV=production, where it
 * does not exist. Use `settle` after anything that renders.
 */
type Props = Record<string, unknown> & { onClick?: () => void; disabled?: boolean };

export type MiniNode = {
  nodeType: number;
  nodeName: string;
  childNodes: MiniNode[];
  [key: string]: unknown;
};

function storage(): Storage {
  const values = new Map<string, string>();
  return {
    getItem: (key) => values.get(key) ?? null,
    setItem: (key, value) => void values.set(key, String(value)),
    removeItem: (key) => void values.delete(key),
    clear: () => values.clear(),
    key: (index) => [...values.keys()][index] ?? null,
    get length() {
      return values.size;
    },
  };
}

function createNode(doc: unknown, nodeType: number, nodeName: string): MiniNode {
  const node: MiniNode = {
    nodeType,
    nodeName,
    tagName: nodeName,
    ownerDocument: doc,
    parentNode: null,
    childNodes: [],
    textContent: "",
    style: { setProperty() {}, getPropertyValue: () => "", removeProperty() {} },
    dataset: {},
    namespaceURI: "http://www.w3.org/1999/xhtml",
    get firstChild() {
      return this.childNodes[0] ?? null;
    },
    get lastChild() {
      return this.childNodes.at(-1) ?? null;
    },
    appendChild(child: MiniNode) {
      return (this.insertBefore as (c: MiniNode, b: MiniNode | null) => MiniNode)(child, null);
    },
    insertBefore(child: MiniNode, before: MiniNode | null) {
      this.childNodes = this.childNodes.filter((item) => item !== child);
      const at = before ? this.childNodes.indexOf(before) : -1;
      this.childNodes.splice(at >= 0 ? at : this.childNodes.length, 0, child);
      child.parentNode = this;
      return child;
    },
    remove() {
      (this.parentNode as MiniNode | null)?.childNodes.splice(
        (this.parentNode as MiniNode).childNodes.indexOf(node),
        1,
      );
      this.parentNode = null;
    },
    removeChild(child: MiniNode) {
      this.childNodes = this.childNodes.filter((item) => item !== child);
      return child;
    },
    contains: () => false,
    closest: () => null,
    querySelector: () => null,
    addEventListener() {},
    removeEventListener() {},
    setAttribute() {},
    removeAttribute() {},
    getAttribute: () => null,
    hasAttribute: () => false,
    focus() {},
  };
  return node;
}

/** Installs `document`, `window`, and fresh web storage. Returns a mount point. */
export function installMiniDom(search = ""): MiniNode {
  const doc: Record<string, unknown> = {
    nodeType: 9,
    nodeName: "#document",
    defaultView: globalThis,
    addEventListener() {},
    removeEventListener() {},
  };
  doc.createElement = (name: string) => createNode(doc, 1, name.toUpperCase());
  doc.createElementNS = (_ns: string, name: string) => createNode(doc, 1, name.toUpperCase());
  doc.createTextNode = (text: string) => Object.assign(createNode(doc, 3, "#text"), { textContent: String(text) });
  doc.createComment = () => createNode(doc, 8, "#comment");
  const html = createNode(doc, 1, "HTML");
  const body = createNode(doc, 1, "BODY");
  html.childNodes.push(body);
  Object.assign(doc, { documentElement: html, body, activeElement: body });

  const define = (name: string, value: unknown) =>
    Object.defineProperty(globalThis, name, { configurable: true, writable: true, value });
  define("document", doc);
  define("window", globalThis);
  define("self", globalThis);
  define("location", { search });
  define("addEventListener", () => {});
  define("removeEventListener", () => {});
  define("localStorage", storage());
  define("sessionStorage", storage());
  for (const name of ["HTMLElement", "Element", "Node", "HTMLIFrameElement"]) {
    define(name, class {});
  }

  const host = createNode(doc, 1, "DIV");
  body.childNodes.push(host);
  return host;
}

/** Yields to React's scheduler until `until` holds, or for about 300ms. */
export async function settle(until: () => boolean = () => false): Promise<void> {
  for (let i = 0; i < 60; i += 1) {
    await new Promise((resolve) => setTimeout(resolve, 5));
    if (until()) return;
  }
}

function reactProps(node: MiniNode): Props {
  const key = Object.keys(node).find((name) => name.startsWith("__reactProps$"));
  return key ? (node[key] as Props) : {};
}

export function byTestId(root: MiniNode, testId: string): Props | null {
  const props = reactProps(root);
  if (props["data-testid"] === testId) return props;
  for (const child of root.childNodes) {
    const found = byTestId(child, testId);
    if (found) return found;
  }
  return null;
}

export function click(root: MiniNode, testId: string): void {
  const props = byTestId(root, testId);
  if (!props?.onClick) throw new Error(`nothing to click: ${testId}`);
  if (props.disabled) throw new Error(`disabled: ${testId}`);
  props.onClick();
}
