import type { FetchResultWithData } from "@/types";
import type { ProductWithUsage } from "./types";
import { getProducts } from "./server";
import { useState, useEffect } from "react";
import { Message } from "@/components/Message";
import { FullPageSpinner } from "@/components/FullPageSpinner";
import { ProductsPage } from "./ProductsPage";

export const Products = () => {
  const [products, setProducts] = useState<FetchResultWithData<ProductWithUsage[]> | null>(null);

  useEffect(() => {
    getProducts().then(setProducts);
  }, []);

  const refreshProducts = async () => {
    const result = await getProducts();
    setProducts(result);
  };

  if (products === null) {
    return <FullPageSpinner />;
  }

  if (products === "ERROR") {
    return <Message type="error">Couldn't load products</Message>;
  }

  return <ProductsPage products={products} refreshProducts={refreshProducts} />;
};
