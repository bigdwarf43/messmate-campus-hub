import { useState, type FormEvent } from "react";
import { ArrowRight, ArrowLeft, Utensils, Mail, ShieldCheck, Leaf } from "lucide-react";
import { Button } from "@/components/ui/button";
import { DEMO_CODE, EMAIL_DOMAIN, isInstitutionalEmail, isDemoCode } from "@/lib/smms-config";
import { useSession } from "./session";
import food from "@/assets/kerala-thali.asset.json";
export function Brand() {
  return (
    <div className="flex items-center gap-3">
      <span className="brand-mark">
        <Utensils size={23} strokeWidth={1.8} />
      </span>
      <div>
        <div className="font-display text-xl font-bold text-primary">
          SMMS<span className="text-saffron">.</span>
        </div>
        <div className="mt-0.5 text-[10px] font-medium text-muted-foreground">IIM KOZHIKODE</div>
      </div>
    </div>
  );
}
export function PrototypePill() {
  return (
    <span className="prototype-pill">
      <span className="h-1.5 w-1.5 rounded-full bg-saffron" />
      Prototype · simulated data
    </span>
  );
}
export function Login() {
  const { login } = useSession();
  const [email, setEmail] = useState("");
  const [code, setCode] = useState("");
  const [step, setStep] = useState<"email" | "code">("email");
  const [error, setError] = useState("");
  const submit = (event: FormEvent) => {
    event.preventDefault();
    setError("");
    if (step === "email") {
      if (!isInstitutionalEmail(email)) {
        setError(`Please use your IIM Kozhikode email ending in ${EMAIL_DOMAIN}.`);
        return;
      }
      setStep("code");
    } else {
      if (!isDemoCode(code)) {
        setError("That code doesn’t match. Please enter the demo code 482913.");
        return;
      }
      login(email);
    }
  };
  return (
    <div className="login-layout fade-in">
      <div className="login-left">
        <Brand />
        <div className="login-form">
          <PrototypePill />
          <div className="mt-9 mb-6 flex h-12 w-12 items-center justify-center rounded-xl bg-secondary text-primary">
            {step === "email" ? <Utensils size={23} /> : <ShieldCheck size={23} />}
          </div>
          <h1 className="text-[34px] font-bold leading-tight">
            {step === "email" ? (
              <>
                Good food.
                <br />
                Better campus days.
              </>
            ) : (
              "Check your one-time code"
            )}
          </h1>
          <p className="mt-4 text-sm leading-7 text-muted-foreground">
            {step === "email" ? (
              "Welcome to Smart Mess Management System. Your campus dining, a little more effortless."
            ) : (
              <>
                You’re signing in as{" "}
                <span className="font-medium text-foreground break-all">{email}</span>.
              </>
            )}
          </p>
          <form onSubmit={submit} className="mt-8" noValidate>
            <label htmlFor={step} className="mb-2.5 block text-sm font-semibold">
              {step === "email" ? "Institutional email" : "One-time code"}
            </label>
            {step === "email" ? (
              <div className="relative">
                <Mail size={18} className="absolute left-4 top-[17px] text-muted-foreground" />
                <input
                  id="email"
                  className="form-input pl-11"
                  type="email"
                  autoComplete="email"
                  placeholder="yourname@iimk.ac.in"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  aria-describedby={error ? "login-error" : "email-hint"}
                />
              </div>
            ) : (
              <>
                <input
                  id="code"
                  className="form-input text-center text-xl font-semibold"
                  inputMode="numeric"
                  autoComplete="one-time-code"
                  maxLength={6}
                  placeholder="000000"
                  value={code}
                  onChange={(e) => setCode(e.target.value.replace(/\D/g, ""))}
                  aria-describedby={error ? "login-error" : "demo-code"}
                />
                <div
                  id="demo-code"
                  className="mt-4 rounded-lg bg-accent p-3 text-center text-sm text-moderate"
                >
                  Demo code: <strong>{DEMO_CODE}</strong>
                </div>
              </>
            )}
            {error ? (
              <p id="login-error" role="alert" className="mt-3 text-xs leading-5 text-destructive">
                {error}
              </p>
            ) : step === "email" ? (
              <p id="email-hint" className="mt-3 text-xs text-muted-foreground">
                Exclusively for the IIM Kozhikode community.
              </p>
            ) : null}
            <Button type="submit" className="mt-6 h-12 w-full justify-between px-5">
              {step === "email" ? "Continue with email" : "Sign in to SMMS"}
              <ArrowRight size={18} />
            </Button>
            {step === "code" && (
              <Button
                type="button"
                variant="ghost"
                className="mt-3 w-full"
                onClick={() => {
                  setStep("email");
                  setError("");
                  setCode("");
                }}
              >
                <ArrowLeft />
                Use a different email
              </Button>
            )}
          </form>
          <div className="mt-8 flex items-start gap-2.5 border-t pt-6 text-xs leading-5 text-muted-foreground">
            <ShieldCheck size={16} className="mt-0.5 shrink-0 text-primary" />
            <span>
              A showcase prototype. No real email is sent.
              <br />
              Your demo session stays in this browser.
            </span>
          </div>
        </div>
        <div className="flex items-center justify-between text-[11px] text-muted-foreground">
          <span>Made for the IIMK community</span>
          <span>Smart dining. Less waste.</span>
        </div>
      </div>
      <div className="login-photo">
        <img
          src={food.url}
          alt="Fresh Kerala lunch with rice, vegetable dishes and sambar on a steel thali"
        />
        <div className="photo-caption">
          <div className="mb-5 flex items-center gap-2 text-xs font-medium">
            <Leaf size={16} />A little smarter. A lot more sustainable.
          </div>
          <h2 className="max-w-sm text-4xl font-semibold leading-tight">
            One campus.
            <br />
            Three messes.
            <br />A better mealtime.
          </h2>
          <p className="mt-5 max-w-sm text-sm leading-6 opacity-85">
            Find your favourite meal, skip the rush, and make every plate count.
          </p>
          <div className="mt-8 flex gap-8 border-t border-primary-foreground/25 pt-6">
            <div>
              <strong className="font-display text-2xl">3</strong>
              <p className="mt-1 text-xs opacity-80">Campus messes</p>
            </div>
            <div>
              <strong className="font-display text-2xl">800</strong>
              <p className="mt-1 text-xs opacity-80">Dining seats</p>
            </div>
            <div>
              <strong className="font-display text-2xl">4</strong>
              <p className="mt-1 text-xs opacity-80">Daily meals</p>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
