import { useRef, useState, type FormEvent } from "react";

export function InquiryForm() {
  const submitting = useRef(false);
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
      const response = await fetch("/api/enquiries", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          email: String(input.get("email") ?? ""),
          message: String(input.get("message") ?? ""),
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
      <label className="catalog-field">
        What are you working on?
        <textarea name="message" rows={5} minLength={10} maxLength={3000} required />
      </label>
      <div hidden><input name="website" tabIndex={-1} autoComplete="off" /></div>
      <button className="button primary" type="submit" disabled={state === "sending"}>
        {state === "sending" ? "Sending…" : "Send inquiry"}
      </button>
      {error && <p role="alert">{error}</p>}
      {state === "received" && <p role="status">Your inquiry was received.</p>}
    </form>
  );
}
