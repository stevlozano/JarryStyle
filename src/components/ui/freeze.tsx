"use client";

import { memo } from "react";

/** Mientras `when` sea true deja lo último que mostró: así un modal no se vacía a mitad de su cierre. */
export const Freeze = memo(
  function Freeze({ children }: { when: boolean; children: React.ReactNode }) { return <>{children}</>; },
  (_prev, next) => next.when,
);
