"use client";
import { useEffect } from "react";
import { markRemindersRead } from "../actions";

export function MarkRemindersRead({ when }: { when: boolean }) {
  useEffect(() => {
    if (when) void markRemindersRead();
  }, [when]);
  return null;
}
