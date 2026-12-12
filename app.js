"use strict";

const dialog = document.querySelector("#detail");
const detailTitle = document.querySelector("#detail-title");
const detailContent = document.querySelector("#detail-content");
const closeButton = dialog.querySelector("[data-close]");
const bottomNav = document.querySelector(".bottom-nav");
const homeTab = bottomNav.querySelector("[data-home]");

const titles = {
  booking: "ご予約",
  confirm: "予約内容の確認",
  news: "新着情報",
  stamp: "スタンプカード",
  points: "ポイントカード",
  coupons: "クーポン",
  line: "LINEでのお問い合わせ",
  products: "お取り扱い商品",
  shop: "サロン案内",
  menu: "メニュー",
};

const courses = new Map(
  [...document.querySelector("#view-booking").content.querySelectorAll("#course option")]
    .filter((option) => option.value)
    .map((option) => [option.value, option.textContent]),
);
const times = ["10:00", "11:30", "13:00", "14:30", "16:00", "17:30"];
const storageKey = "tsuki-to-nagi-demo-booking-v1";
const japansDate = new Intl.DateTimeFormat("sv-SE", { timeZone: "Asia/Tokyo", year: "numeric", month: "2-digit", day: "2-digit" });
const displayDate = new Intl.DateTimeFormat("ja-JP", { timeZone: "Asia/Tokyo", month: "long", day: "numeric", weekday: "short" });
let draft = null;
let entryButton = null;
let pointerStartedOutside = false;

function setActiveTab(tab) {
  for (const item of bottomNav.querySelectorAll(".nav-item")) {
    item.classList.toggle("active", item === tab);
  }
}

function openView(name, trigger) {
  const template = document.querySelector(`#view-${name}`);
  if (!template) return;

  const wasOpen = dialog.open;
  if (!wasOpen) {
    entryButton = trigger;
    setActiveTab(bottomNav.contains(trigger) ? trigger : homeTab);
  }

  detailTitle.textContent = titles[name];
  detailContent.replaceChildren(template.content.cloneNode(true));

  if (name === "booking") configureBooking();
  if (name === "confirm") fillSummary(detailContent.querySelector("[data-booking-summary]"), draft);

  if (!wasOpen) dialog.showModal();
  dialog.scrollTop = 0;
  closeButton.focus({ preventScroll: true });
}

function dateWindow() {
  const now = Date.now();
  return {
    min: japansDate.format(now + 86_400_000),
    max: japansDate.format(now + 60 * 86_400_000),
  };
}

function validBooking(booking) {
  return booking && courses.has(booking.course) &&
    times.includes(booking.slot) &&
    /^\d{4}-\d{2}-\d{2}$/.test(booking.day) &&
    Number.isFinite(Date.parse(`${booking.day}T12:00:00+09:00`));
}

function readSavedBooking() {
  try {
    const result = JSON.parse(localStorage.getItem(storageKey));
    return validBooking(result) ? result : null;
  } catch {
    return null;
  }
}

function fillSummary(list, booking) {
  const rows = [
    ["コース", courses.get(booking.course)],
    ["希望日", displayDate.format(new Date(`${booking.day}T12:00:00+09:00`))],
    ["開始時間", booking.slot],
  ];
  for (const [label, value] of rows) {
    const row = document.createElement("div");
    const term = document.createElement("dt");
    const description = document.createElement("dd");
    term.textContent = label;
    description.textContent = value;
    row.append(term, description);
    list.append(row);
  }
}

function showSavedBooking() {
  const booking = readSavedBooking();
  if (!booking) return;

  const card = detailContent.querySelector("[data-booking-current]");
  const heading = document.createElement("p");
  heading.textContent = "保存済みのデモ予約";
  heading.setAttribute("role", "status");

  const summary = document.createElement("dl");
  summary.className = "summary";
  fillSummary(summary, booking);

  const removeButton = document.createElement("button");
  removeButton.type = "button";
  removeButton.className = "text-button";
  removeButton.dataset.removeBooking = "";
  removeButton.textContent = "この予約を取り消す";
  card.append(heading, summary, removeButton);
  card.hidden = false;
}

function configureBooking() {
  showSavedBooking();

  const form = detailContent.querySelector("form");
  const { course, day, slot } = form.elements;
  const { min, max } = dateWindow();
  day.min = min;
  day.max = max;

  function updateSlots() {
    const canChoose = !!day.value && day.validity.valid;
    const placeholder = canChoose ? "開始時間を選ぶ" : "日付を選んでください";
    slot.replaceChildren(new Option(placeholder, ""));
    if (canChoose) {
      for (const time of times) slot.add(new Option(time, time));
    }
    slot.disabled = !canChoose;
  }

  if (draft) {
    course.value = draft.course;
    day.value = draft.day;
    updateSlots();
    slot.value = draft.slot;
  }

  day.addEventListener("input", updateSlots);
  form.addEventListener("submit", (event) => {
    event.preventDefault();
    if (!form.reportValidity()) return;

    const selection = { course: course.value, day: day.value, slot: slot.value };
    if (!validBooking(selection)) {
      form.querySelector(".form-status").textContent = "コース、日付、開始時間を確認してください。";
      return;
    }

    draft = selection;
    openView("confirm");
  });
}

document.addEventListener("click", (event) => {
  if (!(event.target instanceof Element)) return;

  const home = event.target.closest("[data-home]");
  if (home && !event.ctrlKey && !event.metaKey && !event.shiftKey && !event.altKey) {
    event.preventDefault();
    window.scrollTo({ top: 0, behavior: matchMedia("(prefers-reduced-motion: reduce)").matches ? "instant" : "smooth" });
    return;
  }

  const trigger = event.target.closest("[data-open]");
  if (trigger) {
    if (!dialog.open) draft = null;
    openView(trigger.dataset.open, trigger);
    return;
  }
  if (event.target.closest("[data-close]")) {
    dialog.close();
    return;
  }

  if (event.target.closest("[data-save-booking]")) {
    const { min, max } = dateWindow();
    const status = detailContent.querySelector(".form-status");
    if (!validBooking(draft) || draft.day < min || draft.day > max) {
      status.textContent = "希望日を選び直してください。";
      return;
    }
    try {
      localStorage.setItem(storageKey, JSON.stringify(draft));
    } catch {
      status.textContent = "このブラウザーでは予約内容を保存できませんでした。";
      return;
    }
    draft = null;
    openView("booking");
    detailContent.querySelector("[data-booking-current] p").textContent = "デモ予約を保存しました。";
    return;
  }

  if (event.target.closest("[data-remove-booking]")) {
    try {
      localStorage.removeItem(storageKey);
      const card = detailContent.querySelector("[data-booking-current]");
      card.hidden = true;
      card.replaceChildren();
      detailContent.querySelector(".booking-form .form-status").textContent = "デモ予約を取り消しました。";
      detailContent.querySelector("#course").focus();
    } catch {
      detailContent.querySelector(".form-status").textContent = "予約内容を取り消せませんでした。";
    }
  }
});

dialog.addEventListener("pointerdown", (event) => {
  pointerStartedOutside = event.target === dialog;
});

dialog.addEventListener("click", (event) => {
  if (event.target === dialog && pointerStartedOutside) dialog.close();
  pointerStartedOutside = false;
});

dialog.addEventListener("close", () => {
  setActiveTab(homeTab);
  entryButton?.focus({ preventScroll: true });
  entryButton = null;
  draft = null;
});

const track = document.querySelector("#hero-track");
const slides = [...track.querySelectorAll(".slide")];
const slideButtons = [...document.querySelectorAll("[data-slide]")];

function activeSlide() {
  return Math.max(0, Math.min(slides.length - 1, Math.round(track.scrollLeft / track.clientWidth)));
}

function updateCarousel() {
  const activeIndex = activeSlide();
  slideButtons.forEach((button, index) => {
    if (index === activeIndex) button.setAttribute("aria-current", "true");
    else button.removeAttribute("aria-current");

    slides[index].querySelector("button").tabIndex = index === activeIndex ? 0 : -1;
  });
}

function showSlide(index) {
  if (index < 0 || index >= slides.length) return;
  track.scrollTo({
    left: track.clientWidth * index,
    behavior: matchMedia("(prefers-reduced-motion: reduce)").matches ? "instant" : "smooth",
  });
}

for (const button of slideButtons) {
  button.addEventListener("click", () => showSlide(Number(button.dataset.slide)));
}
track.addEventListener("scroll", updateCarousel, { passive: true });
track.addEventListener("keydown", (event) => {
  if (event.key !== "ArrowLeft" && event.key !== "ArrowRight") return;
  event.preventDefault();
  showSlide(activeSlide() + (event.key === "ArrowLeft" ? -1 : 1));
});
updateCarousel();
