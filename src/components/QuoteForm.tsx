"use client";
import { useEffect, useRef,useState } from "react";
import { ArrowRight, Loader2, CheckCircle2, AlertCircle, ImagePlus, X } from "lucide-react";

type Vehicle = {
  registrationNumber: string;
  make: string | null;
  model: string | null;
  colour: string | null;
  yearOfManufacture: number | null;
  engineCapacity: number | null;
  fuelType: string | null;
  motStatus: string | null;
  taxStatus: string | null;
  monthOfFirstRegistration: string | null; 
  dateOfLastV5CIssued: string | null;
};

const CONDITIONS = [
  "Excellent",
  "Good",
  "Fair",
  "Poor",
  "Heavily damaged / Non-runner",
] as const;

const SELL_TIMINGS = [
  "As soon as possible",
  "Within 1-2 weeks",
  "Within a month",
  "Just researching",
] as const;


// CHANGED: image upload limits — allow up to 10 photos, auto-compressed client-side
const MAX_IMAGES = 10;
const MAX_DIMENSION = 1400; // px — resize longest side
const JPEG_QUALITY = 0.75;
const MAX_SOURCE_BYTES = 40 * 1024 * 1024; // 40MB raw per file (iPhone HEIC/large JPEGs OK)

type UploadedImage = {
  name: string;
  dataUrl: string; // base64 data URL for preview + payload
  sizeKb: number;
};

const labelClass = "mb-2 block text-base font-semibold text-foreground";
const controlClass =
  "h-14 w-full rounded-lg border-2 border-input bg-background px-4 text-lg text-foreground placeholder:text-muted-foreground/70 focus:border-primary-ink focus:outline-none focus:ring-2 focus:ring-primary/40";

// Decode a file to a drawable source. createImageBitmap handles most formats
// fast; fall back to <img> which lets Safari decode HEIC/HEIF from iPhones.
async function decodeImage(file: File): Promise<{
  width: number;
  height: number;
  draw: (ctx: CanvasRenderingContext2D, w: number, h: number) => void;
  close: () => void;
}> {
  try {
    const bmp = await createImageBitmap(file);
    return {
      width: bmp.width,
      height: bmp.height,
      draw: (ctx, w, h) => ctx.drawImage(bmp, 0, 0, w, h),
      close: () => bmp.close(),
    };
  } catch {
    const url = URL.createObjectURL(file);
    try {
      const img = await new Promise<HTMLImageElement>((resolve, reject) => {
        const el = new Image();
        el.onload = () => resolve(el);
        el.onerror = () => reject(new Error("decode failed"));
        el.src = url;
      });
      return {
        width: img.naturalWidth,
        height: img.naturalHeight,
        draw: (ctx, w, h) => ctx.drawImage(img, 0, 0, w, h),
        close: () => URL.revokeObjectURL(url),
      };
    } catch (e) {
      URL.revokeObjectURL(url);
      throw e;
    }
  }
}

// Compress any supported image (JPEG/PNG/WebP/HEIC on Safari) to a small JPEG.
async function compressImage(file: File): Promise<UploadedImage> {
  const decoded = await decodeImage(file);
  try {
    const scale = Math.min(1, MAX_DIMENSION / Math.max(decoded.width, decoded.height));
    const w = Math.max(1, Math.round(decoded.width * scale));
    const h = Math.max(1, Math.round(decoded.height * scale));
    const canvas = document.createElement("canvas");
    canvas.width = w;
    canvas.height = h;
    const ctx = canvas.getContext("2d")!;
    ctx.fillStyle = "#fff"; // flatten alpha for smaller JPEG
    ctx.fillRect(0, 0, w, h);
    decoded.draw(ctx, w, h);
    const dataUrl = canvas.toDataURL("image/jpeg", JPEG_QUALITY);
    const sizeKb = Math.round((dataUrl.length * 0.75) / 1024);
    const baseName = file.name.replace(/\.[^.]+$/, "") || "photo";
    return { name: `${baseName}.jpg`, dataUrl, sizeKb };
  } finally {
    decoded.close();
  }
}
// export function QuoteForm({ compact = false }: { compact?: boolean }) {
//   const [reg, setReg] = useState("");
export function QuoteForm({ compact = false, initialReg = "" }: { compact?: boolean; initialReg?: string }) {
  const [reg, setReg] = useState(initialReg.toUpperCase());
  const [vehicle, setVehicle] = useState<Vehicle | null>(null);
  const [lookupLoading, setLookupLoading] = useState(false);
  const [lookupError, setLookupError] = useState<string | null>(null);

  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [phone, setPhone] = useState("");
  const [postcode, setPostcode] = useState("");
  const [mileage, setMileage] = useState("");
  const [model, setModel] = useState("");
  const [condition, setCondition] = useState<(typeof CONDITIONS)[number] | "">("");
  const [notes, setNotes] = useState("");

  const [sellTiming, setSellTiming] = useState<(typeof SELL_TIMINGS)[number] | "">("");
  const [priceExpectation, setPriceExpectation] = useState("");

  // NEW: слики
  const [images, setImages] = useState<UploadedImage[]>([]);
  const [imageBusy, setImageBusy] = useState(false);
  const [imageError, setImageError] = useState<string | null>(null);

  const [submitting, setSubmitting] = useState(false);
  const [submitted, setSubmitted] = useState(false);
  const [submitError, setSubmitError] = useState<string | null>(null);

  const successRef = useRef<HTMLDivElement>(null);

  // dodadeno: handleLookup prime value ednakvo na reg i dole se doadav value namesto reg
  async function handleLookup(value = reg) {
    setLookupError(null);
    setVehicle(null);
    if (!reg.trim()) return;
    setLookupLoading(true);
    try {
      const response = await fetch("/api/quote", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ registrationNumber: value }),
      });
      const res = await response.json();
      if (res.ok) setVehicle(res.vehicle);
      else setLookupError(res.error || "Lookup failed. Please try again.");
    } catch {
      setLookupError("Lookup failed. Please try again.");
    } finally {
      setLookupLoading(false);
    }
  }

  useEffect(() => {
  if (initialReg.trim()) handleLookup(initialReg);
  // eslint-disable-next-line react-hooks/exhaustive-deps
}, []);

   async function handleFiles(files: FileList | null) {
    if (!files || files.length === 0) return;
    setImageError(null);
    setImageBusy(true);
    try {
      const remaining = MAX_IMAGES - images.length;
      const incoming = Array.from(files);
      const toProcess = incoming.slice(0, remaining);
      const processed: UploadedImage[] = [];
      const skipped: string[] = [];
      for (const f of toProcess) {
        const looksLikeImage =
          f.type.startsWith("image/") || /\.(heic|heif|jpe?g|png|webp|gif|bmp)$/i.test(f.name);
        if (!looksLikeImage) {
          skipped.push(`${f.name} (not an image)`);
          continue;
        }
        if (f.size > MAX_SOURCE_BYTES) {
          skipped.push(`${f.name} (too large)`);
          continue;
        }
        try {
          processed.push(await compressImage(f));
        } catch {
          skipped.push(`${f.name} (couldn't read on this device)`);
        }
      }
      setImages((prev) => [...prev, ...processed].slice(0, MAX_IMAGES));

      const messages: string[] = [];
      if (incoming.length > remaining) {
        messages.push(`Only ${remaining} more photo${remaining === 1 ? "" : "s"} added (max ${MAX_IMAGES}).`);
      }
      if (skipped.length) {
        messages.push(`Skipped: ${skipped.join(", ")}`);
      }
      if (messages.length) setImageError(messages.join(" "));
    } finally {
      setImageBusy(false);
    }
  }

  function removeImage(idx: number) {
    setImages((prev) => prev.filter((_, i) => i !== idx));
  }

  async function handleSubmit(e: React.FormEvent) {
  e.preventDefault();
  setSubmitError(null);

  if (!condition) {
    setSubmitError("Please select the bike's condition.");
    return;
  }
  if (!sellTiming) {
  setSubmitError("Please select when you're looking to sell.");
  return;
  }
  if (!priceExpectation.trim()) {
  setSubmitError("Please enter your price expectation.");
  return;
  }

  setSubmitting(true);
  try {
    const response = await fetch("/api/quote", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        model, name, email, phone, postcode,
        registrationNumber: reg,
        sellTiming,
        priceExpectation,
        mileage, condition, notes,
        vehicle: vehicle ?? undefined,
        images: images.map((img) => ({ name: img.name, dataUrl: img.dataUrl })),
      }),
    });
    const res = await response.json();
    if (res.ok) {
        // Track successful lead submission in GA4
  if (typeof window !== "undefined" && typeof window.gtag === "function") {
    window.gtag("event", "generate_lead");
  }

  setSubmitted(true);

  requestAnimationFrame(() => {
    successRef.current?.scrollIntoView({
      behavior: "smooth",
      block: "center",
    });
  });
}
    else setSubmitError(res.error || "Something went wrong. Please try again.");
  } catch {
    setSubmitError("Something went wrong. Please try again.");
  } finally {
    setSubmitting(false);
  }
}

  if (submitted) {
    return (
     <div
  ref={successRef}
  // className="rounded-2xl border border-primary/40 bg-primary/10 p-4 text-center sm:p-6"
    className="surface-light rounded-2xl border-2 border-primary bg-card p-6 text-center shadow-card sm:p-10"
>
        {/* <CheckCircle2 className="mx-auto h-10 w-10 text-primary" /> */}
         <CheckCircle2 className="mx-auto h-14 w-14 text-primary-ink" />
        {/* <h3 className="mt-3 font-display text-2xl text-primary"> */}
        <h3 className="mt-4 font-display text-4xl text-foreground">
          We have got your details!</h3>
        {/* <p className="mt-2 text-sm text-muted-foreground"> */}
        <p className="mt-3 text-lg text-muted-foreground">
          Someone from our team will contact you as soon as possible with a free, no-obligation quote.
        </p>
      </div>
    );
  }

  return (
    <form
      onSubmit={handleSubmit}
      // className={`rounded-2xl border border-border bg-card/95 p-4 shadow-card sm:p-6 ${compact ? "" : "md:p-8"}`}
      className={`surface-light rounded-2xl border border-border bg-card p-5 shadow-card sm:p-8`}
    >
      {/* <h3 className="font-display text-2xl tracking-wide">Get Your Free Quote</h3> */}
      <h3 className="font-display text-4xl tracking-wide text-foreground">Get Your Free Quote</h3>
      {/* <p className="mt-1 text-sm text-muted-foreground"> */}
        <p className="mt-2 text-lg text-muted-foreground">
        Enter your reg — we will fetch the bikes details automatically.
      </p>

      {/* <div className="mt-5 space-y-4"> */}
        <div className="mt-6 space-y-6">
        {/* Registration + lookup */}
        <div>
          {/* <label className="mb-1 block text-xs font-medium uppercase tracking-wider text-muted-foreground">
            Registration *
          </label> */}
          <label className={labelClass}>
               Registration *
          </label>
          <div className="flex gap-2">
            <input
              required
              value={reg}
              onChange={(e) => {
                setReg(e.target.value.toUpperCase());
                setVehicle(null);
                setLookupError(null);
              }}
              placeholder="AB12 CDE"
              // className="min-w-0 flex-1 rounded-md border border-input bg-background px-2 py-3 text-center font-display text-lg uppercase tracking-widest placeholder:text-muted-foreground/60 focus:border-primary focus:outline-none focus:ring-2 focus:ring-primary/30 sm:px-4 sm:text-2xl"
              className={`${controlClass} min-w-0 flex-1 text-center font-display uppercase tracking-widest text-2xl`}
            />
            <button
              type="button"
              // onClick={handleLookup}
              // dodadeno za da ne se vrati klikot kako registracija
              onClick={() => handleLookup()}
              disabled={lookupLoading || !reg.trim()}
              // className="group shrink-0 rounded-md bg-primary px-3 py-3 font-semibold text-primary-foreground transition-all hover:brightness-110 disabled:opacity-90 sm:px-4 sm:text-sm"
              className="inline-flex h-14 shrink-0 items-center justify-center rounded-lg bg-primary px-5 text-lg font-bold text-primary-foreground hover:brightness-110 disabled:opacity-70"
            >
              {lookupLoading ? <Loader2 className="h-4 w-4 animate-spin" /> : "Look up"}
            </button>
          </div>
          {lookupError && (
            // <p className="mt-2 flex items-center gap-1.5 text-xs text-destructive">
            <p className="mt-2 flex items-center gap-2 text-base font-medium text-destructive">
              {/* <AlertCircle className="h-3.5 w-3.5" />  */}
              <AlertCircle className="h-5 w-5 shrink-0" />
              {lookupError}
            </p>
          )}
        </div>

        {vehicle && (
          // <div className="rounded-md border border-primary/30 bg-primary/5 p-4">
          <div className="rounded-lg border-2 border-primary bg-primary/10 p-4">
            {/* <p className="mb-2 text-xs font-semibold uppercase tracking-wider text-primary"> */}
            <p className="mb-2 text-base font-bold text-primary-ink">
              We found your bike
            </p>
            {/* <div className="grid grid-cols-2 gap-x-4 gap-y-1 text-sm"> */}
              <div className="grid grid-cols-2 gap-x-4 gap-y-1 text-base">
              {vehicle.make && <Row label="Make" value={vehicle.make} />}
              {vehicle.yearOfManufacture && (
                <Row label="Year" value={String(vehicle.yearOfManufacture)} />
              )}
              {vehicle.colour && <Row label="Colour" value={vehicle.colour} />}
              {vehicle.engineCapacity && (
                <Row label="Engine" value={`${vehicle.engineCapacity}cc`} />
              )}
              {vehicle.fuelType && <Row label="Fuel" value={vehicle.fuelType} />}
              {vehicle.motStatus && <Row label="MOT" value={vehicle.motStatus} />}
              {vehicle.taxStatus && <Row label="Tax" value={vehicle.taxStatus} />}
              {vehicle.monthOfFirstRegistration && ( <Row label="First Registration" value={vehicle.monthOfFirstRegistration} /> )} {vehicle.dateOfLastV5CIssued && ( <Row label="Last V5C Issued" value={vehicle.dateOfLastV5CIssued} /> )}
            </div>
          </div>
        )}
        <Field
          label="Model (optional)"
          value={model}
          onChange={setModel}
          placeholder="e.g. CBF125, GSX-R1000, Street Triple"
        />
        <div className="grid gap-6 md:grid-cols-2">
          <Field
            label="Mileage *"
            required
            value={mileage}
            onChange={setMileage}
            placeholder="e.g. 12,450"
          />
          <div>
            {/* <label className="mb-1 block text-xs font-medium uppercase tracking-wider text-muted-foreground">
              Condition *
            </label> */}
            <label className={labelClass}>
    Condition *
  </label>
            <select
              required
              value={condition}
              onChange={(e) => setCondition(e.target.value as (typeof CONDITIONS)[number])}
              // className="w-full rounded-md border border-input bg-background px-4 py-3 text-sm focus:border-lime-500 focus:outline-none focus:ring-2 focus:ring-lime-500/30 text-white appearance-none"
              // className={`${controlClass} appearance-none`}
              className={`${controlClass}`}
            >
              <option value="">Select…</option>
              {CONDITIONS.map((c) => (
                <option key={c} value={c}>{c}</option>
              ))}
            </select>
          </div>
        </div>

       <div className="grid gap-6 md:grid-cols-2">
  <div>
    {/* <label className="mb-1 block text-xs font-medium uppercase tracking-wider text-muted-foreground">
      When are you looking to sell? *
    </label> */}
    <label className={labelClass}>
      When are you looking to sell? *
    </label>
    <select
      required
      value={sellTiming}
      onChange={(e) => setSellTiming(e.target.value as (typeof SELL_TIMINGS)[number])}
      // className="w-full rounded-md border border-input bg-background px-4 py-3 text-sm focus:border-lime-500 focus:outline-none focus:ring-2 focus:ring-lime-500/30 text-white appearance-none"
      // className={`${controlClass} appearance-none`}
      className={`${controlClass}`}
    >
      <option value="">Select…</option>
      {SELL_TIMINGS.map((t) => (
        <option key={t} value={t}>{t}</option>
      ))}
    </select>
  </div>
  <div>
    {/* <label className="mb-1 block text-xs font-medium uppercase tracking-wider text-muted-foreground">
      How much are you looking for? *
    </label> */}
    <label className={labelClass}>
      How much are you looking for? *
    </label>
    <input
      required
      value={priceExpectation}
      onChange={(e) => setPriceExpectation(e.target.value)}
      placeholder="e.g. £2,500"
      // className="w-full rounded-md border border-input bg-background px-4 py-3 text-sm focus:border-lime-500 focus:outline-none focus:ring-2 focus:ring-lime-500/30 text-white"
      className={controlClass}
    />
  </div>
</div>

        <div className="grid gap-6 md:grid-cols-2">
          <Field label="Your name *" required value={name} onChange={setName} />
          <Field label="Phone *" required type="tel" value={phone} onChange={setPhone} />
          <Field label="Email *" required type="email" value={email} onChange={setEmail} />
          <Field label="Postcode *" required value={postcode} onChange={setPostcode} />
        </div>

        <div>
          {/* <label className="mb-1 block text-xs font-medium uppercase tracking-wider text-muted-foreground">
            Anything we should know? (optional)
          </label> */}
          <label className={labelClass}>
    Anything we should know? (optional)
  </label>
          <textarea
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
            rows={3}
            placeholder="Modifications, service history, damage…"
            // className="w-full rounded-md border border-input bg-background px-4 py-3 text-sm focus:border-primary focus:outline-none focus:ring-2 focus:ring-primary/30"
            className={`${controlClass} h-auto py-3`}
          />
        </div>

        {/* NEW: Слики (optional, до 5, max 3MB секоја) */}
        <div>
          {/* <label className="mb-1 block text-xs font-medium uppercase tracking-wider text-muted-foreground">
            Photos (optional — up to {MAX_IMAGES}, max 1.5MB each)
          </label> */}
          <label className={labelClass}>
    Photos (optional — up to {MAX_IMAGES}, max 1.5MB each)
  </label>

          {imageBusy && (
  <p className="mb-2 text-xs text-muted-foreground">
    Compressing photos...
  </p>
)}

          {images.length > 0 && (
  <div className="mb-2 grid grid-cols-3 gap-2 sm:grid-cols-5">
    {images.map((img, idx) => (
      <div
        key={idx}
        className="group relative aspect-square overflow-hidden rounded-md border border-border bg-background"
      >
        <img src={img.dataUrl} alt={img.name} className="h-full w-full object-cover" />
        <button
          type="button"
          onClick={() => removeImage(idx)}
          // className="absolute right-1 top-1 rounded-full bg-background/80 p-1 text-foreground opacity-0 transition-opacity group-hover:opacity-100 hover:bg-destructive hover:text-destructive-foreground"
          //  className="absolute right-1 top-1 rounded-full bg-background/90 p-1 text-foreground opacity-100 transition-opacity hover:bg-destructive hover:text-destructive-foreground md:opacity-0 md:group-hover:opacity-100"
          // x sekogas vidliv 
          className="absolute right-1 top-1 rounded-full bg-background/90 p-1 text-foreground transition-colors hover:bg-destructive hover:text-destructive-foreground"
          aria-label="Remove photo"
        >
          <X className="h-3 w-3" />
        </button>
        <span className="absolute bottom-0 left-0 right-0 bg-background/70 px-1 py-0.5 text-[10px] text-muted-foreground">
          {img.sizeKb} KB
        </span>
      </div>
    ))}
  </div>
)}

          {images.length < MAX_IMAGES && (
            // <label className="flex cursor-pointer items-center justify-center gap-2 rounded-md border border-dashed border-input bg-background px-4 py-3 text-sm text-muted-foreground hover:border-primary hover:text-primary">
//             <label className="
// flex cursor-pointer items-center justify-center gap-2 rounded-md border border-dashed border-primary/40 bg-primary/5 px-4 py-3 text-sm text-primary transition-colors hover:border-primary hover:bg-primary/10 ">
            <label className="flex h-16 cursor-pointer items-center justify-center gap-3 rounded-lg border-2 border-dashed border-primary-ink bg-primary/10 px-4 text-lg font-semibold text-primary-ink hover:bg-primary/20">
              <ImagePlus className="h-4 w-4" />
              <span>Add photos of your bike</span>
              <input
                type="file"
                accept="image/*"
                multiple
                className="hidden"
                onChange={(e) => {
                  handleFiles(e.target.files);
                  e.target.value = "";
                }}
              />
            </label>
          )}

          {imageError && (
            // <p className="mt-2 flex items-center gap-1.5 text-xs text-destructive">
            <p className="mt-2 flex items-center gap-2 text-base font-medium text-destructive">
              {/* <AlertCircle className="h-3.5 w-3.5" />  */}
              <AlertCircle className="h-5 w-5 shrink-0" />
              {imageError}
            </p>
          )}
        </div>

        {submitError && (
          // <p className="flex items-center gap-1.5 text-xs text-destructive">
          <p className="flex items-center gap-2 text-base font-medium text-destructive">
            <AlertCircle className="h-5 w-5 shrink-0" /> {submitError}
          </p>
        )}

        <button
          type="submit"
          disabled={submitting}
          // className="group flex w-full items-center justify-center gap-2 rounded-md bg-primary px-6 py-3 font-semibold text-primary-foreground transition-all hover:shadow-glow disabled:opacity-60"
          className="group flex h-16 w-full items-center justify-center gap-3 rounded-lg bg-primary px-6 text-xl font-bold text-primary-foreground hover:brightness-110 disabled:opacity-60"
        >
          {submitting ? (
            <><Loader2 className="h-6 w-6 animate-spin" /> Sending…</>
          ) : (
            <>Get My Quote <ArrowRight className="h-6 w-6 transition-transform group-hover:translate-x-1" /></>
          )}
        </button>

        {/* <p className="mt-3 text-center text-xs text-neutral-400"> */}
         <p className="mt-3 text-center text-base text-muted-foreground">
          By submitting you agree we may contact you about your motorbike. See our{" "}
         <a href="/privacy" className="underline">Privacy Policy</a>.
      </p>


        {/* <p className="text-center text-xs text-muted-foreground"> */}
        <p className="text-center text-base text-muted-foreground">
          We will contact you as soon as possible — usually within 30 minutes.
        </p>
      </div>
    </form>
  );
}

function Row({ label, value }: { label: string; value: string }) {
  return (
    <>
      <span className="text-muted-foreground">{label}</span>
      {/* <span className="text-right font-medium">{value}</span> */}
      <span className="text-right font-semibold text-foreground">{value}</span>
    </>
  );
}

function Field({
  label, value, onChange, required, type = "text", placeholder,
}: {
  label: string;
  value: string;
  onChange: (v: string) => void;
  required?: boolean;
  type?: string;
  placeholder?: string;
}) {
  return (
    <div>
      {/* <label className="mb-1 block text-xs font-medium uppercase tracking-wider text-muted-foreground">
        {label}
      </label> */}
      <label className={labelClass}>
        {label}
      </label>
      <input
        required={required}
        type={type}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        placeholder={placeholder}
        // className="w-full rounded-md border border-input bg-background px-4 py-3 text-sm focus:border-primary focus:outline-none focus:ring-2 focus:ring-primary/30"
        className={controlClass}
      />
    </div>
  );
}