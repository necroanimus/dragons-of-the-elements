import { SignJWT, jwtVerify } from "jose";

export const SESSION_COOKIE = "dote_session";

export function authSecret() {
  const secret = process.env.AUTH_SECRET || "dev-only-dragons-of-the-elements-secret";
  return new TextEncoder().encode(secret);
}

export async function signSessionToken(userId: string) {
  return new SignJWT({ sub: userId })
    .setProtectedHeader({ alg: "HS256" })
    .setSubject(userId)
    .setIssuedAt()
    .setExpirationTime("30d")
    .sign(authSecret());
}

export async function readSessionToken(token: string) {
  const { payload } = await jwtVerify(token, authSecret());
  return typeof payload.sub === "string" ? payload.sub : null;
}

export function safeNextPath(value: string | null | undefined) {
  if (!value || !value.startsWith("/") || value.startsWith("//") || value.includes("\\")) {
    return "/campaigns";
  }
  return value;
}
