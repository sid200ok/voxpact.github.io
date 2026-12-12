// VoxPact Creator — Site Actions Registration
// Registers website_* tools with the agent runtime.
// Imports App.page from the same URL as index.html to share state.

import { App } from "./js/app.js";
import { CreatorData } from "./js/creator-data.js";
import { BookingRules } from "./js/booking-rules.js";

/**
 * SiteActions - wraps page operations as runtime actions.
 */
class SiteActions {
  /**
   * Register all actions with the runtime.
   * @param {Object} actions - Runtime registry with register(definition) method
   */
  static registerActions(actions) {
    actions.register(SiteActions.readStateAction());
    actions.register(SiteActions.searchAvailabilityAction());
    actions.register(SiteActions.holdSlotAction());
    actions.register(SiteActions.fillBookingFormAction());
    actions.register(SiteActions.precheckBookingAction());
    actions.register(SiteActions.bookSlotAction());
    actions.register(SiteActions.lookUpBookingAction());
    actions.register(SiteActions.getCancellationFeeAction());
  }

  static serviceIdEnum() {
    return CreatorData.SERVICES.map(s => s.id);
  }

  static dateField(desc) {
    return { type: "string", format: "date", description: desc };
  }

  static timeField(desc) {
    return { type: "string", description: desc + " (HH:MM 24h format)." };
  }

  // ---- Action Definitions ----

  static readStateAction() {
    return {
      name: "get_creator_state",
      description: "Read services, rates, availability, page facts, held slot, booking form, latest booking, and version. Call in every turn that needs current state. Returns today's date and version counter for irreversible ops.",
      effect: "read",
      inputSchema: { type: "object", properties: {}, additionalProperties: false },
      execute: () => App.page.readState(),
    };
  }

  static searchAvailabilityAction() {
    return {
      name: "search_availability",
      description: "Find available slots for a date and optional service. Does not change page state. Returns slots with start/end times and availability. Use before hold_slot or book_slot.",
      effect: "read",
      inputSchema: {
        type: "object",
        additionalProperties: false,
        required: ["date"],
        properties: {
          date: SiteActions.dateField("Date to check (YYYY-MM-DD)."),
          serviceId: { type: "string", enum: SiteActions.serviceIdEnum(), description: "Optional: filter to one service." },
          durationMin: { type: "integer", minimum: 15, maximum: 180, description: "Optional: filter by duration." },
        },
      },
      execute: (args) => App.page.searchAvailability(args),
    };
  }

  static holdSlotAction() {
    return {
      name: "hold_slot",
      description: "Hold a time slot for the visitor (write, undoable). Requires current version. Call only when the visitor asks to hold. Returns held slot details and new version. Visitor can release on page.",
      effect: "write",
      inputSchema: {
        type: "object",
        additionalProperties: false,
        required: ["serviceId", "date", "startTime", "expectedVersion"],
        properties: {
          serviceId: { type: "string", enum: SiteActions.serviceIdEnum(), description: "Service ID from get_creator_state." },
          date: SiteActions.dateField("Date for the slot (YYYY-MM-DD)."),
          startTime: SiteActions.timeField("Start time (HH:MM 24h)."),
          expectedVersion: { type: "integer", minimum: 0, description: "Current version from get_creator_state. Refuses if stale." },
        },
      },
      execute: (args) => App.page.holdSlot(args),
    };
  }

  static fillBookingFormAction() {
    return {
      name: "fill_booking_form",
      description: "Fill the booking form with visitor details (write, reversible draft). Does not book. Call only when the visitor asks. Requires a held slot matching service/date/time. Returns form data for review.",
      effect: "write",
      inputSchema: {
        type: "object",
        additionalProperties: false,
        required: ["serviceId", "date", "startTime", "name", "email"],
        properties: {
          serviceId: { type: "string", enum: SiteActions.serviceIdEnum(), description: "Service ID from get_creator_state." },
          date: SiteActions.dateField("Date for the slot (YYYY-MM-DD)."),
          startTime: SiteActions.timeField("Start time (HH:MM 24h)."),
          name: { type: "string", minLength: 2, maxLength: 100, description: "Visitor's full name." },
          email: { type: "string", format: "email", maxLength: 200, description: "Visitor's email." },
          phone: { type: "string", maxLength: 30, description: "Optional phone." },
          notes: { type: "string", maxLength: 1000, description: "Optional notes." },
        },
      },
      execute: (args) => App.page.fillBookingForm(args),
    };
  }

  static precheckBookingAction() {
    return {
      name: "precheck_booking",
      description: "Read-only precheck for booking. Validates held slot exists, not expired, version matches, slot still free. Returns details for confirmation dialog (service, date, time, rate, total). Call in SAME turn as book_slot before calling it.",
      effect: "read",
      inputSchema: {
        type: "object",
        additionalProperties: false,
        required: ["serviceId", "date", "startTime", "expectedVersion"],
        properties: {
          serviceId: { type: "string", enum: SiteActions.serviceIdEnum(), description: "Service ID from get_creator_state." },
          date: SiteActions.dateField("Date for the slot (YYYY-MM-DD)."),
          startTime: SiteActions.timeField("Start time (HH:MM 24h)."),
          expectedVersion: { type: "integer", minimum: 0, description: "Current version from get_creator_state (call in same turn)." },
        },
      },
      execute: (args) => App.page.precheckBooking(args),
    };
  }

  static bookSlotAction() {
    return {
      name: "book_slot",
      description: "Book the held slot (irreversible). REQUIRES: call precheck_booking in SAME turn first. Browser shows confirmation dialog with service, date, time, rate, total, name, email. Buttons: 'Book this slot' / 'Not now'. Returns booking with confirmation code.",
      effect: "irreversible",
      inputSchema: {
        type: "object",
        additionalProperties: false,
        required: ["serviceId", "date", "startTime", "expectedVersion", "name", "email"],
        properties: {
          serviceId: { type: "string", enum: SiteActions.serviceIdEnum(), description: "Service ID from get_creator_state." },
          date: SiteActions.dateField("Date for the slot (YYYY-MM-DD)."),
          startTime: SiteActions.timeField("Start time (HH:MM 24h)."),
          expectedVersion: { type: "integer", minimum: 0, description: "Version from get_creator_state in THIS turn (after precheck)." },
          name: { type: "string", minLength: 2, maxLength: 100, description: "Visitor's full name (must match fill_booking_form)." },
          email: { type: "string", format: "email", maxLength: 200, description: "Visitor's email (must match fill_booking_form)." },
          phone: { type: "string", maxLength: 30, description: "Optional phone." },
          notes: { type: "string", maxLength: 1000, description: "Optional notes." },
        },
      },
      execute: (args) => App.page.bookSlot(args),
    };
  }

  static lookUpBookingAction() {
    return {
      name: "look_up_booking",
      description: "Look up a booking by confirmation code and email (read). Returns booking details, status, and today's cancellation fee.",
      effect: "read",
      inputSchema: {
        type: "object",
        additionalProperties: false,
        required: ["code", "email"],
        properties: {
          code: { type: "string", minLength: 5, maxLength: 20, description: "Confirmation code (e.g., VX-ABC123)." },
          email: { type: "string", format: "email", description: "Email on the booking." },
        },
      },
      execute: (args) => App.page.lookUpBooking(args),
    };
  }

  static getCancellationFeeAction() {
    return {
      name: "get_cancellation_fee",
      description: "Get cancellation fee for a booking (read). Returns fee amount, policy, and hours until session.",
      effect: "read",
      inputSchema: {
        type: "object",
        additionalProperties: false,
        required: ["code", "email"],
        properties: {
          code: { type: "string", minLength: 5, maxLength: 20, description: "Confirmation code." },
          email: { type: "string", format: "email", description: "Email on the booking." },
        },
      },
      execute: (args) => App.page.getCancellationFee(args),
    };
  }
}

// Export for runtime
export const registerActions = SiteActions.registerActions;