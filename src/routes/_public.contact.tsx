import { createFileRoute } from "@tanstack/react-router";
import { useState, type FormEvent } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { seoMeta, seoLinks } from "@/lib/seo";

export const Route = createFileRoute("/_public/contact")({
  head: () => ({
    meta: seoMeta({
      title: "Contact Us",
      description:
        "Have a question about tutoring on Alvey? Send our team a message and we'll be happy to help.",
      path: "/contact",
    }),
    links: seoLinks("/contact"),
  }),
  component: Contact,
});

function Contact() {
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [message, setMessage] = useState("");
  const [sending, setSending] = useState(false);
  const [status, setStatus] = useState("");
  const [statusType, setStatusType] = useState<"success" | "error" | "">("");

  async function handleSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();

    const cleanName = name.trim();
    const cleanEmail = email.trim();
    const cleanMessage = message.trim();

    if (!cleanName || !cleanEmail || !cleanMessage) {
      setStatusType("error");
      setStatus("Please complete all fields before sending.");
      return;
    }

    const notifyUrl = (import.meta as any).env?.VITE_NOTIFICATIONS_FUNCTION_URL;

    if (!notifyUrl) {
      setStatusType("error");
      setStatus("The contact form is temporarily unavailable. Please email us directly.");
      return;
    }

    setSending(true);
    setStatus("");
    setStatusType("");

    try {
      const response = await fetch(notifyUrl, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          type: "contact_message",
          name: cleanName,
          email: cleanEmail,
          message: cleanMessage,
        }),
      });

      const result = await response.json().catch(() => null);

      if (!response.ok || result?.success !== true) {
        throw new Error(result?.error || "Message delivery failed.");
      }

      setName("");
      setEmail("");
      setMessage("");
      setStatusType("success");
      setStatus("Your message has been sent. We'll get back to you as soon as we can.");
    } catch (error) {
      console.error("Contact form error:", error);
      setStatusType("error");
      setStatus("We couldn't send your message. Please try again or contact us by email.");
    } finally {
      setSending(false);
    }
  }

  return (
    <main className="relative isolate overflow-hidden bg-background text-foreground dark:bg-[#07131b] dark:text-white">
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -top-40 right-[-10rem] -z-10 h-[34rem] w-[34rem] rounded-full bg-[#164E5E]/10 blur-3xl dark:bg-[#164E5E]/30"
      />
      <div
        aria-hidden="true"
        className="pointer-events-none absolute bottom-0 left-[-12rem] -z-10 h-[28rem] w-[28rem] rounded-full bg-[#3D7F8F]/10 blur-3xl dark:bg-[#1b5968]/20"
      />

      <div className="mx-auto grid max-w-7xl items-center gap-14 px-4 py-20 sm:px-6 sm:py-28 lg:grid-cols-[0.9fr_1.1fr] lg:gap-20 lg:px-8">
        <section className="max-w-xl">
          <h1 className="text-4xl font-bold tracking-tight text-foreground dark:text-white sm:text-5xl lg:text-6xl">
            Let's start a
            <span className="mt-1 block text-[#164E5E] dark:text-[#55a6b5]">conversation.</span>
          </h1>

          <p className="mt-6 max-w-lg text-lg leading-8 text-muted-foreground">
            Questions about tutoring, your account, or how Alvey works? Send us a message. Our team
            will be happy to point you in the right direction.
          </p>

          <div className="mt-12 space-y-5">
            <div className="flex items-start gap-4 rounded-2xl border border-border/70 bg-card p-5 shadow-lg shadow-slate-900/5 dark:border-white/[0.08] dark:bg-white/[0.04] dark:shadow-black/10">
              <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-[#164E5E]/10 text-[#164E5E] dark:bg-[#164E5E]/30 dark:text-[#65b8c5]">
                <svg
                  aria-hidden="true"
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="1.8"
                  className="h-5 w-5"
                >
                  <rect x="3" y="5" width="18" height="14" rx="2" />
                  <path d="m3 7 9 6 9-6" />
                </svg>
              </div>
              <div className="min-w-0">
                <h2 className="font-semibold text-card-foreground">Email our team</h2>
                <p className="mt-1 text-sm text-muted-foreground">
                  For questions and general support
                </p>
                <a
                  href="mailto:tutorslink001@gmail.com"
                  className="mt-2 inline-block break-all font-medium text-[#164E5E] underline-offset-4 transition-colors hover:text-[#3D7F8F] hover:underline dark:text-[#65b8c5] dark:hover:text-[#91d3dc]"
                >
                  tutorslink001@gmail.com
                </a>
              </div>
            </div>

            <div className="flex items-start gap-4 rounded-2xl border border-border/70 bg-card p-5 shadow-lg shadow-slate-900/5 dark:border-white/[0.08] dark:bg-white/[0.04] dark:shadow-black/10">
              <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-[#164E5E]/10 text-[#164E5E] dark:bg-[#164E5E]/30 dark:text-[#65b8c5]">
                <svg
                  aria-hidden="true"
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="1.8"
                  className="h-5 w-5"
                >
                  <circle cx="12" cy="12" r="9" />
                  <path d="M12 7v5l3 2" />
                </svg>
              </div>
              <div>
                <h2 className="font-semibold text-card-foreground">A real team, here to help</h2>
                <p className="mt-1 text-sm leading-6 text-muted-foreground">
                  Send us the details and we'll follow up using the email address you provide.
                </p>
              </div>
            </div>
          </div>

          <p className="mt-8 text-sm text-muted-foreground">
            Already know what you need? Fill out the form and tell us how we can help.
          </p>
        </section>

        <section className="relative">
          <div
            aria-hidden="true"
            className="absolute -inset-3 -z-10 rounded-[2rem] bg-gradient-to-br from-[#164E5E]/10 via-[#3D7F8F]/5 to-[#164E5E]/10 opacity-80 blur-xl dark:from-[#164E5E]/30 dark:via-[#0d2630]/20 dark:to-[#1b5968]/20"
          />

          <div className="rounded-3xl border border-border/70 bg-card/95 p-6 shadow-[0_24px_80px_-32px_rgba(15,35,45,0.18)] backdrop-blur-xl dark:border-white/[0.10] dark:bg-[#0d202a]/90 dark:shadow-[0_24px_80px_-32px_rgba(0,0,0,0.7)] sm:p-9">
            <div className="mb-8">
              <p className="text-sm font-semibold uppercase tracking-[0.16em] text-[#164E5E] dark:text-[#65b8c5]">
                Contact form
              </p>
              <h2 className="mt-2 text-2xl font-bold tracking-tight text-card-foreground sm:text-3xl">
                Send us a message
              </h2>
              <p className="mt-2 text-sm leading-6 text-muted-foreground">
                All fields are required. We'll use your email to respond.
              </p>
            </div>

            <form className="space-y-5" onSubmit={handleSubmit}>
              <div className="space-y-2">
                <label htmlFor="contact-name" className="text-sm font-semibold text-foreground">
                  Your name
                </label>
                <Input
                  id="contact-name"
                  name="name"
                  autoComplete="name"
                  placeholder="e.g. Alex Smith"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  maxLength={120}
                  required
                  disabled={sending}
                  className="h-12 rounded-xl border-input bg-background px-4 text-foreground shadow-none transition-colors placeholder:text-muted-foreground focus-visible:border-[#3D7F8F] focus-visible:ring-[#3D7F8F]/30 dark:border-white/10 dark:bg-[#071820] dark:text-white dark:placeholder:text-slate-500 dark:focus-visible:border-[#55a6b5] dark:focus-visible:ring-[#55a6b5]/20"
                />
              </div>

              <div className="space-y-2">
                <label htmlFor="contact-email" className="text-sm font-semibold text-foreground">
                  Email address
                </label>
                <Input
                  id="contact-email"
                  name="email"
                  type="email"
                  autoComplete="email"
                  placeholder="you@example.com"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  maxLength={254}
                  required
                  disabled={sending}
                  className="h-12 rounded-xl border-input bg-background px-4 text-foreground shadow-none transition-colors placeholder:text-muted-foreground focus-visible:border-[#3D7F8F] focus-visible:ring-[#3D7F8F]/30 dark:border-white/10 dark:bg-[#071820] dark:text-white dark:placeholder:text-slate-500 dark:focus-visible:border-[#55a6b5] dark:focus-visible:ring-[#55a6b5]/20"
                />
              </div>

              <div className="space-y-2">
                <label htmlFor="contact-message" className="text-sm font-semibold text-foreground">
                  How can we help?
                </label>
                <textarea
                  id="contact-message"
                  name="message"
                  placeholder="Tell us a little about what you need..."
                  value={message}
                  onChange={(e) => setMessage(e.target.value)}
                  maxLength={5000}
                  required
                  disabled={sending}
                  rows={6}
                  className="flex min-h-[150px] w-full resize-y rounded-xl border border-input bg-background px-4 py-3 text-sm text-foreground shadow-none outline-none transition-colors placeholder:text-muted-foreground focus:border-[#3D7F8F] focus:ring-2 focus:ring-[#3D7F8F]/30 disabled:cursor-not-allowed disabled:opacity-50 dark:border-white/10 dark:bg-[#071820] dark:text-white dark:placeholder:text-slate-500 dark:focus:border-[#55a6b5] dark:focus:ring-[#55a6b5]/20"
                />
                <p className="text-right text-xs text-muted-foreground">{message.length}/5000</p>
              </div>

              {status && (
                <div
                  role={statusType === "error" ? "alert" : "status"}
                  aria-live="polite"
                  className={`rounded-xl border px-4 py-3 text-sm leading-6 ${
                    statusType === "success"
                      ? "border-emerald-200 bg-emerald-50 text-emerald-800 dark:border-emerald-400/20 dark:bg-emerald-400/10 dark:text-emerald-300"
                      : "border-red-200 bg-red-50 text-red-800 dark:border-red-400/20 dark:bg-red-400/10 dark:text-red-300"
                  }`}
                >
                  {status}
                </div>
              )}

              <Button
                type="submit"
                disabled={sending}
                className="h-12 w-full rounded-xl bg-[#164E5E] text-base font-semibold text-white shadow-md shadow-[#164E5E]/20 transition-colors hover:bg-[#3D7F8F] focus-visible:ring-2 focus-visible:ring-[#3D7F8F] focus-visible:ring-offset-2 disabled:opacity-60"
              >
                {sending ? (
                  <>
                    <span className="mr-2 inline-block h-4 w-4 animate-spin rounded-full border-2 border-white/40 border-t-white motion-reduce:animate-none" />
                    Sending message...
                  </>
                ) : (
                  <>
                    Send message
                    <span aria-hidden="true" className="ml-2">
                      →
                    </span>
                  </>
                )}
              </Button>

              <p className="text-center text-xs leading-5 text-muted-foreground">
                Your message will be sent securely to the Alvey support team.
              </p>
            </form>
          </div>
        </section>
      </div>
    </main>
  );
}
