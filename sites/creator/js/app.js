// VoxPact Creator — Page State & Operations
// Exports App.page as a module. Buttons and forms call these methods.
// The assistant wraps the same methods via site-actions.js.

import { CreatorData } from "./creator-data.js";
import { BookingRules } from "./booking-rules.js";

/**
 * Creates the page object with state reader and operations.
 * @returns {Object} Page API
 */
function createPage() {
  // Private page state
  let state = {
    version: 0,
    heldSlot: null,           // { serviceId, date, startTime, expiresAt }
    bookingForm: null,        // { serviceId, date, startTime, name, email, phone, notes }
    latestBooking: null,      // { code, serviceId, date, startTime, name, email, status }
    lastSearch: null,         // { date, duration }
  };

  const services = CreatorData.SERVICES;
  // Use test date if set (for deterministic tests), otherwise real today
  const testToday = globalThis.__VOXPACT_TEST_TODAY__;
  const today = testToday ? new Date(testToday + "T00:00:00") : new Date();
  today.setHours(0, 0, 0, 0);

  function todayISO() {
    return today.toISOString().split("T")[0];
  }

  function tomorrowISO() {
    const t = new Date(today);
    t.setDate(t.getDate() + 1);
    return t.toISOString().split("T")[0];
  }

  function addDaysISO(days) {
    const t = new Date(today);
    t.setDate(t.getDate() + days);
    return t.toISOString().split("T")[0];
  }

  function nowTimestamp() {
    return Date.now();
  }

  function generateCode() {
    return "VX-" + Math.random().toString(36).substring(2, 8).toUpperCase();
  }

  function findService(id) {
    return services.find(s => s.id === id);
  }

  function getAvailability(date, serviceId) {
    const rules = BookingRules.getRules();
    const service = findService(serviceId);
    if (!service) return [];

    // Generate slots for the day (9am-6pm, 30-min intervals)
    const slots = [];
    const startHour = 9;
    const endHour = 18;
    const interval = 30; // minutes

    for (let h = startHour; h < endHour; h++) {
      for (let m = 0; m < 60; m += interval) {
        const start = `${String(h).padStart(2, "0")}:${String(m).padStart(2, "0")}`;
        const endHourCalc = h + Math.floor((m + service.durationMin) / 60);
        const endMin = (m + service.durationMin) % 60;
        const end = `${String(endHourCalc).padStart(2, "0")}:${String(endMin).padStart(2, "0")}`;

        // Check if slot is bookable (not past, not conflicting)
        const slotDate = new Date(date + "T" + start);
        const isPast = slotDate < new Date();

        // Check if held by this visitor
        const isHeld = state.heldSlot &&
          state.heldSlot.serviceId === serviceId &&
          state.heldSlot.date === date &&
          state.heldSlot.startTime === start &&
          state.heldSlot.expiresAt > nowTimestamp();

        // Check if already booked (in this demo, only track latest booking)
        const isBooked = state.latestBooking &&
          state.latestBooking.serviceId === serviceId &&
          state.latestBooking.date === date &&
          state.latestBooking.startTime === start;

        slots.push({
          start,
          end,
          available: !isPast && !isBooked && !isHeld,
          held: isHeld,
          booked: isBooked,
        });
      }
    }
    return slots;
  }

  function incrementVersion() {
    state.version++;
  }

  function clearHeldSlot() {
    if (state.heldSlot) {
      state.heldSlot = null;
      incrementVersion();
    }
  }

  // ---- Public API ----

  return {
    /**
     * Read current page state (called by get_creator_state action)
     * @returns {Object} Plain JSON state
     */
    readState() {
      const held = state.heldSlot ? {
        serviceId: state.heldSlot.serviceId,
        serviceName: findService(state.heldSlot.serviceId)?.name,
        date: state.heldSlot.date,
        startTime: state.heldSlot.startTime,
        rate: findService(state.heldSlot.serviceId)?.rate,
      } : null;

      return {
        ok: true,
        version: state.version,
        today: todayISO(),
        tomorrow: tomorrowISO(),
        services: services.map(s => ({
          id: s.id,
          name: s.name,
          description: s.description,
          durationMin: s.durationMin,
          rate: s.rate,
          rateDisplay: `₹${s.rate.toLocaleString()}`,
        })),
        pageFacts: {
          contact: "book@voxpact.example",
          phone: "+91-98765-43210",
          address: "123 Creator Lane, Bangalore 560001",
          paymentNote: "Payment collected at the session (cash, UPI, card). No online payment.",
          cancellationPolicy: "Free cancellation up to 2 hours before. Within 2 hours: 50% fee.",
          modificationPolicy: "Changes allowed up to 1 hour before (subject to availability).",
          demoNote: "This is a demo. No real bookings or payments are processed.",
        },
        heldSlot: held,
        bookingForm: state.bookingForm ? {
          ...state.bookingForm,
          serviceName: findService(state.bookingForm.serviceId)?.name,
          rate: findService(state.bookingForm.serviceId)?.rate,
        } : null,
        latestBooking: state.latestBooking,
        lastSearch: state.lastSearch,
      };
    },

    /**
     * Search availability for a date and service
     * @param {Object} args - { date, serviceId?, durationMin? }
     * @returns {Object} Available slots
     */
    searchAvailability(args) {
      const { date, serviceId, durationMin } = args;
      const targetServices = serviceId ? [findService(serviceId)].filter(Boolean) : services;

      const results = targetServices.map(s => ({
        serviceId: s.id,
        serviceName: s.name,
        durationMin: s.durationMin,
        rate: s.rate,
        rateDisplay: `₹${s.rate.toLocaleString()}`,
        slots: getAvailability(date, s.id),
      }));

      state.lastSearch = { date, serviceId, durationMin };
      return { ok: true, results };
    },

    /**
     * Hold a slot (write - undoable)
     * @param {Object} args - { serviceId, date, startTime, expectedVersion }
     * @returns {Object} Result with new state or refusal
     */
    holdSlot(args) {
      const { serviceId, date, startTime, expectedVersion } = args;

      // Version check
      if (expectedVersion !== state.version) {
        return { ok: false, reason: "Page state changed. Please refresh and try again.", field: "expectedVersion" };
      }

      const service = findService(serviceId);
      if (!service) {
        return { ok: false, reason: "Service not found.", field: "serviceId" };
      }

      // Check slot exists and is available
      const slots = getAvailability(date, serviceId);
      const slot = slots.find(s => s.start === startTime);
      if (!slot) {
        return { ok: false, reason: "Invalid time slot.", field: "startTime" };
      }
      if (!slot.available) {
        if (slot.held) {
          return { ok: false, reason: "You already hold this slot.", field: "startTime" };
        }
        if (slot.booked) {
          return { ok: false, reason: "This slot is already booked.", field: "startTime" };
        }
        return { ok: false, reason: "Slot not available.", field: "startTime" };
      }

      // Check not in past
      const slotDate = new Date(date + "T" + startTime);
      if (slotDate < new Date()) {
        return { ok: false, reason: "Cannot hold a past slot.", field: "startTime" };
      }

      // Clear any existing hold
      clearHeldSlot();

      // Set new hold (expires in 10 minutes)
      state.heldSlot = {
        serviceId,
        date,
        startTime,
        expiresAt: nowTimestamp() + 10 * 60 * 1000,
      };

      return {
        ok: true,
        heldSlot: {
          serviceId,
          serviceName: service.name,
          date,
          startTime,
          endTime: slots.find(s => s.start === startTime)?.end,
          rate: service.rate,
          rateDisplay: `₹${service.rate.toLocaleString()}`,
          expiresAt: state.heldSlot.expiresAt,
        },
        version: state.version,
      };
    },

    /**
     * Release held slot (called by page UI)
     * @returns {Object} Result
     */
    releaseSlot() {
      clearHeldSlot();
      return { ok: true, version: state.version };
    },

    /**
     * Fill booking form (write - reversible draft)
     * @param {Object} args - { serviceId, date, startTime, name, email, phone?, notes? }
     * @returns {Object} Result with form data or refusal
     */
    fillBookingForm(args) {
      const { serviceId, date, startTime, name, email, phone, notes } = args;

      const service = findService(serviceId);
      if (!service) {
        return { ok: false, reason: "Service not found.", field: "serviceId" };
      }

      // Verify slot is held by us
      if (!state.heldSlot ||
          state.heldSlot.serviceId !== serviceId ||
          state.heldSlot.date !== date ||
          state.heldSlot.startTime !== startTime) {
        return { ok: false, reason: "No held slot matching these details. Hold the slot first.", field: "serviceId" };
      }

      // Basic validation
      if (!name || name.trim().length < 2) {
        return { ok: false, reason: "Name must be at least 2 characters.", field: "name" };
      }
      if (!email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
        return { ok: false, reason: "Valid email required.", field: "email" };
      }
      if (phone && !/^[\d\s+\-]{10,}$/.test(phone)) {
        return { ok: false, reason: "Phone number too short.", field: "phone" };
      }

      state.bookingForm = {
        serviceId,
        date,
        startTime,
        name: name.trim(),
        email: email.trim(),
        phone: phone?.trim() || "",
        notes: notes?.trim() || "",
      };

      return {
        ok: true,
        bookingForm: {
          ...state.bookingForm,
          serviceName: service.name,
          rate: service.rate,
          rateDisplay: `₹${service.rate.toLocaleString()}`,
        },
        version: state.version,
      };
    },

    /**
     * Read-only precheck for booking (called by dialog and action)
     * @param {Object} args - { serviceId, date, startTime, expectedVersion }
     * @returns {Object} Precheck result with details for dialog
     */
    precheckBooking(args) {
      const { serviceId, date, startTime, expectedVersion } = args;

      // Version check
      if (expectedVersion !== state.version) {
        return { ok: false, reason: "Page state changed. Please refresh and try again." };
      }

      // Verify held slot matches
      if (!state.heldSlot ||
          state.heldSlot.serviceId !== serviceId ||
          state.heldSlot.date !== date ||
          state.heldSlot.startTime !== startTime) {
        return { ok: false, reason: "No held slot matching these details. Hold the slot first." };
      }

      // Check hold not expired
      if (state.heldSlot.expiresAt <= nowTimestamp()) {
        clearHeldSlot();
        return { ok: false, reason: "Held slot expired. Please hold again." };
      }

      const service = findService(serviceId);
      if (!service) {
        return { ok: false, reason: "Service not found." };
      }

      // Verify slot still available (not booked by another in the meantime)
      const slots = getAvailability(date, serviceId);
      const slot = slots.find(s => s.start === startTime);
      if (!slot || slot.booked) {
        return { ok: false, reason: "Slot no longer available." };
      }

      return {
        ok: true,
        serviceId,
        serviceName: service.name,
        date,
        time: startTime,
        rate: service.rate,
        rateDisplay: `₹${service.rate.toLocaleString()}`,
        total: service.rate,
        totalDisplay: `₹${service.rate.toLocaleString()}`,
        version: state.version,
      };
    },

    /**
     * Book the held slot (irreversible)
     * @param {Object} args - { serviceId, date, startTime, expectedVersion, name, email, phone?, notes? }
     * @returns {Object} Booking result or refusal
     */
    bookSlot(args) {
      const { serviceId, date, startTime, expectedVersion, name, email, phone, notes } = args;

      // Run precheck first
      const precheck = this.precheckBooking({ serviceId, date, startTime, expectedVersion });
      if (!precheck.ok) {
        return { ok: false, reason: precheck.reason };
      }

      // Validate visitor details match booking form
      if (!state.bookingForm ||
          state.bookingForm.name !== name ||
          state.bookingForm.email !== email) {
        return { ok: false, reason: "Details don't match the booking form. Please fill the form first." };
      }

      const service = findService(serviceId);
      const code = generateCode();

      // Create booking
      const booking = {
        code,
        serviceId,
        serviceName: service.name,
        date,
        startTime,
        endTime: precheck.time, // precheck has time as startTime, need end
        name,
        email,
        phone: phone || "",
        notes: notes || "",
        rate: service.rate,
        total: service.rate,
        status: "confirmed",
        createdAt: new Date().toISOString(),
      };

      // Calculate end time
      const [sh, sm] = startTime.split(":").map(Number);
      const endMin = sm + service.durationMin;
      const endHour = sh + Math.floor(endMin / 60);
      const endMinute = endMin % 60;
      booking.endTime = `${String(endHour).padStart(2, "0")}:${String(endMinute).padStart(2, "0")}`;

      // Clear hold and form, store booking
      state.heldSlot = null;
      state.bookingForm = null;
      state.latestBooking = booking;
      incrementVersion();

      return {
        ok: true,
        booking,
        version: state.version,
      };
    },

    /**
     * Look up a booking by code and email (read)
     * @param {Object} args - { code, email }
     * @returns {Object} Booking or not found
     */
    lookUpBooking(args) {
      const { code, email } = args;
      if (state.latestBooking &&
          state.latestBooking.code === code &&
          state.latestBooking.email === email) {
        return { ok: true, booking: state.latestBooking };
      }
      return { ok: false, reason: "No booking found with that code and email." };
    },

    /**
     * Get cancellation fee for a booking (read)
     * @param {Object} args - { code, email }
     * @returns {Object} Fee info
     */
    getCancellationFee(args) {
      const { code, email } = args;
      const lookup = this.lookUpBooking(args);
      if (!lookup.ok) return lookup;

      const booking = lookup.booking;
      const bookingDate = new Date(booking.date + "T" + booking.startTime);
      const hoursUntil = (bookingDate - new Date()) / (1000 * 60 * 60);

      let fee = 0;
      let policy = "Free cancellation";
      if (hoursUntil < 2) {
        fee = Math.round(booking.rate * 0.5);
        policy = "Within 2 hours: 50% fee";
      }

      return {
        ok: true,
        fee,
        feeDisplay: `₹${fee.toLocaleString()}`,
        policy,
        hoursUntil: Math.round(hoursUntil * 10) / 10,
      };
    },
  };
}

// Export as singleton
export const App = {
  page: createPage(),
};