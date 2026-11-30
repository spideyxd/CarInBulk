"use client";

/**
 * "Add me to the list" form. Creates a listing so other buyers of the same car
 * in the same city can find and connect with this user.
 * Validation uses the same zod schema as the API for instant, consistent feedback.
 */
import { useRouter } from "next/navigation";
import { useMemo, useState, type FormEvent } from "react";
import { apiFetch, ApiClientError, describeError } from "@/lib/api-client";
import { CAR_BRANDS } from "@/lib/catalog/cars";
import { CITIES } from "@/lib/catalog/cities";
import {
  FUEL_LABELS,
  FUEL_TYPES,
  TIMELINE_LABELS,
  TIMELINES,
  TRANSMISSION_LABELS,
  TRANSMISSIONS,
} from "@/lib/catalog/options";
import { createListingSchema } from "@/lib/validation/schemas";
import { Alert, Button, Field, Input, Select, Textarea } from "@/components/ui/primitives";

export interface ListingFormDefaults {
  name?: string;
  brand?: string;
  model?: string;
  city?: string;
  area?: string;
}

type FieldErrors = Partial<Record<string, string>>;

export function ListingForm({ defaults = {} }: { defaults?: ListingFormDefaults }) {
  const router = useRouter();
  const [values, setValues] = useState({
    name: defaults.name ?? "",
    brand: defaults.brand ?? "",
    model: defaults.model ?? "",
    city: defaults.city ?? "",
    area: defaults.area ?? "",
    pincode: "",
    variant: "",
    fuel: "",
    transmission: "",
    timeline: "",
    note: "",
  });
  const [errors, setErrors] = useState<FieldErrors>({});
  const [formError, setFormError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  const models = useMemo(() => CAR_BRANDS.find((b) => b.slug === values.brand)?.models ?? [], [values.brand]);

  const set = (key: keyof typeof values) => (e: { target: { value: string } }) =>
    setValues((v) => ({ ...v, [key]: e.target.value, ...(key === "brand" && { model: "" }) }));

  async function onSubmit(e: FormEvent) {
    e.preventDefault();
    setFormError(null);
    // Empty selects become undefined so optional enums validate correctly.
    const payload = Object.fromEntries(Object.entries(values).map(([k, v]) => [k, v === "" ? undefined : v]));
    const parsed = createListingSchema.safeParse(payload);
    if (!parsed.success) {
      const fieldErrors: FieldErrors = {};
      for (const issue of parsed.error.issues) fieldErrors[String(issue.path[0])] ??= issue.message;
      setErrors(fieldErrors);
      return;
    }
    setErrors({});
    setLoading(true);
    try {
      await apiFetch("/api/listings", { body: payload });
      const params = new URLSearchParams({ brand: values.brand, model: values.model, city: values.city, area: values.area });
      router.push(`/search?${params}`);
      router.refresh();
    } catch (err) {
      if (err instanceof ApiClientError && Array.isArray(err.details)) {
        const fieldErrors: FieldErrors = {};
        for (const d of err.details as { path: string; message: string }[]) fieldErrors[d.path] ??= d.message;
        setErrors(fieldErrors);
      }
      setFormError(describeError(err));
      setLoading(false);
    }
  }

  const err = (k: string) => errors[k];

  return (
    <form onSubmit={onSubmit} className="space-y-6" noValidate>
      {formError && <Alert>{formError}</Alert>}

      <fieldset className="grid gap-4 sm:grid-cols-2">
        <legend className="mb-3 text-sm font-semibold text-slate-900">About you</legend>
        <Field id="name" label="Your name" error={err("name")} hint="Others see only your first name and last initial.">
          <Input id="name" value={values.name} onChange={set("name")} autoComplete="name" maxLength={60} />
        </Field>
        <Field id="timeline" label="When are you buying?" error={err("timeline")}>
          <Select id="timeline" value={values.timeline} onChange={set("timeline")}>
            <option value="">Select timeline</option>
            {TIMELINES.map((t) => (
              <option key={t} value={t}>
                {TIMELINE_LABELS[t]}
              </option>
            ))}
          </Select>
        </Field>
      </fieldset>

      <fieldset className="grid gap-4 sm:grid-cols-2">
        <legend className="mb-3 text-sm font-semibold text-slate-900">The car</legend>
        <Field id="brand" label="Brand" error={err("brand")}>
          <Select id="brand" value={values.brand} onChange={set("brand")}>
            <option value="">Select brand</option>
            {CAR_BRANDS.map((b) => (
              <option key={b.slug} value={b.slug}>
                {b.name}
              </option>
            ))}
          </Select>
        </Field>
        <Field id="model" label="Model" error={err("model")}>
          <Select id="model" value={values.model} onChange={set("model")} disabled={!values.brand}>
            <option value="">{values.brand ? "Select model" : "Pick a brand first"}</option>
            {models.map((m) => (
              <option key={m.slug} value={m.slug}>
                {m.name}
              </option>
            ))}
          </Select>
        </Field>
        <Field id="variant" label="Variant (optional)" error={err("variant")}>
          <Input id="variant" value={values.variant} onChange={set("variant")} placeholder="e.g. SX(O)" maxLength={60} />
        </Field>
        <div className="grid grid-cols-2 gap-4">
          <Field id="fuel" label="Fuel" error={err("fuel")}>
            <Select id="fuel" value={values.fuel} onChange={set("fuel")}>
              <option value="">Any</option>
              {FUEL_TYPES.map((f) => (
                <option key={f} value={f}>
                  {FUEL_LABELS[f]}
                </option>
              ))}
            </Select>
          </Field>
          <Field id="transmission" label="Gearbox" error={err("transmission")}>
            <Select id="transmission" value={values.transmission} onChange={set("transmission")}>
              <option value="">Any</option>
              {TRANSMISSIONS.map((t) => (
                <option key={t} value={t}>
                  {TRANSMISSION_LABELS[t]}
                </option>
              ))}
            </Select>
          </Field>
        </div>
      </fieldset>

      <fieldset className="grid gap-4 sm:grid-cols-3">
        <legend className="mb-3 text-sm font-semibold text-slate-900">Location</legend>
        <Field id="city" label="City" error={err("city")}>
          <Select id="city" value={values.city} onChange={set("city")}>
            <option value="">Select city</option>
            {CITIES.map((c) => (
              <option key={c.slug} value={c.slug}>
                {c.name}
              </option>
            ))}
          </Select>
        </Field>
        <Field id="area" label="Area / locality" error={err("area")}>
          <Input id="area" value={values.area} onChange={set("area")} placeholder="e.g. Whitefield" maxLength={80} />
        </Field>
        <Field id="pincode" label="Pincode (optional)" error={err("pincode")}>
          <Input id="pincode" inputMode="numeric" value={values.pincode} onChange={set("pincode")} maxLength={6} />
        </Field>
      </fieldset>

      <Field id="note" label="Note for other buyers (optional)" error={err("note")} hint="Max 280 characters. Don't share phone numbers here.">
        <Textarea id="note" rows={3} value={values.note} onChange={set("note")} maxLength={280} placeholder="e.g. Planning to visit dealers next weekend" />
      </Field>

      <Button type="submit" loading={loading} className="w-full sm:w-auto">
        Add me to the list
      </Button>
    </form>
  );
}
