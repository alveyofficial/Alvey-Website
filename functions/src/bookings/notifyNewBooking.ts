/**
 * Server-side delivery for a new demo request.
 *
 * Booking creation happens in a student's browser, which must never be trusted
 * to create notifications, send email, or access FCM tokens. This trigger is
 * deliberately idempotent: deterministic notification/mail IDs make retries
 * harmless.
 */
import { onDocumentCreated } from "firebase-functions/v2/firestore";
import * as admin from "firebase-admin";
import * as logger from "firebase-functions/logger";

if (!admin.apps.length) admin.initializeApp();

const db = admin.firestore();

type Recipient = {
  id: string;
  email?: string;
  fcmTokens: string[];
  emailEnabled: boolean;
  pushEnabled: boolean;
};

async function getRecipient(userId: string): Promise<Recipient> {
  const [userSnapshot, preferencesSnapshot] = await Promise.all([
    db.collection("users").doc(userId).get(),
    db.collection("notification_preferences").doc(userId).get(),
  ]);
  const user = userSnapshot.data() ?? {};
  const preferences = preferencesSnapshot.data() ?? {};
  let email = typeof user.email === "string" ? user.email : undefined;
  if (!email) {
    try {
      email = (await admin.auth().getUser(userId)).email;
    } catch {
      // An in-app notification is still useful when an Auth user is absent.
    }
  }
  return {
    id: userId,
    email,
    fcmTokens: Array.isArray(user.fcmTokens) ? user.fcmTokens.filter((token): token is string => typeof token === "string") : [],
    emailEnabled: preferences.emailNotifications !== false && preferences.bookingEmails !== false,
    pushEnabled: preferences.pushNotifications !== false,
  };
}

async function writeMailOnce(id: string, recipientEmail: string | undefined, subject: string, body: string): Promise<void> {
  if (!recipientEmail) return;
  const mailRef = db.collection("mail").doc(id);
  if ((await mailRef.get()).exists) return;
  await mailRef.set({
    to: recipientEmail,
    message: { subject, html: `<p>${body.replace(/\n/g, "<br>")}</p>` },
    createdAt: new Date().toISOString(),
  }, { merge: false });
}

async function sendPush(recipient: Recipient, title: string, body: string, link: string): Promise<void> {
  if (!recipient.pushEnabled || !recipient.fcmTokens.length) return;
  const response = await admin.messaging().sendEachForMulticast({
    tokens: recipient.fcmTokens,
    notification: { title, body },
    data: { link },
    webpush: { fcmOptions: { link } },
  });
  const invalidTokens = recipient.fcmTokens.filter((token, index) => {
    const code = response.responses[index]?.error?.code;
    return code === "messaging/registration-token-not-registered" || code === "messaging/invalid-registration-token";
  });
  if (invalidTokens.length) {
    await db.collection("users").doc(recipient.id).update({
      fcmTokens: admin.firestore.FieldValue.arrayRemove(...invalidTokens),
    });
  }
}

async function deliver(
  recipient: Recipient,
  notificationId: string,
  type: string,
  title: string,
  body: string,
  link: string,
  sendEmail: boolean,
): Promise<void> {
  await db.collection("notifications").doc(notificationId).set({
    userId: recipient.id,
    type,
    title,
    body,
    link,
    isRead: false,
    isDeleted: false,
    createdAt: new Date().toISOString(),
  }, { merge: false });
  if (sendEmail && recipient.emailEnabled) {
    await writeMailOnce(`notification_${notificationId}`, recipient.email, title, `${body}\n\nView here: ${link}`);
  }
  await sendPush(recipient, title, body, link);
}

export const notifyNewBooking = onDocumentCreated("bookings/{bookingId}", async (event) => {
  const booking = event.data?.data();
  const bookingId = event.params.bookingId;
  if (!booking?.tutorAuthUserId) {
    logger.warn("Booking is missing tutorAuthUserId", { bookingId });
    return;
  }

  const studentName = typeof booking.studentName === "string" ? booking.studentName : "a student";
  const referenceCode = typeof booking.referenceCode === "string" ? booking.referenceCode : bookingId;
  const tutorTitle = `New Demo Request from ${studentName}`;
  const tutorBody = `Demo request ${referenceCode} is waiting for your response.`;

  const tutor = await getRecipient(booking.tutorAuthUserId);
  await deliver(tutor, `booking_${bookingId}_tutor_${tutor.id}`, "booking", tutorTitle, tutorBody, "/tutor/bookings", true);

  const users = await db.collection("users").get();
  const adminIds = users.docs
    .filter((snapshot) => {
      const user = snapshot.data();
      const roles = Array.isArray(user.roles) ? user.roles : [];
      return user.active !== false && (user.role === "admin" || user.role === "website" || roles.includes("admin") || roles.includes("website"));
    })
    .map((snapshot) => snapshot.id);

  await Promise.all(adminIds.map(async (adminId) => {
    const recipient = await getRecipient(adminId);
    await deliver(
      recipient,
      `booking_${bookingId}_admin_${adminId}`,
      "booking",
      "New demo request",
      `${studentName} requested a demo with ${booking.tutorName ?? "a tutor"} (${referenceCode}).`,
      "/admin/scheduling",
      false,
    );
  }));
});
