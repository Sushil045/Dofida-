"use client";

import { useEffect, useState, type FormEvent, type ReactNode } from "react";
import { LiveWorkspace } from "./LiveWorkspace";

type Status =
  | { signedIn: false }
  | {
      signedIn: true;
      role: string;
      recovery: boolean;
      mfaRequired: boolean;
      canEnroll: boolean;
      factors: string[];
    };
type Mode = "track" | "sign-in" | "sign-up" | "recover";
type Challenge = { factorId: string; challengeId: string };
type Setup = { id: string; setupKey: string };

function csrf() {
  const name =
    (location.protocol === "https:" ? "__Host-" : "") + "dofida_csrf=";
  return (
    document.cookie
      .split("; ")
      .find((cookie) => cookie.startsWith(name))
      ?.slice(name.length) ?? ""
  );
}

async function request<T>(
  path: string,
  body?: Record<string, unknown>,
  method: "POST" | "PATCH" = "POST",
  idempotencyKey?: string,
): Promise<T> {
  const response = await fetch(path, {
    cache: "no-store",
    ...(body !== undefined && {
      method,
      headers: {
        "content-type": "application/json",
        "x-dofida-request": "1",
        "x-csrf-token": csrf(),
        ...(idempotencyKey ? { "idempotency-key": idempotencyKey } : {}),
      },
      body: JSON.stringify(body),
    }),
  });
  const result = await response.json();
  if (!response.ok) {
    if (result.error?.code === "AUTH_REQUIRED")
      throw new Error(
        "The credentials, code or session could not be verified.",
      );
    if (response.status === 429)
      throw new Error("Too many attempts. Try again later.");
    if (response.status >= 500)
      throw new Error("Sign-in is temporarily unavailable. Try again shortly.");
    throw new Error(
      result.error?.message ?? "The request could not be completed.",
    );
  }
  return result.data as T;
}

const session = <T,>(action: string, body?: Record<string, string>) =>
  request<T>("/api/session/" + action, body);
const modeLabels = {
  track: "Track your project",
  "sign-in": "Sign in",
  "sign-up": "Create an account",
  recover: "Reset your password",
};

export function LiveAuth({ invalidLink, headingLevel = 1, trackingFirst = false, configured = true }: { invalidLink: boolean; headingLevel?: 1 | 2; trackingFirst?: boolean; configured?: boolean }) {
  const Heading = headingLevel === 2 ? "h2" : "h1";
  const [status, setStatus] = useState<Status | undefined>(configured ? undefined : { signedIn: false });
  const [mode, setMode] = useState<Mode>(trackingFirst ? "track" : "sign-in");
  const [error, setError] = useState("");
  const [message, setMessage] = useState(
    invalidLink
      ? "This link could not be verified. Open a new link in the browser where you requested it."
      : "",
  );
  const [pending, setPending] = useState(false);
  const [passwordVisible, setPasswordVisible] = useState(false);
  const [trackingDigits, setTrackingDigits] = useState("");
  const [stepUp, setStepUp] = useState(false);
  const [setup, setSetup] = useState<Setup>();
  const [challenge, setChallenge] = useState<Challenge>();

  const load = async () => setStatus(await session<Status>("status"));
  useEffect(() => {
    if (!configured) return;
    try {
      const current = new URL(window.location.href);
      const projectId = current.searchParams.get("project");
      const view = current.searchParams.get("view");
      const version = current.searchParams.get("version");
      const uuid = /^[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}$/i;
      if (projectId && uuid.test(projectId)) {
        const target = new URLSearchParams({ project: projectId });
        if (view === "review" || view === "payment" || view === "files") target.set("view", view);
        if (view === "review" && version && uuid.test(version)) target.set("version", version);
        sessionStorage.setItem("dofida.portal.destination", target.toString());
      } else if (current.searchParams.get("auth") === "link-used") {
        const destination = sessionStorage.getItem("dofida.portal.destination");
        sessionStorage.removeItem("dofida.portal.destination");
        window.history.replaceState(null, "", "/live" + (destination ? "?" + destination : ""));
      }
    } catch {
      // Sign-in remains available when the browser blocks storage.
    }
    let active = true;
    session<Status>("status")
      .then((value) => {
        if (active) {
          if (value.signedIn) {
            try { sessionStorage.removeItem("dofida.portal.destination"); } catch {}
          }
          setStatus(value);
        }
      })
      .catch(() => {
        if (active) setError("Sign-in is temporarily unavailable.");
      });
    return () => {
      active = false;
    };
  }, [configured]);

  async function perform(action: () => Promise<void>) {
    setPending(true);
    setError("");
    setMessage("");
    try {
      await action();
    } catch (cause) {
      setError(
        cause instanceof Error
          ? cause.message
          : "The request could not be completed.",
      );
    } finally {
      setPending(false);
    }
  }

  function submit(action: (fields: FormData) => Promise<void>) {
    return (event: FormEvent<HTMLFormElement>) => {
      event.preventDefault();
      const form = event.currentTarget;
      const fields = new FormData(form);
      form.reset();
      void perform(() => action(fields));
    };
  }

  function change(next: Mode) {
    setMode(next);
    setError("");
    setMessage("");
  }

  async function startChallenge(factorId: string) {
    const result = await session<{ challengeId: string }>("challenge", {
      factorId,
    });
    setChallenge({ factorId, challengeId: result.challengeId });
  }

  const signOut = () =>
    perform(async () => {
      setStatus(await session<Status>("sign-out", {}));
      setStepUp(false);
      setChallenge(undefined);
      setSetup(undefined);
      change(trackingFirst ? "track" : "sign-in");
    });

  let title: ReactNode = "Dofida Live";
  let content: ReactNode;
  if (!status) {
    content = error ? (
      <button
        className="button"
        disabled={pending}
        onClick={() => void perform(load)}
      >
        Try again
      </button>
    ) : (
      <p role="status">Checking your session…</p>
    );
  } else if (!status.signedIn && mode === "track") {
    title = <>Track your <em>project.</em></>;
    content = !configured ? <>
      <p className="portal-preview-note">Project sign-in is unavailable in this preview.</p>
      <p className="portal-lede">Your tracking ID arrives by email when your project starts.</p>
    </> : <>
      <p className="portal-lede">Use the tracking ID from your project email and your account password.</p>
      <form className="inquiry-form" onSubmit={submit(async (fields) => {
        if (!configured) throw new Error("Project sign-in is unavailable in this preview.");
        const trackingId = "DF-" + trackingDigits;
        if (!/^DF-[1-9][0-9]{0,18}$/.test(trackingId)) throw new Error("Enter the number from your tracking ID, like 1234.");
        const { projectId } = await session<{ projectId: string }>("tracking-sign-in", {
          trackingId, password: String(fields.get("password") ?? ""),
        });
        window.history.replaceState(null, "", "/live?project=" + encodeURIComponent(projectId));
        await load();
      })}>
        <div className="catalog-field"><label htmlFor="portal-tracking">Tracking ID</label>
          <span className="portal-tracking" data-valid={/^[1-9][0-9]{0,18}$/.test(trackingDigits) || undefined}>
            <span aria-hidden="true">DF-</span>
            <input id="portal-tracking" name="trackingNumber" value={trackingDigits} placeholder="1234" inputMode="numeric"
              autoComplete="username" spellCheck={false} maxLength={22} required aria-describedby="portal-tracking-help"
              onChange={event => setTrackingDigits(event.target.value.toUpperCase().replace(/^\s*DF-?/, "").replace(/\D/g, "").slice(0, 19))} />
            <span className="portal-tracking-check" aria-hidden="true"><svg viewBox="0 0 16 16" width="11" height="11"><path d="M3.5 8.5l3 3 6-7" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" /></svg></span>
          </span>
          <details className="portal-help" id="portal-tracking-help">
            <summary>Where’s my tracking ID?</summary>
            <p>It’s in your project email from Dofida and starts with DF-. Type or paste it here.</p>
          </details>
        </div>
        <div className="catalog-field"><label htmlFor="portal-password">Password</label>
          <span className="portal-password">
            <input id="portal-password" name="password" type={passwordVisible ? "text" : "password"} autoComplete="current-password" maxLength={256} required />
            <button type="button" aria-controls="portal-password" aria-label={passwordVisible ? "Hide password" : "Show password"} onClick={() => setPasswordVisible(!passwordVisible)}>
              {passwordVisible ? "Hide" : "Show"}
            </button>
          </span>
        </div>
        <button className="button primary" disabled={pending}>{pending ? "Opening project…" : "Track project"} <svg className="portal-action-arrow" aria-hidden="true" viewBox="0 0 16 16" width="16" height="16"><path d="M3 8h9M8.5 4l4 4-4 4" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" /></svg></button>
        {error && <p role="alert" className="portal-error">{error}</p>}
      </form>
      {configured && <div className="live-auth-actions">
        <button type="button" className="button" onClick={() => change("recover")}>Forgot password?</button>
        <button type="button" className="button" onClick={() => change("sign-in")}>Use email instead</button>
      </div>}
      <div className="portal-divider" aria-hidden="true"><span>New to Dofida?</span></div>
      <a className="quiet-link" href="/start">Start a project to get your tracking ID →</a>
    </>;
  } else if (!status.signedIn) {
    title = modeLabels[mode];
    content = (
      <>
        <form
          className="inquiry-form"
          key={mode}
          onSubmit={submit(async (fields) => {
            const email = String(fields.get("email") ?? "");
            const password = String(fields.get("password") ?? "");
            await session(
              mode,
              mode === "recover" ? { email } : { email, password },
            );
            if (mode === "sign-in") await load();
            else
              setMessage(
                mode === "recover"
                  ? "If the address can receive a reset link, check your email. Open the link in this browser."
                  : "Check your email for a confirmation link. Open it in this browser.",
              );
          })}
        >
          <label className="catalog-field">
            Email{" "}
            <input
              name="email"
              type="email"
              autoComplete="email"
              maxLength={254}
              required
            />
          </label>
          {mode !== "recover" && (
            <label className="catalog-field">
              Password
              <input
                name="password"
                type="password"
                autoComplete={
                  mode === "sign-in" ? "current-password" : "new-password"
                }
                minLength={mode === "sign-up" ? 12 : undefined}
                maxLength={256}
                required
              />
            </label>
          )}
          <button className="button primary" disabled={pending}>
            {mode === "recover" ? "Send reset link" : modeLabels[mode]}
          </button>
        </form>
        <div className="live-auth-actions">
          {trackingFirst && <button type="button" className="button" disabled={pending} onClick={() => change("track")}>Back to project tracking</button>}
          {mode !== "sign-in" && (
            <button
              type="button"
              className="button"
              disabled={pending}
              onClick={() => change("sign-in")}
            >
              Back to sign in
            </button>
          )}
          {mode === "sign-in" && (
            <>
              <button
                type="button"
                className="button"
                disabled={pending}
                onClick={() => change("recover")}
              >
                Forgot password?
              </button>
              <button
                type="button"
                className="button"
                disabled={pending}
                onClick={() => change("sign-up")}
              >
                Create an account
              </button>
            </>
          )}
        </div>
      </>
    );
  } else if (status.mfaRequired || stepUp) {
    title = "Verify your authenticator";
    const id = setup?.id ?? status.factors[0];
    content = (
      <>
        {status.canEnroll && !setup && (
          <button
            className="button"
            disabled={pending}
            onClick={() =>
              void perform(async () =>
                setSetup(await session<Setup>("enroll", {})),
              )
            }
          >
            Set up an authenticator
          </button>
        )}
        {setup && (
          <p>
            Add this setup key to your authenticator app.{" "}
            <code>{setup.setupKey}</code>
          </p>
        )}
        {!challenge && (setup || status.factors.length > 0) && (
          <div className="live-auth-actions">
            {(setup ? [setup.id] : status.factors).map((factor, index) => (
              <button
                key={factor}
                className="button"
                disabled={pending}
                onClick={() => void perform(() => startChallenge(factor))}
              >
                {status.factors.length > 1
                  ? "Use authenticator " + (index + 1)
                  : "Use authenticator"}
              </button>
            ))}
          </div>
        )}
        {!id && !status.canEnroll && (
          <p>
            An existing authenticator is required. Contact your account
            administrator if you lost access.
          </p>
        )}
        {challenge && (
          <form
            className="inquiry-form"
            onSubmit={submit(async (fields) => {
              await session("verify", {
                ...challenge,
                code: String(fields.get("code") ?? ""),
              });
              setSetup(undefined);
              setChallenge(undefined);
              setStepUp(false);
              await load();
            })}
          >
            <label className="catalog-field">
              Six-digit code
              <input
                name="code"
                inputMode="numeric"
                autoComplete="one-time-code"
                pattern="[0-9]{6}"
                required
              />
            </label>
            <button className="button primary" disabled={pending}>
              Verify code
            </button>
            <button
              type="button"
              className="button"
              disabled={pending}
              onClick={() => setChallenge(undefined)}
            >
              Start a new challenge
            </button>
          </form>
        )}
      </>
    );
  } else if (status.recovery) {
    title = "Choose a new password";
    content = (
      <form
        className="inquiry-form"
        onSubmit={submit(async (fields) => {
          setStatus(
            await session<Status>("reset-password", {
              password: String(fields.get("password") ?? ""),
            }),
          );
          change("sign-in");
          setMessage("Password updated. Sign in with your new password.");
        })}
      >
        <label className="catalog-field">
          New password (at least 12 characters)
          <input
            name="password"
            type="password"
            autoComplete="new-password"
            minLength={12}
            maxLength={256}
            required
          />
        </label>
        <button className="button primary" disabled={pending}>
          Update password
        </button>
      </form>
    );
  } else {
    content = (
      <>
        <LiveWorkspace request={request} role={status.role} />
        <div className="live-auth-actions">
          {(status.canEnroll || status.factors.length > 0) && (
            <button
              className="button"
              disabled={pending}
              onClick={() => setStepUp(true)}
            >
              {status.canEnroll
                ? "Set up an authenticator"
                : "Verify authenticator again"}
            </button>
          )}
          <button
            className="button"
            disabled={pending}
            onClick={() =>
              void perform(async () => {
                setStatus(await session<Status>("refresh", {}));
                setMessage("Session checked.");
              })
            }
          >
            Refresh session
          </button>
        </div>
      </>
    );
  }

  return (
    <section className="public-info section frame" data-portal-gate={trackingFirst && !status?.signedIn ? "" : undefined} aria-labelledby="live-title">
      <Heading id="live-title">{title}</Heading>
      {content}
      {message && <p role="status">{message}</p>}
      {error && !(trackingFirst && mode === "track" && status && !status.signedIn) && <p role="alert">{error}</p>}
      {stepUp && (
        <button
          className="button"
          disabled={pending}
          onClick={() => {
            setChallenge(undefined);
            setSetup(undefined);
            setStepUp(false);
          }}
        >
          Cancel verification
        </button>
      )}
      {status?.signedIn && (
        <button
          type="button"
          className="button"
          disabled={pending}
          onClick={() => void signOut()}
        >
          Sign out
        </button>
      )}
    </section>
  );
}






