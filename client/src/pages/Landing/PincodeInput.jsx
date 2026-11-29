import { useCanReport } from "@/hooks/useCan";
import { useEffect, useId, useRef, useState } from "react";
import { useNavigate } from "react-router";
import { PincodeField } from "@/components/report/PincodeField";
import { PincodeResult } from "@/components/report/PincodeResult";
import { Button } from "@/components/ui/button";
import { useLookupPincode } from "@/hooks/useLookupPincode";
import { isValidPincode, pincodeError } from "@/pages/Landing/pincode";
import { t } from "@/i18n/t";
import { cn } from "@/lib/utils";

/**
 * The landing page's pincode form. Six valid digits look the area up (public API, no sign-in):
 * a served pincode shows its place and turns the button into "Report in {pincode}"; one we don't
 * cover shows the waitlist instead, and the button goes away.
 */
export function PincodeInput({ className, onServedChange, initialValue = "" }) {
  const navigate = useNavigate();
  const canReport = useCanReport();
  const formId = useId();
  const inputRef = useRef(null);
  const [value, setValue] = useState(initialValue);
  const [error, setError] = useState("");
  const lookup = useLookupPincode(value);
  const complete = isValidPincode(value);
  const served = complete && lookup.data?.served === true;
  const notCovered =
    complete && (lookup.error?.code === "PINCODE_NOT_FOUND" || lookup.data?.served === false);

  // Home shows the open issues and map for a served pincode (M4-PUB); null when there is none.
  const servedPin = served ? value : null;
  // Only when the served pincode changes: the parent's callback is often new on every render, and calling it
  // then cleared Home's tapped issue straight away (the track view never opened).
  const latest = useRef(onServedChange);
  useEffect(() => {
    latest.current = onServedChange;
  });
  useEffect(() => {
    latest.current?.(servedPin);
  }, [servedPin]);

  function handleChange(next) {
    setValue(next);
    // Validate on blur first; once an error is showing, re-check on every change so it clears.
    if (error) setError(pincodeError(next));
  }

  function handleSubmit(event) {
    event.preventDefault();
    const message = pincodeError(value);
    if (message) {
      setError(message);
      inputRef.current?.focus();
      return;
    }
    if (served) navigate(`/report?pincode=${value}`);
  }

  // The result sits outside the <form> because the waitlist inside it is a form of its own (forms
  // can't nest); the submit button joins this form through its `form` attribute.
  return (
    <div className={cn("flex flex-col gap-4", className)}>
      <form id={formId} noValidate onSubmit={handleSubmit}>
        <PincodeField
          value={value}
          onChange={handleChange}
          // Tabbing past an empty field is not a mistake, so only check what was typed.
          onBlur={() => value && setError(pincodeError(value))}
          error={error}
          inputRef={inputRef}
        />
      </form>
      {complete && <PincodeResult pin={value} lookup={lookup} />}
      {/* "Report in {pin}" only for those who can report; the lookup above still shows the area. */}
      {!notCovered && !(served && !canReport) && (
        <Button
          type="submit"
          form={formId}
          variant={served ? "report" : "secondary"}
          className="w-full sm:w-fit"
        >
          {served ? t("landing.pincode.reportIn", { pincode: value }) : t("landing.pincode.submit")}
        </Button>
      )}
    </div>
  );
}
