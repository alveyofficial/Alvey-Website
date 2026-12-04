
import { createFileRoute } from "@tanstack/react-router";
import { createHash } from "node:crypto";

const html = (message: string, form = "") =>
    new Response(
        `<!doctype html>
    <html>
      <head><meta name="viewport" content="width=device-width, initial-scale=1">
      <title>Alvey Newsletter</title></head>
      <body style="font-family:Arial,sans-serif;max-width:520px;margin:80px auto;padding:20px;color:#172b36">
        <h1>Alvey Newsletter</h1>
        <p>${message}</p>
        ${form}
      </body>
    </html>`,
        { headers: { "content-type": "text/html; charset=utf-8" } }
    );

export const Route = createFileRoute("/api/public/newsletter/unsubscribe")({
    server: {
        handlers: {
            GET: async ({ request }: { request: Request }) => {
                const token = new URL(request.url).searchParams.get("token") || "";

                if (!/^[a-f0-9]{64}$/.test(token)) {
                    return html("This unsubscribe link is invalid.");
                }

                return html(
                    "Confirm that you want to unsubscribe from Alvey blog updates.",
                    `<form method="POST">
            <input type="hidden" name="token" value="${token}">
            <button type="submit" style="padding:12px 20px;background:#164e5e;color:white;border:0;border-radius:6px;cursor:pointer">
              Unsubscribe
            </button>
          </form>`
                );
            },

            POST: async ({ request }: { request: Request }) => {
                try {
                    const { adminDb } = await import("@/lib/firebase-admin");
                    const form = await request.formData();
                    const token = String(form.get("token") || "");

                    if (!/^[a-f0-9]{64}$/.test(token)) {
                        return html("This unsubscribe link is invalid.");
                    }

                    const tokenHash = createHash("sha256")
                        .update(token)
                        .digest("hex");

                    const tokenRef = adminDb
                        .collection("newsletter_unsubscribe_tokens")
                        .doc(tokenHash);

                    const tokenSnapshot = await tokenRef.get();

                    if (!tokenSnapshot.exists) {
                        return html("This unsubscribe link is invalid or has already been used.");
                    }

                    const subscriberId = tokenSnapshot.data()?.subscriberId;

                    if (typeof subscriberId !== "string") {
                        return html("This unsubscribe link is invalid.");
                    }

                    const subscriberRef = adminDb
                        .collection("newsletter_subscribers")
                        .doc(subscriberId);

                    await adminDb.runTransaction(async (transaction) => {
                        const subscriber = await transaction.get(subscriberRef);

                        if (subscriber.exists) {
                            transaction.update(subscriberRef, {
                                status: "unsubscribed",
                                unsubscribedAt: new Date().toISOString(),
                            });
                        }

                        transaction.delete(tokenRef);
                    });

                    return html("You have successfully unsubscribed from Alvey blog updates.");
                } catch (error) {
                    console.error("Newsletter unsubscribe error:", error);
                    return html("Something went wrong. Please try again later.");
                }
            },
        },
    },
});
