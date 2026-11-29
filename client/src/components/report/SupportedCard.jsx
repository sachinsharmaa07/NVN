import { useEffect } from "react";
import { Link } from "react-router";
import { clearDraft } from "@/components/report/reportDraft";
import { SuccessStamp } from "@/components/system/illustrations";
import { TicketId } from "@/components/system/TicketId";
import { Button } from "@/components/ui/button";
import { t } from "@/i18n/t";

/** After supporting an existing issue (M5-DUP): no new ticket, the draft is done with. */
export function SupportedCard({ ticketId }) {
  useEffect(() => clearDraft(), []);
  return (
    <section
      aria-labelledby="supported-title"
      className="flex flex-col items-center gap-4 rounded-card border bg-card p-8 text-center fade-in"
    >
      <SuccessStamp />
      <h2 id="supported-title" className="text-h2" tabIndex={-1}>
        {t("report.supported.title")}
      </h2>
      <TicketId id={ticketId} />
      <p className="max-w-[45ch] text-muted-foreground">
        {t("report.supported.body", { ticket: ticketId })}
      </p>
      <div className="flex flex-wrap justify-center gap-3">
        <Button asChild>
          <Link to="/">{t("report.supported.home")}</Link>
        </Button>
        <Button asChild variant="secondary">
          <Link to="/report" reloadDocument>
            {t("report.supported.again")}
          </Link>
        </Button>
      </div>
    </section>
  );
}
