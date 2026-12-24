import { redirect } from "next/navigation";

export default async function CategoriesIndex() {
  redirect("/admin/categories/jewellery");
}
