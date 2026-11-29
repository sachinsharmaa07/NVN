import { useReducedMotion } from "motion/react";
import * as m from "motion/react-m";
import { SuccessStamp } from "@/components/system/illustrations";
import { t } from "@/i18n/t";

// One of the four bold moments (spec §1.3): the stamp lands once with a bounce. Reduced motion: it is just there.
const BURST = { type: "spring", visualDuration: 0.4, bounce: 0.45 };

/** Shown on the ticket right after its reporter confirms the fix. */
export function FixedMoment() {
  const reduced = useReducedMotion();
  return (
    <section
      role="status"
      className="flex flex-col items-center gap-2 rounded-card bg-tile-rose p-6 text-center text-tile-rose-foreground"
    >
      <m.div
        initial={reduced ? false : { scale: 0.4, opacity: 0, rotate: -12 }}
        animate={{ scale: 1, opacity: 1, rotate: 0 }}
        transition={BURST}
      >
        <SuccessStamp className="h-auto w-32" />
      </m.div>
      <p className="text-h3">{t("issues.fixed.title")}</p>
      <p className="text-sm">{t("issues.fixed.body")}</p>
    </section>
  );
}
