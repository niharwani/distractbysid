import { DiscountForm } from "../_components/form";
import { createDiscount } from "../actions";

export default function NewDiscountPage() {
  return (
    <>
      <header className="admin-topbar">
        <h1>New discount</h1>
      </header>
      <div className="admin-content">
        <DiscountForm action={createDiscount} submitLabel="Create discount" />
      </div>
    </>
  );
}
