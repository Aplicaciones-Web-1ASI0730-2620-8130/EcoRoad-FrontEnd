// This only avoids sending an expired token; the API verifies its signature and permissions.
export function isExpiredJwt(token, now = Date.now()) {
  try {
    const payload = JSON.parse(atob(token.split('.')[1].replace(/-/g, '+').replace(/_/g, '/')))
    return !Number.isFinite(payload.exp) || payload.exp * 1000 <= now
  } catch {
    return true
  }
}
