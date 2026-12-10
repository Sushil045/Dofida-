import { useRef, useState, type FormEvent } from "react";

// sample: a free-sample request, tagged so the studio can tell it apart from a project enquiry.
export function InquiryForm({ brief, sample = false }: { brief?: string; sample?: boolean } = {}) {
  const submitting = useRef(false);
  const attempt = useRef<{ email: string; message: string; key: string } | undefined>(undefined);
  const [state, setState] = useState<"idle" | "sending" | "received">("idle");
  const [error, setError] = useState("");

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (submitting.current) return;
    const form = event.currentTarget;
    const input = new FormData(form);
    submitting.current = true;
    setState("sending");
    setError("");
    try {
      const email = String(input.get("email") ?? "").trim().toLowerCase();
      const text = (brief ?? String(input.get("message") ?? "")).trim();
      const message = sample ? `Free sample request\n\n${text}` : text;
      if (attempt.current?.email !== email || attempt.current?.message !== message) {
        attempt.current = { email, message, key: crypto.randomUUID() };
      }
      const response = await fetch("/api/enquiries", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          email,
          ...(brief === undefined ? { message } : { brief: message }),
          requestId: attempt.current.key,
          website: String(input.get("website") ?? ""),
        }),
      });
      const result = await response.json();
      if (!response.ok || result.accepted !== true) {
        setError(typeof result.error === "string" ? result.error : "We couldn’t confirm that your inquiry was received.");
        setState("idle");
        return;
      }
      form.reset();
      setState("received");
    } catch {
      setError("We couldn’t confirm that your inquiry was received. Please try again later.");
      setState("idle");
    } finally {
      submitting.current = false;
    }
  }

  return (
    <form className="inquiry-form" aria-label="Project inquiry" method="post" action="/api/enquiries" onSubmit={submit}>
      <label className="catalog-field">
        Email
        <input name="email" type="email" autoComplete="email" maxLength={254} required />
      </label>
      {!brief && <label className="catalog-field">
        {sample ? "Your product and where it sells (a link helps)" : "What are you working on?"}
        <textarea name="message" rows={5} minLength={10} maxLength={3000} required />
      </label>}
      <div hidden><input name="website" tabIndex={-1} autoComplete="off" /></div>
      <button className="button primary" type="submit" disabled={state !== "idle"}>
        {state === "sending" ? "Sending…" : brief ? "Send project brief" : sample ? "Request my free sample" : "Send inquiry"}
      </button>
      {error && <p role="alert">{error}</p>}
      {state === "received" && <p role="status">{sample ? "Your sample request was received. We’ll reply by email." : "Your inquiry was received."}</p>}
    </form>
  );
}
