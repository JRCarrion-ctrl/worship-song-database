// auth.config.ts
import { defineConfig } from 'auth-astro';
import Zitadel from '@auth/core/providers/zitadel';

export default defineConfig({
  providers: [
    Zitadel({
      clientId: import.meta.env.ZITADEL_CLIENT_ID,
      clientSecret: import.meta.env.ZITADEL_CLIENT_SECRET,
      issuer: import.meta.env.ZITADEL_ISSUER,
      // 1. Explicitly request Zitadel project roles
      authorization: { params: { scope: "openid email profile urn:zitadel:iam:org:project:roles" } }
    }),
  ],
  callbacks: {
    // 2. Extract the roles from the Zitadel profile into the JWT token
    jwt({ token, profile }) {
      if (profile && profile['urn:zitadel:iam:org:project:roles']) {
        // Zitadel returns roles as an object key. This converts it to an array: ['admin']
        token.roles = Object.keys(profile['urn:zitadel:iam:org:project:roles']);
      }
      return token;
    },
    // 3. Pass the roles from the token to the active browser session
    session({ session, token }) {
      if (session.user) {
        (session.user as any).roles = token.roles || [];
      }
      return session;
    }
  }
});
