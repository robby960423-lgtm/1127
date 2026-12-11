"use strict";

const { cert, initializeApp } = require("firebase-admin/app");
const { getAuth } = require("firebase-admin/auth");

const PROJECT_ID = "f1-info-1127";

async function main() {
  const rawCredentials = process.env.FIREBASE_SERVICE_ACCOUNT;
  const uid = process.env.ADMIN_TARGET_UID;
  const enabled = process.env.ADMIN_ENABLE;
  if (!rawCredentials) throw new Error("FIREBASE_SERVICE_ACCOUNT is required.");
  if (!uid || uid.length > 128) throw new Error("ADMIN_TARGET_UID must be the exact Firebase Auth UID.");
  if (!["true", "false"].includes(enabled)) throw new Error("Set ADMIN_ENABLE explicitly to true or false.");

  const credentials = JSON.parse(rawCredentials);
  if (credentials.project_id !== PROJECT_ID) throw new Error("The service account must belong to f1-info-1127.");
  initializeApp({ credential: cert(credentials), projectId: PROJECT_ID });

  const auth = getAuth();
  const user = await auth.getUser(uid);
  const customClaims = { ...(user.customClaims || {}) };
  if (enabled === "true") customClaims.admin = true;
  else delete customClaims.admin;
  await auth.setCustomUserClaims(uid, customClaims);
  console.log("Updated admin claim for UID " + uid + ": " + enabled + ". The user must refresh their ID token by signing in again.");
}

main().catch((error) => {
  console.error("Unable to update the admin claim:", error.message);
  process.exitCode = 1;
});
