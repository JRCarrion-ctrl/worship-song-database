// Authentication for the worship-app integration endpoints (/api/app/*).
//
// The worship app (React + Firebase, project ccf-worship-4278d) sends the
// signed-in user's Firebase ID token as `Authorization: Bearer <token>`.
// We verify the token signature against Google's public JWKS, then confirm
// membership by reading the caller's own /users/{uid} document through the
// Firestore REST API *with the caller's token* (Firestore security rules let a
// user read their own doc), and require organizationCode === ALLOWED_ORG_CODE.
// Roles for write endpoints come from the same document — nothing trusts
// client-supplied org or role claims.
import { createRemoteJWKSet, jwtVerify } from 'jose';

const JWKS = createRemoteJWKSet(
  new URL('https://www.googleapis.com/service_accounts/v1/jwk/securetoken@system.gserviceaccount.com')
);

export class AuthError extends Error {
  status: number;
  constructor(status: number, message: string) {
    super(message);
    this.status = status;
  }
}

export interface AppUser {
  uid: string;
  email?: string;
  roles: string[];
  orgCode: string;
}

export async function requireAppUser(request: Request): Promise<AppUser> {
  const projectId = import.meta.env.FIREBASE_PROJECT_ID;
  const allowedOrg = import.meta.env.ALLOWED_ORG_CODE;
  if (!projectId || !allowedOrg) {
    throw new AuthError(503, 'Worship app integration is not configured on this server');
  }

  const authz = request.headers.get('Authorization') || '';
  if (!authz.startsWith('Bearer ')) throw new AuthError(401, 'Missing bearer token');
  const token = authz.slice(7);

  let payload;
  try {
    ({ payload } = await jwtVerify(token, JWKS, {
      issuer: `https://securetoken.google.com/${projectId}`,
      audience: projectId,
    }));
  } catch {
    throw new AuthError(401, 'Invalid or expired token');
  }
  const uid = payload.sub;
  if (!uid) throw new AuthError(401, 'Token has no subject');

  const docRes = await fetch(
    `https://firestore.googleapis.com/v1/projects/${projectId}/databases/(default)/documents/users/${uid}`,
    { headers: { Authorization: `Bearer ${token}` } }
  );
  if (!docRes.ok) throw new AuthError(403, 'Could not verify organization membership');

  const userDoc: any = await docRes.json();
  const orgCode = userDoc?.fields?.organizationCode?.stringValue;
  const roles: string[] = (userDoc?.fields?.roles?.arrayValue?.values || [])
    .map((v: any) => v?.stringValue)
    .filter(Boolean);

  if (orgCode !== allowedOrg) {
    throw new AuthError(403, 'Your organization is not connected to this song database');
  }

  return { uid, email: typeof payload.email === 'string' ? payload.email : undefined, roles, orgCode };
}

export function requireRole(user: AppUser, allowed: string[]): void {
  if (user.roles.includes('super_admin')) return;
  if (!user.roles.some((r) => allowed.includes(r))) {
    throw new AuthError(403, 'Insufficient permissions for this action');
  }
}
