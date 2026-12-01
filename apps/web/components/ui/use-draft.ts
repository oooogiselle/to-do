"use client";

import { useState } from "react";

/**
 * A local draft of a stored value (an input that saves on blur): edits stay until the stored
 * value itself changes, which resyncs the draft during render instead of through an effect.
 */
export function useDraft<T>(value: T) {
  const [draft, setDraft] = useState(value);
  const [prev, setPrev] = useState(value);
  if (value !== prev) {
    setPrev(value);
    setDraft(value);
  }
  return [draft, setDraft] as const;
}