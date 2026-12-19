let policy = null;

export function setTrustedSvg(node, markup, trustedTypesApi = globalThis.trustedTypes) {
  if (!node) return;
  node.replaceChildren();
  if (!markup) return;
  if (trustedTypesApi && !policy) {
    policy = trustedTypesApi.createPolicy("stellargate-qr", { createHTML: (value) => value });
  }
  node.innerHTML = policy ? policy.createHTML(markup) : markup;
}
