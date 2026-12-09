import { CognitoJwtVerifier } from "aws-jwt-verify";
import { generateKeyPairSync, sign } from "node:crypto";
import type { TokenVerifier } from "./auth";

export const TEST_ENV = {
  COGNITO_USER_POOL_ID: "eu-central-1_TestPool",
  COGNITO_CLIENT_ID: "test-client",
};

/** The real Cognito verifier, trusting a key made for this test run, and a signer for that key. */
export function createTestAuth() {
  const { privateKey, publicKey } = generateKeyPairSync("rsa", { modulusLength: 2048 });
  const kid = "test-key";
  const verifier = CognitoJwtVerifier.create({
    userPoolId: TEST_ENV.COGNITO_USER_POOL_ID,
    clientId: TEST_ENV.COGNITO_CLIENT_ID,
    tokenUse: "access",
  });
  verifier.cacheJwks({
    keys: [{ ...publicKey.export({ format: "jwk" }), kid, alg: "RS256", use: "sig" } as never],
  });

  const encode = (value: object) => Buffer.from(JSON.stringify(value)).toString("base64url");
  const signToken = (claims: Record<string, unknown> = {}) => {
    const now = Math.floor(Date.now() / 1000);
    const unsigned = `${encode({ alg: "RS256", kid, typ: "JWT" })}.${encode({
      iss: `https://cognito-idp.eu-central-1.amazonaws.com/${TEST_ENV.COGNITO_USER_POOL_ID}`,
      sub: "user-123",
      client_id: TEST_ENV.COGNITO_CLIENT_ID,
      token_use: "access",
      iat: now,
      exp: now + 3600,
      ...claims,
    })}`;
    return `${unsigned}.${sign("RSA-SHA256", Buffer.from(unsigned), privateKey).toString("base64url")}`;
  };

  return { verifier: verifier as TokenVerifier, signToken };
}
