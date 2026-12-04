export function authServiceHealthy(status: number): boolean {
  return status >= 200 && status < 300;
}

export function requiresTemporaryMode(status: { auth_down: boolean; forced_temporary: boolean }): boolean {
  return status.auth_down || status.forced_temporary;
}

export function canControlOutage(passwordVerified: boolean, realOwnerVerified: boolean): boolean {
  return passwordVerified || realOwnerVerified;
}