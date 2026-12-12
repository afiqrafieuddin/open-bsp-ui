import { useState } from "react";
import { createFileRoute } from "@tanstack/react-router";
import SectionHeader from "@/components/SectionHeader";
import SectionBody from "@/components/SectionBody";
import SectionFooter from "@/components/SectionFooter";
import Button from "@/components/Button";
import {
  useCreateProduct,
  useProducts,
  useSetProductActive,
} from "@/queries/useBrunei";
import { formatBND } from "@/supabase/brunei";

export const Route = createFileRoute("/_auth/brunei/catalogue")({
  component: Catalogue,
});

const STOCK_OPTIONS = ["in_stock", "low_stock", "out_of_stock"] as const;

function parsePriceToCents(text: string): number | null {
  const trimmed = text.trim();
  if (!/^\d+(\.\d{1,2})?$/.test(trimmed)) return null;
  return Math.round(Number.parseFloat(trimmed) * 100);
}

// Catalogue (§3 #5): the single source the chatbot and AI quote prices
// from. Prices are entered in BND and stored as integer sen (cents);
// there is no editing of amounts anywhere else.
function Catalogue() {
  const products = useProducts();
  const createProduct = useCreateProduct();
  const setActive = useSetProductActive();

  const [name, setName] = useState("");
  const [nameMs, setNameMs] = useState("");
  const [sku, setSku] = useState("");
  const [category, setCategory] = useState("");
  const [price, setPrice] = useState("");
  const [stockStatus, setStockStatus] = useState<string>("in_stock");
  const [error, setError] = useState<string | null>(null);

  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    if (!name.trim()) {
      setError("Product name is required.");
      return;
    }
    const priceCents = parsePriceToCents(price);
    if (priceCents === null) {
      setError("Price must be in BND, e.g. 12.50.");
      return;
    }
    createProduct.mutate(
      {
        sku: sku.trim() || null,
        name: name.trim(),
        nameMs: nameMs.trim() || null,
        category: category.trim(),
        priceCents,
        stockStatus,
      },
      {
        onSuccess: () => {
          setName("");
          setNameMs("");
          setSku("");
          setCategory("");
          setPrice("");
          setStockStatus("in_stock");
        },
        onError: () => setError("Could not save the product. Try again."),
      },
    );
  };

  return (
    <>
      <SectionHeader title="Catalogue" />
      <SectionBody>
        <div className="instructions px-[10px] pt-[6px] pb-[10px]">
          <p>
            Only active products can be quoted to customers. Deactivating a
            product takes it out of the chatbot and AI answers immediately.
          </p>
        </div>

        {products.isPending && (
          <div className="text-muted-foreground text-center py-[40px]">…</div>
        )}
        {products.isError && (
          <div className="text-destructive text-center py-[40px]">
            Could not load the catalogue.
          </div>
        )}
        {products.data?.length === 0 && (
          <div className="text-muted-foreground text-center py-[40px]">
            No products yet — add the first one below.
          </div>
        )}
        {products.data?.map((product) => (
          <div
            key={product.id}
            className={
              "rounded-xl px-[10px] py-[8px] hover:bg-accent" +
              (product.active ? "" : " opacity-50")
            }
          >
            <div className="flex justify-between items-baseline gap-[12px]">
              <div className="truncate text-foreground text-[16px]">
                {product.name}
                {product.name_ms ? ` · ${product.name_ms}` : ""}
              </div>
              <div className="shrink-0 text-foreground text-[14px]">
                {formatBND(product.price_cents, product.currency)}
              </div>
            </div>
            <div className="text-muted-foreground text-[14px] truncate">
              {product.category || "—"}
              {product.sku ? ` · SKU ${product.sku}` : ""} ·{" "}
              {product.stock_status.replace("_", " ")}
            </div>
            <button
              type="button"
              className="link muted mt-[2px]"
              disabled={setActive.isPending}
              onClick={() =>
                setActive.mutate({ id: product.id, active: !product.active })
              }
            >
              {product.active ? "Deactivate" : "Reactivate"}
            </button>
          </div>
        ))}

        <form onSubmit={submit} className="mt-[16px]">
          <div className="label">Add a product</div>
          <label>
            <div className="label">Name (English)</div>
            <input
              className="text"
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="Assorted kuih box"
            />
          </label>
          <label>
            <div className="label">Name (Bahasa Melayu, optional)</div>
            <input
              className="text"
              value={nameMs}
              onChange={(e) => setNameMs(e.target.value)}
              placeholder="Kotak kuih campur"
            />
          </label>
          <label>
            <div className="label">SKU (optional)</div>
            <input
              className="text"
              value={sku}
              onChange={(e) => setSku(e.target.value)}
              placeholder="KUIH-001"
            />
          </label>
          <label>
            <div className="label">Category</div>
            <input
              className="text"
              value={category}
              onChange={(e) => setCategory(e.target.value)}
              placeholder="Kuih"
            />
          </label>
          <label>
            <div className="label">Price (BND)</div>
            <input
              className="text"
              value={price}
              onChange={(e) => setPrice(e.target.value)}
              placeholder="12.50"
              inputMode="decimal"
            />
          </label>
          <label>
            <div className="label">Stock</div>
            <select
              value={stockStatus}
              onChange={(e) => setStockStatus(e.target.value)}
            >
              {STOCK_OPTIONS.map((option) => (
                <option key={option} value={option}>
                  {option.replace("_", " ")}
                </option>
              ))}
            </select>
          </label>
          {error && <p className="text-destructive text-[14px]">{error}</p>}
          <SectionFooter>
            <Button
              type="submit"
              className="primary"
              loading={createProduct.isPending}
            >
              Add product
            </Button>
          </SectionFooter>
        </form>
      </SectionBody>
    </>
  );
}
