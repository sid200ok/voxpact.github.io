// VoxPact Creator — Page UI Script
// Handles availability search, slot selection, booking form, and state display.
// Imports App.page (same module as site-actions.js) for shared state.

import { App } from "./app.js";
import { CreatorData } from "./creator-data.js";
import { BookingRules } from "./booking-rules.js";

// DOM Elements
const els = {
  // Availability
  availForm: document.getElementById("availability-form"),
  availDate: document.getElementById("avail-date"),
  availService: document.getElementById("avail-service"),
  availResults: document.getElementById("availability-results"),

  // Held Slot
  heldSlotDisplay: document.getElementById("held-slot-display"),
  heldService: document.getElementById("held-service"),
  heldDate: document.getElementById("held-date"),
  heldTime: document.getElementById("held-time"),
  heldRate: document.getElementById("held-rate"),
  btnFillForm: document.getElementById("btn-fill-form"),
  btnReleaseSlot: document.getElementById("btn-release-slot"),

  // Booking Form
  bookingForm: document.getElementById("booking-form"),
  bookingServiceId: document.getElementById("booking-serviceId"),
  bookingDate: document.getElementById("booking-date"),
  bookingStartTime: document.getElementById("booking-startTime"),
  bookingName: document.getElementById("booking-name"),
  bookingEmail: document.getElementById("booking-email"),
  bookingPhone: document.getElementById("booking-phone"),
  bookingNotes: document.getElementById("booking-notes"),
  bookingSummary: document.getElementById("booking-summary"),
  summaryService: document.getElementById("summary-service"),
  summaryDate: document.getElementById("summary-date"),
  summaryTime: document.getElementById("summary-time"),
  summaryTotal: document.getElementById("summary-total"),
  btnBook: document.getElementById("btn-book"),
  btnClearForm: document.getElementById("btn-clear-form"),

  // No held slot
  noHeldSlot: document.getElementById("no-held-slot"),

  // Latest Booking
  latestBooking: document.getElementById("latest-booking"),
  lbCode: document.getElementById("lb-code"),
  lbService: document.getElementById("lb-service"),
  lbDatetime: document.getElementById("lb-datetime"),
  lbName: document.getElementById("lb-name"),
  lbEmail: document.getElementById("lb-email"),
  lbStatus: document.getElementById("lb-status"),
  btnCancelBooking: document.getElementById("btn-cancel-booking"),
  noBooking: document.getElementById("no-booking"),

  // Panels
  bookingFormPanel: document.getElementById("booking-form-panel"),
  bookingPanelTitle: document.getElementById("booking-panel-title"),
};

// State
let selectedSlot = null; // { serviceId, date, startTime, endTime, rate }

/* ---------- Initialization ---------- */

function init() {
  // Set min date for availability input (use test date if set)
  const testToday = globalThis.__VOXPACT_TEST_TODAY__;
  const today = testToday ? new Date(testToday + "T00:00:00") : new Date();
  today.setHours(0, 0, 0, 0);
  const todayStr = today.toISOString().split("T")[0];
  els.availDate.min = todayStr;
  els.availDate.value = todayStr;

  // Populate service select
  CreatorData.SERVICES.forEach(s => {
    const opt = document.createElement("option");
    opt.value = s.id;
    opt.textContent = `${s.name} (${s.durationMin} min, ₹${s.rate.toLocaleString()})`;
    els.availService.appendChild(opt);
  });

  // Event listeners
  els.availForm.addEventListener("submit", handleAvailabilitySearch);
  els.btnFillForm.addEventListener("click", handleFillForm);
  els.btnReleaseSlot.addEventListener("click", handleReleaseSlot);
  els.bookingForm.addEventListener("submit", handleBookingSubmit);
  els.btnClearForm.addEventListener("click", handleClearForm);
  els.btnCancelBooking.addEventListener("click", handleCancelBooking);

  // Initial render
  renderAll();
}

function formatDateDisplay(dateISO) {
  const d = new Date(dateISO + "T00:00:00");
  return d.toLocaleDateString(undefined, { weekday: "short", month: "short", day: "numeric" });
}

function formatTimeDisplay(time) {
  const [h, m] = time.split(":").map(Number);
  const ampm = h >= 12 ? "PM" : "AM";
  const h12 = h % 12 || 12;
  return `${h12}:${String(m).padStart(2, "0")} ${ampm}`;
}

/* ---------- Render Functions ---------- */

function renderAll() {
  const state = App.page.readState();
  renderHeldSlot(state);
  renderBookingForm(state);
  renderLatestBooking(state);
}

function renderHeldSlot(state) {
  if (state.heldSlot) {
    els.heldSlotDisplay.hidden = false;
    els.noHeldSlot.hidden = true;
    els.bookingForm.hidden = true;
    els.bookingSummary.hidden = true;

    els.heldService.textContent = state.heldSlot.serviceName;
    els.heldDate.textContent = formatDateDisplay(state.heldSlot.date);
    els.heldTime.textContent = formatTimeDisplay(state.heldSlot.startTime);
    els.heldRate.textContent = state.heldSlot.rateDisplay;
  } else {
    els.heldSlotDisplay.hidden = true;
    els.noHeldSlot.hidden = false;
    els.bookingForm.hidden = true;
    els.bookingSummary.hidden = true;
  }
}

function renderBookingForm(state) {
  // If form is filled (from fill_booking_form action), show it
  if (state.bookingForm) {
    els.bookingForm.hidden = false;
    els.bookingSummary.hidden = false;
    els.noHeldSlot.hidden = true;

    els.bookingServiceId.value = state.bookingForm.serviceId;
    els.bookingDate.value = state.bookingForm.date;
    els.bookingStartTime.value = state.bookingForm.startTime;
    els.bookingName.value = state.bookingForm.name;
    els.bookingEmail.value = state.bookingForm.email;
    els.bookingPhone.value = state.bookingForm.phone || "";
    els.bookingNotes.value = state.bookingForm.notes || "";

    els.summaryService.textContent = state.bookingForm.serviceName;
    els.summaryDate.textContent = formatDateDisplay(state.bookingForm.date);
    els.summaryTime.textContent = formatTimeDisplay(state.bookingForm.startTime);
    els.summaryTotal.textContent = state.bookingForm.rateDisplay;
  }
}

function renderLatestBooking(state) {
  if (state.latestBooking) {
    els.latestBooking.hidden = false;
    els.noBooking.hidden = true;

    els.lbCode.textContent = state.latestBooking.code;
    els.lbService.textContent = state.latestBooking.serviceName;
    els.lbDatetime.textContent = `${formatDateDisplay(state.latestBooking.date)} at ${formatTimeDisplay(state.latestBooking.startTime)} – ${formatTimeDisplay(state.latestBooking.endTime)}`;
    els.lbName.textContent = state.latestBooking.name;
    els.lbEmail.textContent = state.latestBooking.email;
    els.lbStatus.textContent = state.latestBooking.status;
    els.lbStatus.className = `status-${state.latestBooking.status}`;
  } else {
    els.latestBooking.hidden = true;
    els.noBooking.hidden = false;
  }
}

function renderAvailabilityResults(results) {
  els.availResults.hidden = false;
  els.availResults.innerHTML = "";

  if (!results.results || results.results.length === 0) {
    els.availResults.innerHTML = '<p class="empty-state">No services match your criteria.</p>';
    return;
  }

  results.results.forEach(svc => {
    const hasAvailable = svc.slots.some(s => s.available);
    if (!hasAvailable) return;

    const section = document.createElement("div");
    section.className = "service-slots";
    section.innerHTML = `<h4>${svc.serviceName} (${svc.durationMin} min, ${svc.rateDisplay})</h4>`;

    const grid = document.createElement("div");
    grid.className = "slots-grid";

    svc.slots.forEach(slot => {
      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = "slot-btn";
      btn.textContent = formatTimeDisplay(slot.start);
      btn.dataset.serviceId = svc.serviceId;
      btn.dataset.date = results.date || els.availDate.value;
      btn.dataset.startTime = slot.start;

      if (slot.held) {
        btn.classList.add("held");
        btn.disabled = true;
        btn.title = "You hold this slot";
      } else if (slot.booked) {
        btn.classList.add("booked");
        btn.disabled = true;
        btn.title = "Already booked";
      } else if (slot.available) {
        btn.addEventListener("click", () => handleSlotSelect(btn, svc, slot));
      } else {
        btn.disabled = true;
      }

      grid.appendChild(btn);
    });

    section.appendChild(grid);
    els.availResults.appendChild(section);
  });
}

/* ---------- Event Handlers ---------- */

async function handleAvailabilitySearch(e) {
  e.preventDefault();
  const formData = new FormData(els.availForm);
  const date = formData.get("date");
  const serviceId = formData.get("serviceId") || undefined;

  // Validate date
  const dateCheck = BookingRules.checkDate(date);
  if (!dateCheck.ok) {
    showError(els.availDate, dateCheck.reason);
    return;
  }
  clearError(els.availDate);

  try {
    const result = await App.page.searchAvailability({ date, serviceId });
    renderAvailabilityResults({ ...result, date });
  } catch (err) {
    console.error("Availability search failed:", err);
    els.availResults.innerHTML = '<p class="empty-state" style="color: var(--color-danger);">Search failed. Please try again.</p>';
    els.availResults.hidden = false;
  }
}

function handleSlotSelect(btn, svc, slot) {
  // Clear previous selection
  document.querySelectorAll(".slot-btn.selected").forEach(b => b.classList.remove("selected"));
  btn.classList.add("selected");

  selectedSlot = {
    serviceId: svc.serviceId,
    serviceName: svc.serviceName,
    date: btn.dataset.date,
    startTime: slot.start,
    endTime: slot.end,
    rate: svc.rate,
    rateDisplay: svc.rateDisplay,
  };
}

async function handleFillForm() {
  if (!selectedSlot) {
    alert("Please select a slot first.");
    return;
  }

  try {
    const result = await App.page.holdSlot({
      serviceId: selectedSlot.serviceId,
      date: selectedSlot.date,
      startTime: selectedSlot.startTime,
      expectedVersion: (App.page.readState()).version,
    });

    if (!result.ok) {
      alert(result.reason);
      return;
    }

    // Fill booking form with the held slot
    await App.page.fillBookingForm({
      serviceId: selectedSlot.serviceId,
      date: selectedSlot.date,
      startTime: selectedSlot.startTime,
      name: "",
      email: "",
      phone: "",
      notes: "",
    });

    // Reset selection
    selectedSlot = null;
    document.querySelectorAll(".slot-btn.selected").forEach(b => b.classList.remove("selected"));

    renderAll();
    // Scroll to booking form
    els.bookingFormPanel.scrollIntoView({ behavior: "smooth", block: "start" });
  } catch (err) {
    console.error("Hold slot failed:", err);
    alert("Failed to hold slot. Please try again.");
  }
}

async function handleReleaseSlot() {
  try {
    await App.page.releaseSlot();
    renderAll();
  } catch (err) {
    console.error("Release slot failed:", err);
  }
}

async function handleBookingSubmit(e) {
  e.preventDefault();

  const formData = new FormData(els.bookingForm);
  const args = {
    serviceId: formData.get("serviceId"),
    date: formData.get("date"),
    startTime: formData.get("startTime"),
    expectedVersion: (App.page.readState()).version,
    name: formData.get("name"),
    email: formData.get("email"),
    phone: formData.get("phone"),
    notes: formData.get("notes"),
  };

  // Validate
  if (!args.name || args.name.trim().length < 2) {
    showError(els.bookingName, "Name must be at least 2 characters.");
    return;
  }
  clearError(els.bookingName);

  if (!args.email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(args.email)) {
    showError(els.bookingEmail, "Valid email required.");
    return;
  }
  clearError(els.bookingEmail);

  if (args.phone && !/^[\d\s+\-]{10,}$/.test(args.phone)) {
    showError(els.bookingPhone, "Phone number too short.");
    return;
  }
  clearError(els.bookingPhone);

  try {
    // The action will show confirmation dialog via site.js
    const result = await App.page.bookSlot(args);

    if (!result.ok) {
      alert(result.reason);
      return;
    }

    // Success - clear form and re-render
    handleClearForm();
    renderAll();

    // Scroll to latest booking
    els.latestBooking.scrollIntoView({ behavior: "smooth", block: "start" });
  } catch (err) {
    console.error("Booking failed:", err);
    // Error already shown by dialog or action
  }
}

function handleClearForm() {
  els.bookingForm.reset();
  els.bookingForm.hidden = true;
  els.bookingSummary.hidden = true;
  els.noHeldSlot.hidden = false;
  selectedSlot = null;
  document.querySelectorAll(".slot-btn.selected").forEach(b => b.classList.remove("selected"));
  renderAll();
}

async function handleCancelBooking() {
  const state = App.page.readState();
  if (!state.latestBooking) return;

  if (!confirm(`Cancel booking ${state.latestBooking.code}? This cannot be undone.`)) return;

  try {
    // Get cancellation fee first
    const feeResult = await App.page.getCancellationFee({
      code: state.latestBooking.code,
      email: state.latestBooking.email,
    });

    let feeMsg = "";
    if (feeResult.ok && feeResult.fee > 0) {
      feeMsg = ` A fee of ${feeResult.feeDisplay} applies (${feeResult.policy}).`;
    }

    if (!confirm(`Confirm cancellation?${feeMsg}`)) return;

    // Note: The demo doesn't have a cancel action exposed to the page UI
    // In a real app, you'd call a cancel action here
    alert("Cancellation would be processed here. (Demo only)");
  } catch (err) {
    console.error("Cancel failed:", err);
  }
}

/* ---------- Error Helpers ---------- */

function showError(input, message) {
  input.setAttribute("aria-invalid", "true");
  const errorEl = input.parentElement.querySelector(".form-error");
  if (errorEl) errorEl.textContent = message;
}

function clearError(input) {
  input.removeAttribute("aria-invalid");
  const errorEl = input.parentElement.querySelector(".form-error");
  if (errorEl) errorEl.textContent = "";
}

/* ---------- Start ---------- */

if (document.readyState === "loading") {
  document.addEventListener("DOMContentLoaded", init);
} else {
  init();
}