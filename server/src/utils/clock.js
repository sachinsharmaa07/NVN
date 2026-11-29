// One place to read the time, so tests can freeze it (vi.useFakeTimers({ toFake: ["Date"] })).
export const clock = { now: () => new Date() };

const IST_DAY = new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Kolkata" });
/** "2026-11-29": the calendar day in India for a date (daily caps reset at IST midnight). */
export const istDate = (date) => IST_DAY.format(date);
