import { placeOrderAction } from "../actions";
import { LeadEmailField } from "./lead-email-field";

// Server Component form posting to the placeOrderAction Server Action.
// The email input is a tiny client sub-component that fires a lead-capture
// POST on blur so abandoned carts get tracked.
export function PlaceOrderForm() {
  return (
    <form
      id="place-order-form"
      action={placeOrderAction}
      style={{ display: "grid", gridTemplateColumns: "repeat(2, minmax(0, 1fr))", gap: 20 }}
    >
      <label className="field">
        FULL NAME
        <input name="customer_name" type="text" autoComplete="name" required />
      </label>
      <label className="field">
        PHONE (WHATSAPP)
        <input name="customer_phone" type="tel" autoComplete="tel" />
      </label>
      <label className="field" style={{ gridColumn: "span 2" }}>
        EMAIL
        <LeadEmailField />
      </label>
      <label className="field" style={{ gridColumn: "span 2" }}>
        ADDRESS LINE 1
        <input name="ship_line1" type="text" autoComplete="address-line1" required />
      </label>
      <label className="field" style={{ gridColumn: "span 2" }}>
        ADDRESS LINE 2 (OPTIONAL)
        <input name="ship_line2" type="text" autoComplete="address-line2" />
      </label>
      <label className="field">
        CITY
        <input name="ship_city" type="text" autoComplete="address-level2" required />
      </label>
      <label className="field">
        STATE
        <input name="ship_state" type="text" autoComplete="address-level1" />
      </label>
      <label className="field">
        PIN CODE
        <input name="ship_pincode" type="text" inputMode="numeric" autoComplete="postal-code" required />
      </label>
      <label className="field">
        COUNTRY
        <input name="ship_country" type="text" autoComplete="country" defaultValue="IN" required />
      </label>
    </form>
  );
}
