import { OAuth2Client } from "google-auth-library";

export interface GoogleIdentity {
  email: string;
  emailVerified: boolean;
  sub: string;
  name?: string;
}

export interface GoogleVerifier {
  verify(credential: string): Promise<GoogleIdentity | null>;
}

export function createGoogleVerifier(
  clientId: string | undefined,
): GoogleVerifier {
  const client = new OAuth2Client(clientId);
  return {
    async verify(credential) {
      if (!clientId || !credential.trim()) return null;

      const ticket = await client.verifyIdToken({
        idToken: credential,
        audience: clientId,
      });
      const payload = ticket.getPayload();
      if (!payload?.email || !payload.sub) return null;

      return {
        email: payload.email,
        emailVerified: payload.email_verified === true,
        sub: payload.sub,
        name: payload.name,
      };
    },
  };
}
