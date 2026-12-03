export function safeAuthRedirect(from, role) {
  if (typeof from === 'string' && from.startsWith('/') && !from.startsWith('//') && !from.includes('\\') && !/^\/(login|register|logout)(\/|\?|#|$)/.test(from)) {
    if (from.startsWith('/admin') && role !== 'admin') return '/student/dashboard';
    return from;
  }
  return role === 'admin' ? '/admin' : '/student/dashboard';
}
