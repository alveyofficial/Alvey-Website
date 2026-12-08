/**
 * functions/src/bookings/setBookingPaymentTerms.ts
 *
 * Triggered when a booking document is updated. When the tutor accepts the
 * booking (status transitions to "awaiting_payment"), this function reads the
 * tutor's rate from their profile and writes the payment terms back to the
 * booking document via the Admin SDK — bypassing client-side Firestore rules
 * so the tutor's browser never needs write access to price fields.
 *
 * Fields written:
 *   classQty        — number of sessions (1 for a demo booking)
 *   classRateSAR    — rate per session in SAR from the tutor profile
 *   platformFeesSAR — fixed platform fee (5 SAR)
 *   discountSAR     — discount (0 by default)
 *   totalAmountSAR  — classRateSAR + platformFeesSAR
 *   tenant          — "effat" | "main"
 */

import { onDocumentUpdated } from "firebase-functions/v2/firestore";
import * as admin from "firebase-admin";
import * as logger from "firebase-functions/logger";

if (!admin.apps.length) {
  admin.initializeApp();
}

const db = admin.firestore();

export const setBookingPaymentTerms = onDocumentUpdated(
  "bookings/{bookingId}",
  async (event) => {
    const before = event.data?.before.data();
    const after = event.data?.after.data();
    const bookingId = event.params.bookingId;

    // Only act when the status transitions TO "awaiting_payment"
    if (!before || !after) return;
    if (before.status === "awaiting_payment") return; // already set
    if (after.status !== "awaiting_payment") return;

    // Don't overwrite if payment terms were somehow already set
    if (after.totalAmountSAR != null && after.totalAmountSAR > 0) {
      logger.info(`[setBookingPaymentTerms] Payment terms already set for booking ${bookingId}, skipping.`);
      return;
    }

    const tutorId: string = after.tutorId ?? "";
    if (!tutorId) {
      logger.warn(`[setBookingPaymentTerms] Booking ${bookingId} has no tutorId — cannot set payment terms.`);
      return;
    }

    // Read the tutor profile via Admin SDK (no client auth needed)
    const tutorSnap = await db.collection("tutor_profiles").doc(tutorId).get();
    if (!tutorSnap.exists) {
      logger.warn(`[setBookingPaymentTerms] Tutor profile ${tutorId} not found for booking ${bookingId}.`);
      return;
    }

    const tutor = tutorSnap.data()!;

    const isEffat = !!after.sessionFormat;
    const isGroup = after.sessionFormat === "group";

    let classRateSAR: number;
    let tenant: "effat" | "main";

    if (isEffat) {
      tenant = "effat";
      classRateSAR = isGroup
        ? (tutor.groupEffatRateSar ?? tutor.effatRateSar ?? 0)
        : (tutor.effatRateSar ?? 0);
    } else {
      tenant = "main";
      classRateSAR = tutor.oneOnOneRateUsd ?? tutor.hourlyRate ?? tutor.hourly_rate ?? 0;
    }

    const platformFeesSAR = 5;
    const discountSAR = 0;
    const totalAmountSAR = classRateSAR + platformFeesSAR;

    await db.collection("bookings").doc(bookingId).update({
      classQty: 1,
      classRateSAR,
      platformFeesSAR,
      discountSAR,
      totalAmountSAR,
      tenant,
    });

    logger.info(
      `[setBookingPaymentTerms] Set payment terms for booking ${bookingId}: ` +
      `classRateSAR=${classRateSAR}, total=${totalAmountSAR}, tenant=${tenant}`,
    );
  },
);
