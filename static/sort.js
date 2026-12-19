export function sortPayments(payments, key = "created", direction = "desc") {
  const sign = direction === "asc" ? 1 : -1;
  return [...(payments || [])].sort((a, b) => {
    const left = a?.[key];
    const right = b?.[key];
    if (left == null) return right == null ? 0 : 1;
    if (right == null) return -1;
    if (typeof left === "number" && typeof right === "number") return (left - right) * sign;
    return String(left).localeCompare(String(right), undefined, { numeric: true }) * sign;
  });
}
