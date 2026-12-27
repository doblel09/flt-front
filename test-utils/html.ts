const ALLOWED_IN_DL = new Set(["DT", "DD", "DIV", "SCRIPT", "TEMPLATE"]);
const ALLOWED_IN_DL_DIV = new Set(["DT", "DD", "SCRIPT", "TEMPLATE"]);

/**
 * Descripciones de los hijos de un `<dl>` que no son HTML válido: dentro de un `dl` solo van `dt`, `dd`,
 * o `div` que agrupa `dt`/`dd`. Devuelve una lista vacía si todo está bien.
 */
export function invalidDescriptionListChildren(root: ParentNode): string[] {
  const problems: string[] = [];
  root.querySelectorAll("dl").forEach((dl) => {
    for (const child of Array.from(dl.children)) {
      if (!ALLOWED_IN_DL.has(child.tagName)) problems.push(`<dl> > <${child.tagName.toLowerCase()}> ${child.getAttribute("data-testid") ?? ""}`.trim());
      if (child.tagName === "DIV") {
        for (const inner of Array.from(child.children)) {
          if (!ALLOWED_IN_DL_DIV.has(inner.tagName)) problems.push(`<dl> > <div> > <${inner.tagName.toLowerCase()}> ${inner.getAttribute("data-testid") ?? ""}`.trim());
        }
      }
    }
  });
  return problems;
}
