interface PermissionSet {
  read: string[];
  write: string[];
}

export function checkPermissions(
  permissions: PermissionSet,
  requestedSources: string[],
  action: 'read' | 'write',
): { allowed: boolean; denied: string[] } {
  if (requestedSources.length === 0) {
    return { allowed: true, denied: [] };
  }

  const allowedSources = action === 'read' ? permissions.read : permissions.write;
  if (!allowedSources || allowedSources.length === 0) {
    return { allowed: false, denied: requestedSources };
  }

  const denied = requestedSources.filter(src => !allowedSources.includes(src));
  return { allowed: denied.length === 0, denied };
}
