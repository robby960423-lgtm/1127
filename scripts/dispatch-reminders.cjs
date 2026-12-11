"use strict";

const { cert, initializeApp } = require("firebase-admin/app");
const { FieldValue, getFirestore } = require("firebase-admin/firestore");
const { getMessaging } = require("firebase-admin/messaging");
const calendar = require("../js/calendar-data.js");

const PROJECT_ID = "f1-info-1127";
const SITE_URL = "https://robby960423-lgtm.github.io/1127/";
const now = new Date();

function formatTaipei(date) {
  return new Intl.DateTimeFormat("zh-TW", {
    timeZone: "Asia/Taipei",
    weekday: "short",
    hour: "2-digit",
    minute: "2-digit",
    hourCycle: "h23"
  }).format(date);
}

async function main() {
  const rawCredentials = process.env.FIREBASE_SERVICE_ACCOUNT;
  if (!rawCredentials) throw new Error("FIREBASE_SERVICE_ACCOUNT repository secret is required.");
  const credentials = JSON.parse(rawCredentials);
  if (credentials.project_id !== PROJECT_ID) throw new Error("The service account must belong to f1-info-1127.");
  initializeApp({ credential: cert(credentials), projectId: PROJECT_ID });
  const db = getFirestore();
  const publishedSnapshot = await db.collection("publicEventOverrides").get();
  const overrides = new Map(publishedSnapshot.docs.map((doc) => [doc.id, doc.data()?.payload || {}]));
  const events = calendar.events.map((event) => {
    const override = overrides.get(event.id);
    return override
      ? { ...event, ...override, modeZones: override.modeZones || event.modeZones, dataSources: { ...event.dataSources, ...(override.dataSources || {}) } }
      : event;
  });
  const upcomingEvents = events.filter((event) => {
    const end = event.endsAtUtc ? new Date(event.endsAtUtc).getTime() : 0;
    return end > now.getTime();
  }).sort((first, second) => {
    const startOf = (event) => event.sessions.map((session) => session.startsAtUtc ? new Date(session.startsAtUtc).getTime() : Infinity).reduce((value, start) => Math.min(value, start), Infinity);
    return startOf(first) - startOf(second);
  });
  const nearestEvent = upcomingEvents[0];
  const dueSessions = (nearestEvent ? nearestEvent.sessions.map((session) => ({ event: nearestEvent, session })) : [])
    .filter(({ session }) => {
      if (!session.id || !session.startsAtUtc) return false;
      const startsAt = new Date(session.startsAtUtc);
      const remindAt = new Date(startsAt.getTime() - 10 * 60 * 1000);
      return now >= remindAt && now <= startsAt;
    });

  if (!dueSessions.length) {
    console.log("No selected-session reminders are due in this run.");
    return;
  }

  const preferenceSnapshot = await db.collectionGroup("sessionPreferences").get();
  let sentCount = 0;
  for (const { event, session } of dueSessions) {
    const selected = preferenceSnapshot.docs.filter((doc) => doc.id === session.id && doc.data().enabled === true);
    let sessionSentCount = 0;
    let failureCount = 0;
    let skippedUsers = 0;
    for (const preference of selected) {
      const userId = preference.ref.parent.parent.id;
      const userRef = db.collection("users").doc(userId);
      const [setting, devices] = await Promise.all([
        userRef.collection("settings").doc("notifications").get(),
        userRef.collection("devices").get()
      ]);
      if (!setting.exists || setting.data().pushEnabled !== true || devices.empty) {
        skippedUsers += 1;
        continue;
      }

      const dispatchRef = userRef.collection("notificationDispatches").doc(session.id);
      const dispatchSnapshot = await dispatchRef.get();
      const priorDispatch = dispatchSnapshot.exists ? dispatchSnapshot.data() : {};
      const sentDeviceIds = new Set(Array.isArray(priorDispatch.sentDeviceIds) ? priorDispatch.sentDeviceIds : []);
      sessionSentCount += sentDeviceIds.size;

      const deviceDocs = devices.docs.filter((doc) =>
        typeof doc.data().token === "string" && doc.data().token.length > 0 && !sentDeviceIds.has(doc.id));
      if (!deviceDocs.length) {
        skippedUsers += 1;
        continue;
      }
      const startsAt = new Date(session.startsAtUtc);
      const message = {
        notification: {
          title: `10 分鐘後開賽：${event.name}`,
          body: `${session.label} · ${formatTaipei(startsAt)}（台北時間）`
        },
        webpush: {
          fcmOptions: { link: SITE_URL },
          notification: { icon: `${SITE_URL}icons/f1-icon.svg`, tag: `f1-${session.id}` }
        }
      };
      const tokens = deviceDocs.map((doc) => doc.data().token);
      const result = await getMessaging().sendEachForMulticast({ ...message, tokens });
      const successfulDeviceIds = [];
      const staleTokens = [];
      result.responses.forEach((response, index) => {
        if (response.success) {
          successfulDeviceIds.push(deviceDocs[index].id);
        } else if (["messaging/registration-token-not-registered", "messaging/invalid-registration-token"].includes(response.error?.code)) {
          staleTokens.push(deviceDocs[index].ref.delete());
        }
      });
      await Promise.all(staleTokens);
      if (result.successCount > 0) {
        await dispatchRef.set({
          sessionId: session.id,
          sentAt: priorDispatch.sentAt || FieldValue.serverTimestamp(),
          sentDeviceIds: FieldValue.arrayUnion(...successfulDeviceIds),
          sentDeviceCount: sentDeviceIds.size + result.successCount
        }, { merge: true });
        sentCount += result.successCount;
      } else if (result.failureCount > 0) {
        console.error(`All sends failed for ${event.id}/${session.id}: ${result.responses.filter((response) => !response.success).map((response) => response.error?.code || "unknown").join(", ")}`);
      }
      sessionSentCount += result.successCount;
      failureCount += result.failureCount;
    }
    const status = sessionSentCount && failureCount ? "partial"
      : sessionSentCount ? "sent"
        : failureCount ? "failed"
          : selected.length ? "no_device" : "no_subscribers";
    await db.collection("notificationDispatchLogs").doc(session.id).set({
      eventId: event.id,
      eventName: event.name,
      sessionId: session.id,
      sessionLabel: session.label,
      startsAtUtc: new Date(session.startsAtUtc),
      status,
      sentDeviceCount: sessionSentCount,
      failureCount,
      skippedUsers,
      updatedAt: FieldValue.serverTimestamp()
    }, { merge: true });
  }
  console.log(`Sent ${sentCount} push notification(s).`);
}

main().catch((error) => {
  console.error("Reminder dispatch failed.", error);
  process.exitCode = 1;
});
