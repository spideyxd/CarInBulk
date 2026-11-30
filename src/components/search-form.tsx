"use client";

/**
 * The core search: Brand → Model → City → (optional) Area.
 * Model options are filtered by brand; the URL is the single source of truth
 * for search state, so results are shareable and back/forward friendly.
 */
import { useRouter } from "next/navigation";
import { useMemo, useState, type FormEvent } from "react";
import { CAR_BRANDS } from "@/lib/catalog/cars";
import { CITIES } from "@/lib/catalog/cities";
import { Button, Field, Input, Select } from "@/components/ui/primitives";

export interface SearchFormValues {
  brand?: string;
  model?: string;
  city?: string;
  area?: string;
}

export function SearchForm({ defaults = {}, compact = false }: { defaults?: SearchFormValues; compact?: boolean }) {
  const router = useRouter();
  const [brand, setBrand] = useState(defaults.brand ?? "");
  const [model, setModel] = useState(defaults.model ?? "");
  const [city, setCity] = useState(defaults.city ?? "");
  const [area, setArea] = useState(defaults.area ?? "");
  const [submitting, setSubmitting] = useState(false);

  const models = useMemo(() => CAR_BRANDS.find((b) => b.slug === brand)?.models ?? [], [brand]);
  const canSubmit = Boolean(brand && model && city);

  function onSubmit(e: FormEvent) {
    e.preventDefault();
    if (!canSubmit) return;
    setSubmitting(true);
    const params = new URLSearchParams({ brand, model, city });
    if (area.trim()) params.set("area", area.trim());
    router.push(`/search?${params}`);
    // Reset after navigation starts; component may stay mounted (Activity).
    setTimeout(() => setSubmitting(false), 800);
  }

  return (
    <form
      onSubmit={onSubmit}
      className={`grid gap-4 ${compact ? "md:grid-cols-5" : "sm:grid-cols-2 lg:grid-cols-5"} items-end`}
      aria-label="Search buyers"
    >
      <Field id="brand" label="Car brand">
        <Select
          id="brand"
          value={brand}
          onChange={(e) => {
            setBrand(e.target.value);
            setModel("");
          }}
          required
        >
          <option value="">Select brand</option>
          {CAR_BRANDS.map((b) => (
            <option key={b.slug} value={b.slug}>
              {b.name}
            </option>
          ))}
        </Select>
      </Field>

      <Field id="model" label="Model">
        <Select id="model" value={model} onChange={(e) => setModel(e.target.value)} disabled={!brand} required>
          <option value="">{brand ? "Select model" : "Pick a brand first"}</option>
          {models.map((m) => (
            <option key={m.slug} value={m.slug}>
              {m.name}
            </option>
          ))}
        </Select>
      </Field>

      <Field id="city" label="City">
        <Select id="city" value={city} onChange={(e) => setCity(e.target.value)} required>
          <option value="">Select city</option>
          {CITIES.map((c) => (
            <option key={c.slug} value={c.slug}>
              {c.name}
            </option>
          ))}
        </Select>
      </Field>

      <Field id="area" label="Area (optional)">
        <Input id="area" value={area} onChange={(e) => setArea(e.target.value)} placeholder="e.g. Whitefield" maxLength={80} />
      </Field>

      <Button type="submit" disabled={!canSubmit} loading={submitting} className="w-full">
        Find buyers
      </Button>
    </form>
  );
}
