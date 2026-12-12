/** Who is asking. Visibility of other entities' names depends on it. */
export interface Principal {
  userId: string;
  role: 'admin' | 'analyst' | 'viewer';
  sourceId: string | null;
}

/** May this person see party / contract names that came from `sourceId`? */
export const canSeeNames = (p: Principal, sourceId: string): boolean =>
  p.role !== 'viewer' || p.sourceId === sourceId;
