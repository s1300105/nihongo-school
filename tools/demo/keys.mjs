import crypto from "node:crypto";
const SECRET = "demo-secret-demo-secret-demo-secret-0123456789";
export function jwt(claims) {
  const h = Buffer.from(JSON.stringify({ alg: "HS256", typ: "JWT" })).toString("base64url");
  const p = Buffer.from(JSON.stringify({ iat: 1765000000, exp: 1900000000, ...claims })).toString("base64url");
  const s = crypto.createHmac("sha256", SECRET).update(`${h}.${p}`).digest("base64url");
  return `${h}.${p}.${s}`;
}
export const anonKey = jwt({ role: "anon" });
export const serviceKey = jwt({ role: "service_role" });
if (process.argv[2] === "env") console.log(`ANON=${anonKey}\nSERVICE=${serviceKey}`);
