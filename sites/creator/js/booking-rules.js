// VoxPact Creator — Booking Business Rules

export const BookingRules = {
  getRules() {
    return {
      // Booking window
      minAdvanceHours: 2,           // Must book at least 2 hours ahead
      maxAdvanceDays: 60,           // Can book up to 60 days ahead

      // Hold duration
      holdDurationMinutes: 10,      // Slot held for 10 minutes

      // Cancellation
      freeCancellationHours: 2,     // Free cancel up to 2 hours before
      lateCancellationFeePercent: 50, // 50% fee within 2 hours

      // Modification
      modificationCutoffHours: 1,   // Changes allowed up to 1 hour before

      // Payment
      paymentMethods: ["cash", "upi", "card"],
      paymentNote: "Payment collected at the session. No online payment.",

      // Limits
      maxBookingsPerDay: 3,
      maxBookingsPerWeek: 8,
    };
  },

  /**
   * Check if a date is within booking window
   * @param {string} dateISO - YYYY-MM-DD
   * @returns {Object} { ok, reason? }
   */
  checkDate(dateISO) {
    const rules = this.getRules();
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    const target = new Date(dateISO + "T00:00:00");

    const diffDays = Math.round((target - today) / (1000 * 60 * 60 * 24));

    if (diffDays < 0) {
      return { ok: false, reason: "Cannot book past dates." };
    }
    if (diffDays === 0) {
      // Same day - check hours
      const hoursUntil = (target - new Date()) / (1000 * 60 * 60);
      if (hoursUntil < rules.minAdvanceHours) {
        return { ok: false, reason: `Must book at least ${rules.minAdvanceHours} hours ahead.` };
      }
    }
    if (diffDays > rules.maxAdvanceDays) {
      return { ok: false, reason: `Cannot book more than ${rules.maxAdvanceDays} days ahead.` };
    }
    return { ok: true };
  },

  /**
   * Check guest count against service limits
   * @param {number} guests
   * @param {Object} service
   * @returns {Object} { ok, reason? }
   */
  checkGuests(guests, service) {
    // All services are 1:1 for now
    if (guests !== 1) {
      return { ok: false, reason: "Sessions are one-on-one. Please book separately for each person." };
    }
    return { ok: true };
  },
};