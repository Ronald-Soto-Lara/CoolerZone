"use client";

import Image from "next/image";
import Link from "next/link";
import { Search, MessageCircle } from "lucide-react";
import { useEffect, useMemo, useRef, useState } from "react";
import {
  trackAnalyticsEvent,
  trackEcommerceEvent,
  trackProductSelection,
} from "@/components/analytics";
import type { Product } from "@/lib/products";
import { getWhatsAppUrl } from "@/lib/site";
import { catalogReferenceProducts } from "@/lib/catalog-expansion";
import { isDemonstrationProductIllustration } from "@/lib/product-images";

const formatPrice = (price: number) => `Bs ${price.toFixed(2)}`;

export function Catalog({ products }: { products: Product[] }) {
  const [query, setQuery] = useState("");
  const [category, setCategory] = useState("Todas");
  const [brand, setBrand] = useState("Todas");
  const [mountType, setMountType] = useState("Todas");
  const [coolingType, setCoolingType] = useState("Todos");
  const catalogProducts = useMemo(
    () => [...products, ...catalogReferenceProducts] as Product[],
    [products],
  );
  const categories = ["Todas", ...new Set(catalogProducts.map((product) => product.category).filter(Boolean) as string[])];
  const brands = ["Todas", ...new Set(catalogProducts.map((product) => product.brand).filter(Boolean) as string[])];
  const mountTypes = ["Todas", ...new Set(catalogProducts.map((product) => product.mount_type).filter(Boolean) as string[])];
  const coolingTypes = ["Todos", ...new Set(catalogProducts.map((product) => product.cooling_type).filter(Boolean) as string[])];
  const filteredProducts = useMemo(() => {
    const normalizedQuery = query.trim().toLowerCase();
    return catalogProducts.filter((product) => {
      const matchesQuery = !normalizedQuery || `${product.name} ${product.brand ?? ""} ${product.description ?? ""} ${product.cooling_type ?? ""}`.toLowerCase().includes(normalizedQuery);
      const matchesCategory = category === "Todas" || product.category === category;
      const matchesBrand = brand === "Todas" || product.brand === brand;
      const matchesMount = mountType === "Todas" || product.mount_type === mountType;
      const matchesCooling = coolingType === "Todos" || product.cooling_type === coolingType;
      return matchesQuery && matchesCategory && matchesBrand && matchesMount && matchesCooling;
    });
  }, [brand, catalogProducts, category, coolingType, mountType, query]);
  const searchResultsRef = useRef(filteredProducts.length);

  useEffect(() => {
    searchResultsRef.current = filteredProducts.length;
  }, [filteredProducts.length]);

  useEffect(() => {
    if (products.length === 0) return;
    trackEcommerceEvent("view_item_list", {
      item_list_name: "Catálogo CoolerZone",
      currency: "BOB",
      items: products.map((product) => ({
        item_id: product.id,
        item_name: product.name,
        price: product.price,
        quantity: 1,
        ...(product.brand ? { item_brand: product.brand } : {}),
        ...(product.category ? { item_category: product.category } : {}),
      })),
    });
  }, [products]);

  useEffect(() => {
    const searchLength = query.trim().length;
    if (searchLength === 0) return;

    const timeoutId = window.setTimeout(() => {
      trackAnalyticsEvent("search", {
        search_length: searchLength,
        search_results: searchResultsRef.current,
      });
    }, 500);

    return () => window.clearTimeout(timeoutId);
  }, [query]);

  return (
    <section className="catalog-section shell" id="catalogo">
      <div className="section-heading">
        <div>
          <p className="eyebrow">Selección CoolerZone</p>
          <h2>Tu próximo upgrade empieza aquí</h2>
        </div>
        <p className="section-copy">Explora el catálogo disponible y escríbenos para confirmar stock y entrega.</p>
      </div>
      <div className="catalog-tools" aria-label="Filtros del catálogo">
        <label className="search-box">
          <Search size={18} />
          <span className="sr-only">Buscar productos</span>
          <input
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            placeholder="Buscar por nombre o marca"
          />
        </label>
        <label className="category-select">
          <span className="sr-only">Filtrar por categoría</span>
          <select
            value={category}
            onChange={(event) => {
              setCategory(event.target.value);
              trackAnalyticsEvent("filter_products", { category: event.target.value });
            }}
          >
            {categories.map((option) => <option key={option}>{option}</option>)}
          </select>
        </label>
        <label className="category-select">
          <span className="sr-only">Filtrar por marca</span>
          <select value={brand} onChange={(event) => setBrand(event.target.value)}>
            {brands.map((option) => <option key={option}>{option}</option>)}
          </select>
        </label>
        <label className="category-select">
          <span className="sr-only">Filtrar por montaje</span>
          <select value={mountType} onChange={(event) => setMountType(event.target.value)}>
            {mountTypes.map((option) => <option key={option}>{option}</option>)}
          </select>
        </label>
        <label className="category-select">
          <span className="sr-only">Filtrar por refrigeración</span>
          <select value={coolingType} onChange={(event) => setCoolingType(event.target.value)}>
            {coolingTypes.map((option) => <option key={option}>{option}</option>)}
          </select>
        </label>
      </div>
      {filteredProducts.length > 0 ? (
        <div className="product-grid">
          {filteredProducts.map((product) => {
            const whatsappUrl = getWhatsAppUrl(product.name);
            const isReference = product.reference_status === "Información pendiente";
            const productPhoto = product.image_url && !isDemonstrationProductIllustration(product.image_url)
              ? product.image_url
              : null;
            return (
              <article className="product-card" key={product.id}>
                <Link
                  className="product-image"
                  href={`/productos/${product.slug}`}
                  onClick={() => trackProductSelection(product, "Catálogo CoolerZone")}
                >
                  {productPhoto
                    ? <Image src={productPhoto} alt={product.name} fill sizes="(max-width: 700px) 100vw, 33vw" unoptimized />
                    : (
                      <div className="reference-image-placeholder" role="img" aria-label={`Fotografía real pendiente: ${product.name}`}>
                          <span>{product.brand?.slice(0, 2).toUpperCase() ?? "CZ"}</span>
                          <small>{isReference ? "Imagen pendiente" : "Foto real pendiente"}</small>
                        </div>
                    )}
                  {isReference
                    ? <span className="stock-badge">Referencia pendiente</span>
                    : <span className={product.stock > 0 ? "stock-badge stock-badge-in" : "stock-badge"}>{product.stock > 0 ? "Disponible" : "Agotado"}</span>}
                </Link>
                <div className="product-card-body">
                  <p className="product-category">{product.category ?? "Accesorios"}</p>
                  <h3>
                    <Link
                      href={`/productos/${product.slug}`}
                      onClick={() => trackProductSelection(product, "Catálogo CoolerZone")}
                    >
                      {product.name}
                    </Link>
                  </h3>
                  {isReference
                    ? <p className="product-price product-price-pending">Precio pendiente</p>
                    : <p className="product-price">{formatPrice(product.price)}</p>}
                  <div className="product-actions">
                    <Link className="text-link" href={`/productos/${product.slug}`}>Ver detalle</Link>
                    {isReference && product.source_url && (
                      <a className="text-link" href={product.source_url} target="_blank" rel="noreferrer">Fuente oficial</a>
                    )}
                    {!isReference && whatsappUrl && (
                      <a
                        className="icon-action"
                        href={whatsappUrl}
                        target="_blank"
                        rel="noreferrer"
                        aria-label={`Consultar ${product.name} por WhatsApp`}
                        onClick={() =>
                          trackAnalyticsEvent("contact_click", {
                            contact_method: "whatsapp",
                            item_id: product.id,
                          })
                        }
                      >
                        <MessageCircle size={18} />
                      </a>
                    )}
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      ) : (
        <div className="empty-state"><h3>No hay productos para mostrar</h3><p>Agrega productos publicados desde Supabase o prueba otra búsqueda.</p></div>
      )}
    </section>
  );
}