"use client";

import { Star } from "lucide-react";
import { useState } from "react";
import { buttonClass, inputClass } from "@/components/ui";

/** Five tappable stars and an optional comment, posted to the given server action. */
export function StarRating({ lessonId, action }: { lessonId: string; action: (formData: FormData) => Promise<void> }) {
  const [rating, setRating] = useState(0);
  const [hover, setHover] = useState(0);
  const shown = hover || rating;
  return (
    <form action={action} className="flex flex-col gap-3 sm:flex-row sm:items-center">
      <input type="hidden" name="lessonId" value={lessonId} />
      <input type="hidden" name="rating" value={rating} />
      <div className="flex" role="radiogroup" aria-label="Rating" onMouseLeave={() => setHover(0)}>
        {[1, 2, 3, 4, 5].map((n) => (
          <button
            key={n}
            type="button"
            role="radio"
            aria-checked={rating === n}
            aria-label={`${n} star${n > 1 ? "s" : ""}`}
            onClick={() => setRating(n)}
            onMouseEnter={() => setHover(n)}
            className="p-1"
          >
            <Star className={`size-7 transition ${n <= shown ? "fill-amber-400 text-amber-400" : "text-stone-300"}`} aria-hidden />
          </button>
        ))}
      </div>
      <input name="comment" placeholder="Anything to tell us? (optional)" className={`${inputClass} sm:flex-1`} />
      <button className={buttonClass} disabled={rating === 0}>
        Send
      </button>
    </form>
  );
}
