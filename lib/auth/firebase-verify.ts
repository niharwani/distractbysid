import { jwtVerify, createRemoteJWKSet, type JWTPayload } from "jose";

// Firebase ID tokens are RS256-signed JWTs. We verify them server-side by
// fetching Google's public certs (JWKS) and checking signature + claims.
// Works on Workers — no Node-only Firebase Admin SDK needed.

const JWKS_URL = new URL(
  "https://www.googleapis.com/service_accounts/v1/jwk/securetoken@system.gserviceaccount.com"
);

// Cache the JWKS across requests. `createRemoteJWKSet` handles key rotation.
const jwks = createRemoteJWKSet(JWKS_URL);

export interface FirebaseTokenPayload extends JWTPayload {
  email?: string;
  email_verified?: boolean;
  name?: string;
  picture?: string;
  user_id?: string;
  firebase?: {
    sign_in_provider?: string;
    identities?: Record<string, string[]>;
  };
}

export async function verifyFirebaseIdToken(
  idToken: string,
  projectId: string
): Promise<FirebaseTokenPayload> {
  const { payload } = await jwtVerify(idToken, jwks, {
    issuer: `https://securetoken.google.com/${projectId}`,
    audience: projectId,
    algorithms: ["RS256"],
    // Allow 10s of clock skew between server and Firebase/Google
    clockTolerance: 10,
  });

  if (!payload.sub) throw new Error("Token missing sub claim");
  return payload as FirebaseTokenPayload;
}
