import type { FetchResultWithData } from "@/types";
import type { ProductWithUsage } from "./types";
import { getProducts } from "./server";
import { useState, useEffect } from "react";
import { Message } from "@/components/Message";
import { FullPageSpinner } from "@/components/FullPageSpinner";
import { ProductsPage } from "./ProductsPage";

export const Products = () => {
  const [products, setProducts] = useState<FetchResultWithData<ProductWithUsage[]> | null>(null);
  const [loadAttempt, setLoadAttempt] = useState(0);

  useEffect(() => {
    let active = true;
    getProducts().then(
      (result) => { if (active) setProducts(result); },
      () => { if (active) setProducts("ERROR"); },
    );
    return () => { active = false; };
  }, [loadAttempt]);

  const refreshProducts = async () => {
    const result = await getProducts().catch(() => "ERROR" as const);
    setProducts(result);
  };

  if (products === null) {
    return <FullPageSpinner />;
  }

  if (products === "ERROR") {
    return <Message type="error" onRetry={() => {
      setProducts(null);
      setLoadAttempt((attempt) => attempt + 1);
    }}>Couldn't load products. Please try again.</Message>;
  }

  return <ProductsPage products={products} refreshProducts={refreshProducts} />;
};
