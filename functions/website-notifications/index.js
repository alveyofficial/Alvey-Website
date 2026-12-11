// SETUP: Before deploying, set the secrets:
//   firebase functions:secrets:set DISCORD_WEBHOOK_URL
//   firebase functions:secrets:set RESEND_API_KEY
// Paste the values when prompted.
// To verify: firebase functions:secrets:access DISCORD_WEBHOOK_URL
// To verify: firebase functions:secrets:access RESEND_API_KEY

/**
 * website-notifications — Firebase Cloud Function (v2 HTTPS)
 *
 * Receives POST requests from the Alvey website when someone:
 *   - submits the contact form
 *   - applies as a tutor
 *   - applies to work with Alvey (recruitment)
 *
 * Sends a formatted Discord embed to DISCORD_WEBHOOK_URL.
 * Sends a confirmation email to the submitter via Resend.
 */
const crypto = require("crypto");
const { onRequest } = require("firebase-functions/v2/https");
const { defineSecret } = require("firebase-functions/params");
const logger = require("firebase-functions/logger");
const {
  onDocumentCreated,
  onDocumentUpdated,
} = require("firebase-functions/v2/firestore");

const { getApps, initializeApp } = require("firebase-admin/app");
const {
  getFirestore,
  FieldValue,
  Timestamp,
} = require("firebase-admin/firestore");

if (!getApps().length) {
  initializeApp();
}

const adminDb = getFirestore();

// Declare secrets — Firebase will inject them at runtime
const discordWebhookUrl = defineSecret("DISCORD_WEBHOOK_URL");
const resendApiKey = defineSecret("RESEND_API_KEY");

// Allowed origins — add your production domain here
const ALLOWED_ORIGINS = [
  "https://alvey.study",
  "https://www.alvey.study",
  "http://localhost:3000",
  "http://localhost:5173",
];

const DISCORD_ROLES = {
  recruitment: "1509971801667801268",
  discordManager: "1361356165916786809",
  websiteManager: "1509972063056826459",
};

const CONTACT_INBOX_EMAIL = "tutorslink001@gmail.com";
const CONTACT_DISCORD_USER_ID = "873095080938975232";

function escapeHtml(value) {
  return String(value ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

// Human-readable titles per notification type
const NOTIFICATION_TITLES = {
  tutor_application: "🎓 New Tutor Application",
  recruitment_application: "👥 New Recruitment Application",
  contact_message: "📩 New Contact Message",
};

exports.websiteNotifications = onRequest(
  {
    region: "us-central1",
    invoker: "public",
    secrets: [discordWebhookUrl, resendApiKey], // grant the function access to these secrets
  },
  async (req, res) => {
    // ── CORS ────────────────────────────────────────────────────────────────
    const origin = req.headers.origin || "";
    // Only reflect the origin header for known-good origins.
    // Unknown origins get no ACAO header so browsers block them.
    if (ALLOWED_ORIGINS.includes(origin)) {
      res.set("Access-Control-Allow-Origin", origin);
    }
    res.set("Access-Control-Allow-Methods", "POST, OPTIONS");
    res.set("Access-Control-Allow-Headers", "Content-Type");

    if (req.method === "OPTIONS") {
      res.status(204).send("");
      return;
    }

    // ── Health check ─────────────────────────────────────────────────────────
    if (req.method === "GET") {
      res.status(200).json({ ok: true });
      return;
    }

    if (req.method !== "POST") {
      res.status(405).json({ error: "Method not allowed" });
      return;
    }

    // ── Parse body ───────────────────────────────────────────────────────────
    let data = {};
    try {
      data = req.body || {};
    } catch {
      data = {};
    }

    const type = data.type || "unknown";
    logger.info("Received notification", { type });

    if (type === "contact_message") {
      data.name = typeof data.name === "string" ? data.name.trim().slice(0, 120) : "";
      data.email = typeof data.email === "string" ? data.email.trim().slice(0, 254) : "";
      data.message = typeof data.message === "string" ? data.message.trim().slice(0, 5000) : "";

      if (
        !data.name ||
        !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(data.email) ||
        !data.message
      ) {
        res.status(400).json({ success: false, error: "Invalid contact form submission" });
        return;
      }
    }

    // ── Discord webhook ───────────────────────────────────────────────────────
    const webhookUrl = discordWebhookUrl.value();

    if (!webhookUrl) {
      logger.error("DISCORD_WEBHOOK_URL is not set");
    }

    // Build embed fields from the request payload (skip the "type" key)
    const fields = Object.entries(data)
      .filter(([key]) => key !== "type")
      .slice(0, 15) // Discord max embed fields is 25, keep it readable
      .map(([key, value]) => ({
        name: key
          .replace(/_/g, " ")
          .replace(/([A-Z])/g, " $1")
          .trim()
          .replace(/^\w/, (c) => c.toUpperCase()),
        value: String(value ?? "N/A").slice(0, 1024),
        inline: false,
      }));

    const title = NOTIFICATION_TITLES[type] || "🌐 New Website Notification";

    const discordPayload = {
      username: "Alvey Website",
      avatar_url: "https://alvey.study/logo.png",
      ...(type === "contact_message"
        ? {
            content: `<@${CONTACT_DISCORD_USER_ID}>`,
            allowed_mentions: {
              parse: [],
              users: [CONTACT_DISCORD_USER_ID],
              roles: [],
            },
          }
        : {}),
      embeds: [
        {
          title,
          color: 0x164e5e, // Alvey brand teal
          fields,
          footer: { text: "Alvey Website Notifications" },
          timestamp: new Date().toISOString(),
        },
      ],
    };

    let discordOk = false;
    if (webhookUrl) {
      try {
        const discordRes = await fetch(webhookUrl, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(discordPayload),
        });

        if (!discordRes.ok) {
          const responseText = await discordRes.text();
          logger.error("Discord webhook failed", {
            status: discordRes.status,
            body: responseText,
          });
        } else {
          discordOk = true;
          logger.info("Discord notification sent", { type });
        }
      } catch (err) {
        logger.error("Unexpected error sending Discord notification", { message: err.message });
      }
    }

    // ── Resend email delivery ─────────────────────────────────────────────────
    const apiKey = resendApiKey.value();
    let contactEmailOk = false;

    if (type === "contact_message" && apiKey) {
      try {
        const ownerEmailRes = await fetch("https://api.resend.com/emails", {
          method: "POST",
          headers: {
            "Authorization": `Bearer ${apiKey}`,
            "Content-Type": "application/json",
          },
          body: JSON.stringify({
            from: "noreply@alvey.study",
            to: CONTACT_INBOX_EMAIL,
            reply_to: data.email,
            subject: `New Alvey contact message from ${data.name}`,
            html: `
              <h2>New contact form message</h2>
              <p><strong>Name:</strong> ${escapeHtml(data.name)}</p>
              <p><strong>Email:</strong> ${escapeHtml(data.email)}</p>
              <p><strong>Message:</strong></p>
              <p>${escapeHtml(data.message).replace(/\\n/g, "<br>")}</p>
            `,
          }),
        });

        if (!ownerEmailRes.ok) {
          const responseText = await ownerEmailRes.text();
          logger.error("Contact inbox email failed", {
            status: ownerEmailRes.status,
            body: responseText,
          });
        } else {
          contactEmailOk = true;
          logger.info("Contact inbox email sent", { to: CONTACT_INBOX_EMAIL });
        }
      } catch (emailErr) {
        logger.error("Unexpected contact inbox email error", { message: emailErr.message });
      }
    } else if (type === "contact_message") {
      logger.error("RESEND_API_KEY is not set; contact inbox email was not sent");
    }

    // ── Submitter confirmation email ──────────────────────────────────────────
    if (apiKey) {
      // Determine recipient from the submission data
      let recipientEmail = null;
      let recipientName = "there";

      if (type === "contact_message") {
        recipientEmail = data.email || null;
        recipientName = data.name || data.fullName || "there";
      } else if (type === "tutor_application") {
        recipientEmail = data.email || data.Email_address || null;
        recipientName = data.full_name || data.fullName || data.name || "there";
      } else if (type === "recruitment_application") {
        recipientEmail = data.email || data.Email_address || null;
        recipientName = data.full_name || data.fullName || data.name || "there";
      }

      if (recipientEmail) {
        let emailSubject = "";
        let emailHtml = "";

        if (type === "contact_message") {
          emailSubject = "We received your message — Alvey";
          emailHtml = `<p>Hi ${recipientName},</p><p>Thanks for reaching out! We received your message and will get back to you within 1–2 business days.</p><p>— The Alvey Team</p>`;
        } else if (type === "tutor_application") {
          emailSubject = "Application received — Alvey";
          emailHtml = `<p>Hi ${recipientName},</p><p>Thank you for applying to become an Alvey tutor! We'll review your application and get back to you soon.</p><p>— The Alvey Team</p>`;
        } else if (type === "recruitment_application") {
          emailSubject = "Application received — Alvey";
          emailHtml = `<p>Hi ${recipientName},</p><p>Thank you for applying to join the Alvey team! We'll review your application and get back to you soon.</p><p>— The Alvey Team</p>`;
        }

        try {
          const emailRes = await fetch("https://api.resend.com/emails", {
            method: "POST",
            headers: {
              "Authorization": `Bearer ${apiKey}`,
              "Content-Type": "application/json",
            },
            body: JSON.stringify({
              from: "noreply@alvey.study",
              to: recipientEmail,
              subject: emailSubject,
              html: emailHtml,
            }),
          });

          if (!emailRes.ok) {
            const errText = await emailRes.text();
            logger.error("Resend email failed", { status: emailRes.status, body: errText });
          } else {
            logger.info("Confirmation email sent", { type, to: recipientEmail });
          }
        } catch (emailErr) {
          logger.error("Unexpected error sending confirmation email", { message: emailErr.message });
        }
      } else {
        logger.warn("No recipient email found in submission data", { type });
      }
    } else {
      logger.warn("RESEND_API_KEY is not set, skipping confirmation email");
    }

    // ── Respond ───────────────────────────────────────────────────────────────
    const deliverySucceeded =
      type === "contact_message"
        ? discordOk && contactEmailOk
        : discordOk;

    res.status(deliverySucceeded ? 200 : 502).json({
      success: deliverySucceeded,
      discord: discordOk,
      email: type === "contact_message" ? contactEmailOk : undefined,
    });
  }
);


const DELIVERY_COLLECTION = "discord_notification_deliveries";
const DELIVERY_LEASE_MS = 5 * 60 * 1000;

function safeField(value, maxLength = 1024) {
  if (typeof value !== "string" && typeof value !== "number") {
    return "N/A";
  }

  return String(value).slice(0, maxLength);
}

async function sendTutorNotification(eventId, eventType, applicationId, app) {
  const deliveryRef = adminDb
    .collection(DELIVERY_COLLECTION)
    .doc(eventId);

  const claimed = await adminDb.runTransaction(async (transaction) => {
    const snapshot = await transaction.get(deliveryRef);

    if (snapshot.exists) {
      const previous = snapshot.data();

      if (previous.status === "sent") return false;

      const leaseUntil = previous.leaseUntil?.toMillis?.() || 0;

      if (
        previous.status === "processing" &&
        leaseUntil > Date.now()
      ) {
        return false;
      }
    }

    transaction.set(deliveryRef, {
      status: "processing",
      eventType,
      applicationId,
      leaseUntil: Timestamp.fromMillis(
        Date.now() + DELIVERY_LEASE_MS
      ),
      updatedAt: FieldValue.serverTimestamp(),
    });

    return true;
  });

  if (!claimed) return;

  try {
    const webhookUrl = discordWebhookUrl.value();

    if (!webhookUrl) {
      throw new Error("Discord webhook is not configured");
    }

    let content = "";
    let allowedRoles = [];
    let title = "";
    let color = 0x164e5e;

    switch (eventType) {
      case "received":
        allowedRoles = [DISCORD_ROLES.recruitment];
        content = `<@&${DISCORD_ROLES.recruitment}>`;
        title = "🎓 New Tutor Application";
        break;

      case "accepted":
        allowedRoles = [
          DISCORD_ROLES.discordManager,
          DISCORD_ROLES.websiteManager,
        ];

        content =
          `<@&${DISCORD_ROLES.discordManager}> ` +
          `<@&${DISCORD_ROLES.websiteManager}>`;

        title = "✅ Tutor Application Accepted";
        break;

      case "rejected":
        title = "❌ Tutor Application Rejected";
        color = 0x808080;
        break;

      default:
        throw new Error(`Unknown tutor event: ${eventType}`);
    }
    const applicationUrl =
      `https://alvey--alvey-website.us-east4.hosted.app/tutor-applications/${encodeURIComponent(applicationId)}`;
    const fields = [
      { name: "Applicant", value: safeField(app.fullName) },
      { name: "Email", value: safeField(app.email) },
      { name: "Subject", value: safeField(app.subjectName) },
      { name: "Teaching Level", value: safeField(app.teachingLevel) },
      {
        name: "Qualification",
        value: safeField(app.highestQualification),
      },
      { name: "Application ID", value: applicationId },
      {
        name: "Full Application", value: `<${applicationUrl}>`,
      },
    ];

    if (eventType === "accepted") {
      fields.push({
        name: "Next Step",
        value:
          "Please coordinate to create the tutor advertisement. " +
          "Creating it on either platform should be sufficient.",
      });
    }

    const response = await fetch(webhookUrl, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        username: "Alvey Website",
        content,
        allowed_mentions: {
          parse: [],
          roles: allowedRoles,
          users: [],
          replied_user: false,
        },
        embeds: [{
          title,
          color,
          fields,
          footer: { text: "Alvey Website Notifications" },
          timestamp: new Date().toISOString(),
        }],
      }),
    });

    if (!response.ok) {
      throw new Error(`Discord returned HTTP ${response.status}`);
    }

    await deliveryRef.update({
      status: "sent",
      sentAt: FieldValue.serverTimestamp(),
      leaseUntil: FieldValue.delete(),
    });

    logger.info("Tutor Discord notification sent", {
      eventType,
      applicationId,
    });
  } catch (error) {
    await deliveryRef.delete().catch(() => { });

    logger.error("Tutor Discord notification failed", {
      eventType,
      applicationId,
      message: error.message,
    });

    throw error;
  }
}

exports.onTutorApplicationCreated = onDocumentCreated(
  {
    document: "tutor_applications/{applicationId}",
    region: "me-central1",
    secrets: [discordWebhookUrl],
    retry: true,
  },
  async (event) => {
    const snapshot = event.data;

    if (!snapshot) return;

    const app = snapshot.data();

    if (
      app.status !== "pending" ||
      typeof app.fullName !== "string" ||
      typeof app.email !== "string"
    ) {
      logger.warn("Invalid tutor application notification data", {
        applicationId: event.params.applicationId,
      });
      return;
    }

    await sendTutorNotification(
      event.id,
      "received",
      event.params.applicationId,
      app
    );
  }
);

exports.onTutorApplicationStatusUpdated = onDocumentUpdated(
  {
    document: "tutor_applications/{applicationId}",
    region: "me-central1",
    secrets: [discordWebhookUrl],
    retry: true,
  },
  async (event) => {
    const before = event.data.before.data();
    const after = event.data.after.data();

    if (before.status === after.status) return;

    let eventType;

    if (after.status === "approved") {
      eventType = "accepted";
    } else if (after.status === "rejected") {
      eventType = "rejected";
    } else {
      return;
    }

    if (
      typeof after.fullName !== "string" ||
      typeof after.email !== "string"
    ) {
      logger.warn("Invalid tutor status notification data", {
        applicationId: event.params.applicationId,
      });
      return;
    }

    await sendTutorNotification(
      event.id,
      eventType,
      event.params.applicationId,
      after
    );
  }
);



async function sendRecruitmentNotification(
  eventId,
  eventType,
  applicationId,
  app
) {
  const deliveryRef = adminDb
    .collection(DELIVERY_COLLECTION)
    .doc(`recruitment_${eventId}`);

  const claimed = await adminDb.runTransaction(async (transaction) => {
    const snapshot = await transaction.get(deliveryRef);

    if (snapshot.exists) {
      const previous = snapshot.data();

      if (previous.status === "sent") return false;

      const leaseUntil = previous.leaseUntil?.toMillis?.() || 0;

      if (previous.status === "processing" && leaseUntil > Date.now()) {
        return false;
      }
    }

    transaction.set(deliveryRef, {
      status: "processing",
      eventType,
      applicationId,
      leaseUntil: Timestamp.fromMillis(Date.now() + DELIVERY_LEASE_MS),
      updatedAt: FieldValue.serverTimestamp(),
    });

    return true;
  });

  if (!claimed) return;

  try {
    const webhookUrl = discordWebhookUrl.value();

    if (!webhookUrl) {
      throw new Error("Discord webhook is not configured");
    }

    let content = "";
    let allowedRoles = [];
    let title = "";
    let color = 0x164e5e;

    switch (eventType) {
      case "received":
        allowedRoles = [DISCORD_ROLES.recruitment];
        content = `<@&${DISCORD_ROLES.recruitment}>`;
        title = "👥 New Recruitment Application";
        break;

      case "accepted":
        allowedRoles = [
          DISCORD_ROLES.discordManager,
          DISCORD_ROLES.websiteManager,
        ];
        content =
          `<@&${DISCORD_ROLES.discordManager}> ` +
          `<@&${DISCORD_ROLES.websiteManager}>`;
        title = "✅ Recruitment Application Approved";
        break;

      case "rejected":
        title = "❌ Recruitment Application Rejected";
        color = 0x808080;
        break;

      default:
        throw new Error(`Unknown recruitment event: ${eventType}`);
    }

    const fields = [
      {
        name: "Applicant",
        value: safeField(app.Full_name || app.full_name || app.fullName),
      },
      {
        name: "Email",
        value: safeField(app.Email_address || app.email),
      },
      {
        name: "Position Applied For",
        value: safeField(
          app.Role_you_want_to_apply_for || app.role_applied_for
        ),
      },
      {
        name: "Country",
        value: safeField(app.Country_of_residence || app.country),
      },
      {
        name: "Application ID",
        value: applicationId,
      },
    ];

    const response = await fetch(webhookUrl, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        username: "Alvey Website",
        content,
        allowed_mentions: {
          parse: [],
          roles: allowedRoles,
          users: [],
          replied_user: false,
        },
        embeds: [{
          title,
          color,
          fields,
          footer: { text: "Alvey Website Notifications" },
          timestamp: new Date().toISOString(),
        }],
      }),
    });

    if (!response.ok) {
      throw new Error(`Discord returned HTTP ${response.status}`);
    }

    await deliveryRef.update({
      status: "sent",
      sentAt: FieldValue.serverTimestamp(),
      leaseUntil: FieldValue.delete(),
    });

    logger.info("Recruitment Discord notification sent", {
      eventType,
      applicationId,
    });
  } catch (error) {
    await deliveryRef.delete().catch(() => { });

    logger.error("Recruitment Discord notification failed", {
      eventType,
      applicationId,
      message: error.message,
    });

    throw error;
  }
}

exports.onRecruitmentApplicationCreated = onDocumentCreated(
  {
    document: "volunteer_applications/{applicationId}",
    region: "me-central1",
    secrets: [discordWebhookUrl],
    retry: true,
  },
  async (event) => {
    const snapshot = event.data;
    if (!snapshot) return;

    const app = snapshot.data();

    if (
      app.status !== "pending" ||
      typeof (app.Full_name || app.full_name || app.fullName) !== "string" ||
      typeof (app.Email_address || app.email) !== "string"
    ) {
      logger.warn("Invalid recruitment application notification data", {
        applicationId: event.params.applicationId,
      });
      return;
    }

    await sendRecruitmentNotification(
      event.id,
      "received",
      event.params.applicationId,
      app
    );
  }
);

exports.onRecruitmentApplicationStatusUpdated = onDocumentUpdated(
  {
    document: "volunteer_applications/{applicationId}",
    region: "me-central1",
    secrets: [discordWebhookUrl],
    retry: true,
  },
  async (event) => {
    const before = event.data.before.data();
    const after = event.data.after.data();

    if (before.status === after.status) return;

    let eventType;

    if (after.status === "approved") {
      eventType = "accepted";
    } else if (after.status === "rejected") {
      eventType = "rejected";
    } else {
      return;
    }

    await sendRecruitmentNotification(
      event.id,
      eventType,
      event.params.applicationId,
      after
    );
  }
);


const BLOG_DELIVERY_COLLECTION = "blog_newsletter_deliveries";
const BLOG_SITE_URL = "https://alvey.study";

function escapeHtml(value) {
  return String(value ?? "").replace(/[&<>"']/g, (char) => ({
    "&": "&amp;",
    "<": "&lt;",
    ">": "&gt;",
    '"': "&quot;",
    "'": "&#39;",
  })[char]);
}

async function sendBlogNewsletter(postId, post) {
  const apiKey = resendApiKey.value();

  if (!apiKey) {
    throw new Error("RESEND_API_KEY is not configured");
  }

  if (!post.title || !post.slug) {
    logger.warn("Skipping blog newsletter: missing title or slug", { postId });
    return;
  }

  const subscribersSnapshot = await adminDb
    .collection("newsletter_subscribers")
    .where("status", "==", "subscribed")
    .get();

  const articleUrl = `${BLOG_SITE_URL}/blogs/${encodeURIComponent(post.slug)}`;
  const title = escapeHtml(post.title);
  const category = escapeHtml(post.category || "Alvey Blog");
  const excerpt = escapeHtml(
    String(post.content || "")
      .replace(/[#*_`>\[\]()!]/g, "")
      .replace(/\s+/g, " ")
      .trim()
      .slice(0, 280)
  );

  for (const subscriber of subscribersSnapshot.docs) {
    const email = subscriber.data().email;

    if (typeof email !== "string" || !email.includes("@")) continue;

    const deliveryRef = adminDb
      .collection(BLOG_DELIVERY_COLLECTION)
      .doc(`${postId}_${subscriber.id}`);

    const claimed = await adminDb.runTransaction(async (transaction) => {
      const previous = await transaction.get(deliveryRef);

      if (previous.exists && previous.data().status === "sent") {
        return false;
      }

      const leaseUntil = previous.data()?.leaseUntil?.toMillis?.() || 0;

      if (
        previous.exists &&
        previous.data().status === "processing" &&
        leaseUntil > Date.now()
      ) {
        return false;
      }

      transaction.set(deliveryRef, {
        status: "processing",
        postId,
        subscriberId: subscriber.id,
        leaseUntil: Timestamp.fromMillis(Date.now() + DELIVERY_LEASE_MS),
        updatedAt: FieldValue.serverTimestamp(),
      });

      return true;
    });

    if (!claimed) continue;

    const unsubscribeToken = crypto.randomBytes(32).toString("hex");
    const unsubscribeTokenHash = crypto
      .createHash("sha256")
      .update(unsubscribeToken)
      .digest("hex");

    const tokenRef = adminDb
      .collection("newsletter_unsubscribe_tokens")
      .doc(unsubscribeTokenHash);

    const unsubscribeUrl =
      `${BLOG_SITE_URL}/api/public/newsletter/unsubscribe?token=${unsubscribeToken}`;

    try {
      await tokenRef.set({
        subscriberId: subscriber.id,
        createdAt: FieldValue.serverTimestamp(),
      });

      const response = await fetch("https://api.resend.com/emails", {
        method: "POST",
        headers: {
          Authorization: `Bearer ${apiKey}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          from: "Alvey <noreply@alvey.study>",
          to: [email],
          subject: `New on the Alvey Blog: ${post.title}`,
          html: `
            <div style="font-family:Arial,sans-serif;max-width:600px;margin:auto;color:#172b36">
              <p style="color:#164e5e;font-weight:bold">ALVEY BLOG · ${category}</p>
              <h1>${title}</h1>
              <p>${excerpt}${excerpt.length >= 280 ? "..." : ""}</p>
              <p>
                <a href="${articleUrl}" style="display:inline-block;background:#164e5e;color:white;padding:12px 20px;text-decoration:none;border-radius:6px">
                  Read article
                </a>
              </p>
              <hr />
              <p style="font-size:12px;color:#667">
                You're receiving this because you subscribed to Alvey blog updates.
                <a href="${unsubscribeUrl}">Unsubscribe</a>
              </p>
            </div>
          `,
        }),
      });

      if (!response.ok) {
        const details = await response.text();
        throw new Error(`Resend HTTP ${response.status}: ${details}`);
      }

      await deliveryRef.update({
        status: "sent",
        sentAt: FieldValue.serverTimestamp(),
        leaseUntil: FieldValue.delete(),
      });
    } catch (error) {
      await Promise.all([
        deliveryRef.delete().catch(() => { }),
        tokenRef.delete().catch(() => { }),
      ]);

      logger.error("Blog newsletter delivery failed", {
        postId,
        subscriberId: subscriber.id,
        message: error.message,
      });
    }
  }

  logger.info("Blog newsletter processing completed", {
    postId,
    subscriberCount: subscribersSnapshot.size,
  });
}

exports.onBlogPostCreated = onDocumentCreated(
  {
    document: "blog_posts/{postId}",
    region: "me-central1",
    secrets: [resendApiKey],
    retry: true,
  },
  async (event) => {
    const post = event.data?.data();
    if (!post || post.status !== "published") return;

    await sendBlogNewsletter(event.params.postId, post);
  }
);

exports.onBlogPostPublished = onDocumentUpdated(
  {
    document: "blog_posts/{postId}",
    region: "me-central1",
    secrets: [resendApiKey],
    retry: true,
  },
  async (event) => {
    const before = event.data.before.data();
    const after = event.data.after.data();

    if (before.status === "published" || after.status !== "published") {
      return;
    }

    await sendBlogNewsletter(event.params.postId, after);
  }
);
