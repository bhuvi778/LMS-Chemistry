const recoveryKey = 'ace2examz:missing-chunk-recovery-at';

try {
  const now = Date.now();
  const lastRecovery = Number(sessionStorage.getItem(recoveryKey) || 0);
  if (now - lastRecovery >= 15_000) {
    sessionStorage.setItem(recoveryKey, String(now));
    window.location.reload();
  }
} catch {
  window.location.reload();
}

// A default component keeps React.lazy compatible until the reload starts.
export default function StaleModuleRecovery() {
  return null;
}
