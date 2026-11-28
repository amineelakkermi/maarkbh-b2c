"use client";

import { useState } from "react";
import { Star } from "lucide-react";
import { Button, Modal, ModalFooter } from "@/components/ui";
import { modelKey } from "@/lib/b2c/data";
import { addReview, averageScore, deleteReview, REVIEW_CRITERIA, updateReview, type Review, type ReviewScores } from "@/lib/b2c/reviews";

const T = (en: string, ar: string, isAr: boolean) => (isAr ? ar : en);

/** Writes the customer's review of a finished rental, or edits the one they already wrote (`existing`). */
export function ReviewModal({
  open,
  onClose,
  ar,
  car,
  contractId,
  author,
  existing,
}: {
  open: boolean;
  onClose: () => void;
  ar: boolean;
  car: string;
  contractId: string;
  author: string;
  existing?: Review;
}) {
  const editing = Boolean(existing);
  return (
    <Modal
      open={open}
      onClose={onClose}
      variant="centered"
      size="md"
      title={editing ? T("Edit your review", "تعديل التقييم", ar) : T("Write a review", "اكتب رأيك", ar)}
    >
      {/* Remounted on every open so the fields start from the saved review (or empty). */}
      <ReviewForm key={`${contractId}-${open}`} ar={ar} car={car} contractId={contractId} author={author} existing={existing} onClose={onClose} />
    </Modal>
  );
}

function ReviewForm({
  ar,
  car,
  contractId,
  author,
  existing,
  onClose,
}: {
  ar: boolean;
  car: string;
  contractId: string;
  author: string;
  existing?: Review;
  onClose: () => void;
}) {
  const [scores, setScores] = useState<Partial<ReviewScores>>(existing?.criteria ?? {});
  const [text, setText] = useState(existing?.text ?? "");
  const complete = REVIEW_CRITERIA.every((c) => (scores[c.key] ?? 0) > 0);
  // -mt-3: the modal body adds its own top padding under the title row; the car line is the title's subtitle, so it sits closer.
  return (
    <div dir={ar ? "rtl" : "ltr"} className="-mt-3 flex flex-col gap-4">
      <p className="mk-body-sm m-0 border-b border-mk-ink-200 pb-4 text-mk-ink-600">
        {car} · <span dir="ltr">{contractId}</span>
      </p>
      <ul className="m-0 flex list-none flex-col divide-y divide-mk-ink-200 border-b border-mk-ink-200 p-0">
        {REVIEW_CRITERIA.map((c) => (
          <li key={c.key} className="flex flex-wrap items-center justify-between gap-x-4 gap-y-1 py-3 first:pt-0">
            <span className="mk-body-sm text-mk-ink-900">{T(c.en, c.ar, ar)}</span>
            <div className="flex items-center gap-1" role="radiogroup" aria-label={T(c.en, c.ar, ar)}>
              {[1, 2, 3, 4, 5].map((i) => (
                <button
                  key={i}
                  type="button"
                  role="radio"
                  aria-checked={scores[c.key] === i}
                  aria-label={`${i}`}
                  onClick={() => setScores((p) => ({ ...p, [c.key]: i }))}
                  className="cursor-pointer border-0 bg-transparent p-0.5"
                >
                  <Star size={24} className={i <= (scores[c.key] ?? 0) ? "fill-mk-warning text-mk-warning" : "text-mk-ink-300"} aria-hidden="true" />
                </button>
              ))}
            </div>
          </li>
        ))}
      </ul>
      <textarea
        value={text}
        onChange={(e) => setText(e.target.value)}
        rows={3}
        maxLength={500}
        placeholder={T("Anything to add? (optional)", "هل لديك ما تضيفه؟ (اختياري)", ar)}
        className="mk-body-sm w-full resize-none rounded-md border border-mk-ink-200 bg-mk-ink-50 p-3 text-mk-ink-900 outline-none focus:border-mk-blue-500"
      />
      <ModalFooter>
        <Button variant="outline" className="flex-1 justify-center" onClick={onClose}>
          {T("Cancel", "إلغاء", ar)}
        </Button>
        <Button
          className="flex-1 justify-center"
          disabled={!complete}
          onClick={() => {
            const criteria = scores as ReviewScores;
            const rating = averageScore(criteria);
            if (existing) updateReview(existing.id, { rating, criteria, text: text.trim() });
            else addReview({ key: modelKey({ nameEn: car.replace(/\s+\d{4}$/, "") }), rating, criteria, text: text.trim(), author, contractId });
            onClose();
          }}
        >
          {existing ? T("Save changes", "حفظ التعديلات", ar) : T("Publish review", "نشر الرأي", ar)}
        </Button>
      </ModalFooter>
    </div>
  );
}

/** Asks before deleting the customer's review of a rental. */
export function DeleteReviewDialog({ open, onClose, ar, review }: { open: boolean; onClose: () => void; ar: boolean; review?: Review }) {
  return (
    <Modal open={open && Boolean(review)} onClose={onClose} variant="centered" size="sm" title={T("Delete your review?", "حذف التقييم؟", ar)}>
      <div dir={ar ? "rtl" : "ltr"} className="flex flex-col gap-4">
        <p className="mk-body-sm text-mk-ink-600">
          {T("Your rating and comment will be removed from the car's page. You can write a new review afterwards.", "سيُحذف تقييمك وتعليقك من صفحة السيارة، ويمكنك كتابة تقييم جديد بعد ذلك.", ar)}
        </p>
        <ModalFooter>
          <Button variant="outline" className="flex-1 justify-center" onClick={onClose}>
            {T("Cancel", "إلغاء", ar)}
          </Button>
          <Button
            variant="danger"
            className="flex-1 justify-center"
            onClick={() => {
              if (review) deleteReview(review.id);
              onClose();
            }}
          >
            {T("Delete", "حذف", ar)}
          </Button>
        </ModalFooter>
      </div>
    </Modal>
  );
}
