import { useEffect, useId, useRef, useState, type FormEvent } from "react";
import styles from "./portal-workspace.module.css";

export function MeetingRequest({ onRequest }: { onRequest?: (message: string, key: string) => Promise<void> }) {
  const titleId = useId();
  const [zone, setZone] = useState("");
  const [pending, setPending] = useState(false);
  const [error, setError] = useState("");
  const [sent, setSent] = useState("");
  const attempt = useRef<{ message: string; key: string } | null>(null);
  useEffect(() => {
    setZone(Intl.DateTimeFormat().resolvedOptions().timeZone || "UTC");
  }, []);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (pending) return;
    const fields = new FormData(event.currentTarget);
    const local = fields.get("date") + "T" + fields.get("time");
    const start = new Date(local);
    setError("");
    if (Number.isNaN(start.getTime()) || start <= new Date()) {
      setError("Choose a date and time in the future.");
      return;
    }
    const normalized = [start.getFullYear(), String(start.getMonth() + 1).padStart(2, "0"), String(start.getDate()).padStart(2, "0")].join("-")
      + "T" + [start.getHours(), start.getMinutes()].map((value) => String(value).padStart(2, "0")).join(":");
    if (local !== normalized) {
      setError("That local time does not exist due to a clock change. Choose another time.");
      return;
    }
    const when = new Intl.DateTimeFormat(undefined, { dateStyle: "long", timeStyle: "short", timeZone: zone }).format(start);
    const note = String(fields.get("note") ?? "").trim();
    const message = "Meeting request: " + when + " (" + zone + ", " + start.toISOString().slice(0, 16).replace("T", " ") + " UTC)."
      + (note ? "\n\n" + note : "");
    const current = attempt.current?.message === message ? attempt.current : { message, key: crypto.randomUUID() };
    attempt.current = current;
    setPending(true);
    try {
      await onRequest?.(message, current.key);
      attempt.current = null;
      setSent(when + " (" + zone + ")");
    } catch {
      setError("The meeting request could not be confirmed as sent. Please try again.");
    } finally {
      setPending(false);
    }
  }

  return <section className={styles.meeting} aria-labelledby={titleId}>
    <h3 id={titleId}>Meet with Dofida</h3>
    {sent && <p role="status">{onRequest ? "Requested for " : "Example request for "}{sent}.{onRequest && " Awaiting studio confirmation."}</p>}
    {!sent && <form onSubmit={submit}>
      <p>Choose your preferred date and time for the studio to review.</p>
      <div className={styles.meetingFields}>
        <label className="catalog-field">Date<input name="date" type="date" required /></label>
        <label className="catalog-field">Time<input name="time" type="time" required /></label>
      </div>
      <p>Time zone: {zone}</p>
      <label className="catalog-field">What would you like to discuss? (optional)<textarea name="note" maxLength={1000} rows={3} /></label>
      {error && <p role="alert">{error}</p>}
      <div className={styles.choices}>
        <button type="submit" className={styles.meetingSubmit} disabled={pending || !zone}>{pending ? "Sending…" : "Send meeting request"}</button>
      </div>
    </form>}
  </section>;
}
