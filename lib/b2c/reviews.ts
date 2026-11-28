"use client";

import { useSyncExternalStore } from "react";

// Written customer reviews of a car model (journey BR-16: shown on the vehicle screen when they exist). Customers write them after a
// completed rental; until reviews are stored on a server they live in this browser, next to a few illustrative ones.

/** What a customer rates a rental on, each 1–5 stars. The first four are about the car, the last about the office. */
export const REVIEW_CRITERIA = [
  { key: "accuracy", en: "Accuracy of the car's information", ar: "صحة ودقة معلومات السيارة" },
  { key: "cleanliness", en: "Cleanliness", ar: "نظافة السيارة" },
  { key: "smell", en: "Smell", ar: "رائحة السيارة" },
  { key: "ac", en: "Air conditioning", ar: "التكييف" },
  { key: "response", en: "Office responsiveness", ar: "سرعة تجاوب المكتب" },
] as const;
export type ReviewCriterion = (typeof REVIEW_CRITERIA)[number]["key"];
export type ReviewScores = Record<ReviewCriterion, number>;

/** The overall stars of a set of criteria scores: their average, to the nearest half-star's whole (1–5). */
export const averageScore = (scores: Partial<Record<string, number>>) => {
  const v = Object.values(scores).filter((n): n is number => typeof n === "number" && n > 0);
  return v.length ? Math.round(v.reduce((a, b) => a + b, 0) / v.length) : 0;
};

export type Review = {
  id: string;
  /** The model key (lib/b2c/data modelKey), e.g. "toyota-camry". */
  key: string;
  /** The overall stars: the average of `criteria` when there are any. */
  rating: number;
  /** Per-criterion stars (reviews written before the criteria existed have none). */
  criteria?: ReviewScores;
  text: string;
  /** First name only. */
  author: string;
  /** YYYY-MM-DD */
  date: string;
  /** The rental it was written for (a customer reviews a rental once). */
  contractId?: string;
};

const daysAgo = (n: number) => {
  const d = new Date();
  d.setDate(d.getDate() - n);
  return d.toISOString().slice(0, 10);
};

/** Illustrative reviews for some models; a model without any shows no reviews section at all. */
const SAMPLE_REVIEWS: Review[] = [
  // Toyota Camry
  { id: "S-1", key: "toyota-camry", rating: 5, author: "فهد", date: daysAgo(9), text: "سيارة نظيفة جداً وتسليم سريع، والمكتب كان متعاون في الاستلام." },
  { id: "S-2", key: "toyota-camry", rating: 4, author: "Sara", date: daysAgo(31), text: "Comfortable on the highway and good on fuel. The cabin had a faint smell but nothing serious." },
  { id: "S-3", key: "toyota-camry", rating: 5, author: "عبدالله", date: daysAgo(44), text: "رحلة الرياض جدة كانت مريحة جداً، والمكيف ممتاز والسيارة ثابتة على الطريق." },
  { id: "S-4", key: "toyota-camry", rating: 5, author: "Khalid", date: daysAgo(58), text: "Exactly as listed, clean inside and out. The branch handed it over in ten minutes." },
  { id: "S-5", key: "toyota-camry", rating: 4, author: "ريم", date: daysAgo(73), text: "جيدة جداً للعائلة الصغيرة، وكان الوقود نصف خزان عند الاستلام كما هو موضح." },
  { id: "S-6", key: "toyota-camry", rating: 5, author: "Yousef", date: daysAgo(96), text: "Smooth, quiet and economical. I would rent it again for the same trip." },
  // Hyundai Elantra
  { id: "S-7", key: "hyundai-elantra", rating: 5, author: "محمد", date: daysAgo(16), text: "اقتصادية في البنزين ومناسبة للتنقل داخل المدينة، والسعر كان واضح من البداية." },
  { id: "S-8", key: "hyundai-elantra", rating: 4, author: "Omar", date: daysAgo(48), text: "Smooth pick-up, car matched the photos." },
  { id: "S-9", key: "hyundai-elantra", rating: 5, author: "هند", date: daysAgo(61), text: "صغيرة وسهلة في الركن، مناسبة جداً للمشاوير اليومية." },
  { id: "S-10", key: "hyundai-elantra", rating: 4, author: "Faisal", date: daysAgo(79), text: "Good value for the price. The tires were in good shape and the fuel was full." },
  { id: "S-11", key: "hyundai-elantra", rating: 5, author: "ماجد", date: daysAgo(102), text: "تسليم في الموعد وبدون أي تأخير، وكل شيء مطابق للعقد." },
  // Kia Sportage
  { id: "S-12", key: "kia-sportage", rating: 5, author: "نورة", date: daysAgo(22), text: "مريحة للعائلة ومساحة الصندوق ممتازة، أنصح بها للسفر." },
  { id: "S-13", key: "kia-sportage", rating: 5, author: "Laila", date: daysAgo(35), text: "Plenty of room for the kids and the luggage. Drove well on the mountain road to Abha." },
  { id: "S-14", key: "kia-sportage", rating: 4, author: "سلطان", date: daysAgo(52), text: "قوية ومريحة، والكاميرا الخلفية ساعدتني كثيراً في الركن." },
  { id: "S-15", key: "kia-sportage", rating: 5, author: "Nasser", date: daysAgo(67), text: "Spotless and well maintained. The office was easy to deal with." },
  { id: "S-16", key: "kia-sportage", rating: 4, author: "أمل", date: daysAgo(88), text: "الدفع الرباعي مناسب جداً للطرق الطويلة، والاستهلاك معقول." },
];

const KEY = "mk-b2c-reviews";
const EVENT = "mk-b2c-reviews-change";
const EMPTY: Review[] = [];

let cachedRaw: string | null | undefined;
let cachedValue: Review[] = EMPTY;

function read(): Review[] {
  try {
    const raw = window.localStorage.getItem(KEY);
    if (raw === cachedRaw) return cachedValue;
    cachedRaw = raw;
    cachedValue = raw ? (JSON.parse(raw) as Review[]) : EMPTY;
    return cachedValue;
  } catch {
    return EMPTY;
  }
}

function subscribe(cb: () => void) {
  window.addEventListener(EVENT, cb);
  window.addEventListener("storage", cb);
  return () => {
    window.removeEventListener(EVENT, cb);
    window.removeEventListener("storage", cb);
  };
}

export function addReview(r: Omit<Review, "id" | "date">) {
  const entry: Review = { ...r, id: `R-${Date.now()}`, date: new Date().toISOString().slice(0, 10) };
  try {
    window.localStorage.setItem(KEY, JSON.stringify([entry, ...read()].slice(0, 100)));
  } catch {
    /* private mode: not persisted */
  }
  window.dispatchEvent(new Event(EVENT));
}

/** Stores a review with a fixed id and date (demo data); does nothing when that id is already stored. */
export function seedReview(r: Review) {
  if (read().some((x) => x.id === r.id)) return;
  try {
    window.localStorage.setItem(KEY, JSON.stringify([r, ...read()]));
  } catch {
    /* private mode: not persisted */
  }
  window.dispatchEvent(new Event(EVENT));
}

/** Edits a review the customer wrote (its rating and text); its date stays. */
export function updateReview(id: string, patch: Pick<Review, "rating" | "text" | "criteria">) {
  try {
    window.localStorage.setItem(KEY, JSON.stringify(read().map((r) => (r.id === id ? { ...r, ...patch } : r))));
  } catch {
    /* private mode: not persisted */
  }
  window.dispatchEvent(new Event(EVENT));
}

/** Removes a review the customer wrote (the rental can then be reviewed again). */
export function deleteReview(id: string) {
  try {
    window.localStorage.setItem(KEY, JSON.stringify(read().filter((r) => r.id !== id)));
  } catch {
    /* private mode: not persisted */
  }
  window.dispatchEvent(new Event(EVENT));
}

/** The reviews written by this browser's customer, newest first. */
export function useMyReviews() {
  return useSyncExternalStore(subscribe, read, () => EMPTY);
}

/** All reviews of one model (the customer's own and the illustrative ones), newest first. */
export function useModelReviews(key: string) {
  const mine = useMyReviews();
  return [...mine, ...SAMPLE_REVIEWS].filter((r) => r.key === key).sort((a, b) => b.date.localeCompare(a.date));
}
