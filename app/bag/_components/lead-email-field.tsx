"use client";

// Just the email input + an on-blur lead capture POST. Factored out so the
// rest of the checkout form can stay a Server Component (Server Actions as
// form `action` props are the happy path there).
export function LeadEmailField() {
  function captureLead(email: string) {
    const clean = email.trim().toLowerCase();
    if (!clean || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(clean)) return;
    const form = (document.getElementById("place-order-form") as HTMLFormElement | null);
    const name  = (form?.elements.namedItem("customer_name")  as HTMLInputElement | null)?.value;
    const phone = (form?.elements.namedItem("customer_phone") as HTMLInputElement | null)?.value;
    void fetch("/api/checkout/lead", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ email: clean, name, phone }),
      keepalive: true,
    }).catch(() => undefined);
  }

  return (
    <input
      name="customer_email"
      type="email"
      autoComplete="email"
      required
      onBlur={(e) => captureLead(e.currentTarget.value)}
    />
  );
}
