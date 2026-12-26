// Pure label helpers shared by balance-task and shim.
export function formatBalanceName(total, packages) {
  const soon = (packages || []).some((p) => {
    if (!p.expiresAt || !(p.remain > 0)) return false;
    const delta = new Date(String(p.expiresAt).replace(' ', 'T')) - Date.now();
    return delta > 0 && delta < 7 * 864e5; // future but within 7 days
  });
  return `WorkBuddy ${Math.round(total * 100) / 100}分${soon ? ' ⚠️临期' : ''}`;
}
export function stripLabel(model) {
  const m = /^(.+?)\s*×\s*[0-9.?]+$/.exec(String(model || ''));
  return m ? m[1] : String(model || '');
}
export function decorateLabel(id, credits) {
  if (typeof credits !== 'number') return id;
  return `${id} ×${Math.round(credits * 100) / 100}`;
}
