import { Suspense } from "react";
import { MetaCatalogPage } from "@/features/admin/meta/pages/catalog-page";

export default function Page() {
  return (
    <Suspense fallback={null}>
      <MetaCatalogPage />
    </Suspense>
  );
}
