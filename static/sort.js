export function sortPayments(payments, key, direction) {
  var sign = direction === "desc" ? -1 : 1;
  return (payments || []).slice().sort(function (a, b) {
    var left = String(a && a[key] == null ? "" : a[key]);
    var right = String(b && b[key] == null ? "" : b[key]);
    return left.localeCompare(right, undefined, { numeric: true }) * sign;
  });
}
