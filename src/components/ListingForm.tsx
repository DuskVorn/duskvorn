"use client";

import { useState, useRef } from "react";
import { X, ImagePlus, Video, Loader2 } from "lucide-react";
import { useLanguage } from "@/contexts/LanguageContext";
import { useUploadThing } from "@/lib/uploadthing-client";
import { CATEGORY_META, LISTING_CATEGORIES, type ListingCategory } from "@/lib/marketplace";
import { specialistCopy, specialistOptionLabel, type SpecialistCopyKey } from "@/lib/marketplace-specialist-translations";

export interface ListingFormValues {
  category: ListingCategory | "";
  title: string;
  description: string;
  priceOnRequest: boolean;
  price: string;
  currency: string;
  location: string;
  imageUrls: string[];
  videoUrl: string | null;
  domainDetails: Record<string, string | boolean>;
}

interface ListingFormProps {
  initialValues?: Partial<ListingFormValues>;
  onSubmit: (values: ListingFormValues) => Promise<void>;
  submitting: boolean;
  submitLabel: string;
  submittingLabel: string;
}

export default function ListingForm({
  initialValues,
  onSubmit,
  submitting,
  submitLabel,
  submittingLabel,
}: ListingFormProps) {
  const { t, language } = useLanguage();

  const [category, setCategory] = useState<ListingCategory | "">(initialValues?.category || "");
  const [title, setTitle] = useState(initialValues?.title || "");
  const [description, setDescription] = useState(initialValues?.description || "");
  const [priceOnRequest, setPriceOnRequest] = useState(initialValues?.priceOnRequest || false);
  const [price, setPrice] = useState(initialValues?.price || "");
  const [currency, setCurrency] = useState(initialValues?.currency || "USD");
  const [location, setLocation] = useState(initialValues?.location || "");
  const [imageUrls, setImageUrls] = useState<string[]>(initialValues?.imageUrls || []);
  const [videoUrl, setVideoUrl] = useState<string | null>(initialValues?.videoUrl || null);
  const [domainDetails, setDomainDetails] = useState<Record<string, string | boolean>>({});
  const [uploadingImages, setUploadingImages] = useState(false);
  const [uploadingVideo, setUploadingVideo] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const imageInputRef = useRef<HTMLInputElement>(null);
  const videoInputRef = useRef<HTMLInputElement>(null);

  const { startUpload: startImageUpload } = useUploadThing("listingMedia", {
    onClientUploadComplete: (files) => {
      setImageUrls((prev) => [...prev, ...(files?.map((f) => f.ufsUrl) || [])]);
      setUploadingImages(false);
    },
    onUploadError: (err) => {
      setError(err.message);
      setUploadingImages(false);
    },
  });

  const { startUpload: startVideoUpload } = useUploadThing("listingMedia", {
    onClientUploadComplete: (files) => {
      if (files?.[0]) setVideoUrl(files[0].ufsUrl);
      setUploadingVideo(false);
    },
    onUploadError: (err) => {
      setError(err.message);
      setUploadingVideo(false);
    },
  });

  const handleImageSelect = (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(e.target.files || []);
    if (files.length === 0) return;
    setUploadingImages(true);
    setError(null);
    startImageUpload(files);
    if (imageInputRef.current) imageInputRef.current.value = "";
  };

  const handleVideoSelect = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploadingVideo(true);
    setError(null);
    startVideoUpload([file]);
    if (videoInputRef.current) videoInputRef.current.value = "";
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    if (!category) {
      setError(t("marketplace.errCategoryRequired"));
      return;
    }
    if (imageUrls.length === 0) {
      setError(t("marketplace.errPhotoRequired"));
      return;
    }

    try {
      await onSubmit({
        category,
        title,
        description,
        priceOnRequest,
        price,
        currency,
        location,
        imageUrls,
        videoUrl,
        domainDetails,
      });
    } catch (err) {
      console.error("Error submitting listing form:", err);
      setError(err instanceof Error ? err.message : t("marketplace.errCreateFailed"));
    }
  };

  return (
    <form onSubmit={handleSubmit} className="mx-auto w-full min-w-0 max-w-5xl space-y-6">
      <div>
        <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
          {t("marketplace.category")}
        </label>
        <select
          value={category}
          onChange={(e) => { setCategory(e.target.value as ListingCategory); setDomainDetails({}); }}
          className="box-border block min-h-11 w-full min-w-0 max-w-full rounded-xl border border-gray-300 bg-white px-4 py-2.5 text-gray-900 shadow-sm outline-none transition focus:border-duskvorn-red focus:ring-2 focus:ring-duskvorn-red/15 dark:border-gray-600 dark:bg-gray-800 dark:text-white"
          required
        >
          <option value="">{t("marketplace.selectCategory")}</option>
          {LISTING_CATEGORIES.map((c) => (
            <option key={c} value={c}>
              {t(CATEGORY_META[c].labelKey)}
            </option>
          ))}
        </select>
      </div>

      {category && ["LUXURY_CARS", "LUXURY_REAL_ESTATE", "DIAMONDS", "PRIVATE_AIRCRAFT"].includes(category) && (
        <section className="relative w-full min-w-0 space-y-6 overflow-hidden rounded-3xl border border-slate-200 bg-gradient-to-br from-white via-slate-50 to-slate-100 p-5 shadow-[0_18px_48px_rgba(15,23,42,0.08)] dark:border-white/10 dark:from-[#171b25] dark:via-[#10141d] dark:to-[#0b0e14] dark:shadow-[0_18px_48px_rgba(0,0,0,0.32)] sm:p-6">
          <div className="border-b border-slate-200 pb-4 dark:border-slate-700/80">
            <p className="mb-1 text-[11px] font-semibold uppercase tracking-[0.18em] text-duskvorn-red">DuskVorn Market Plus</p>
            <h2 className="text-xl font-semibold tracking-tight text-gray-950 dark:text-white">{specialistCopy(language, "specifications")}</h2>
            <p className="mt-1.5 max-w-2xl text-sm leading-6 text-gray-600 dark:text-gray-400">{specialistCopy(language, "specificationsHelp")}</p>
          </div>
          {category === "LUXURY_CARS" && (
            <div className="grid w-full min-w-0 grid-cols-1 gap-x-8 gap-y-5 lg:grid-cols-2">
              {[
                ["makeName","make",true],["modelName","model",true],["variantName","variant",false],
                ["registrationYear","registrationYear",false],["mileageKm","mileage",false],
                ["condition","condition",false],
                ["drivetrain","drivetrain",false],["bodyType","bodyType",false],["engineDisplacementCc","engine",false],
                ["powerKw","power",false],["consumptionL100Km","consumption",false],
                ["co2GKm","emissions",false],["batteryKwh","battery",false],["electricRangeKm","electricRange",false],
                ["chargingPowerKw","chargingPower",false],["sellerType","sellerType",false],
              ].map(([key,label,required]) => (
                <label key={String(key)} className="block min-w-0 text-sm text-gray-700 dark:text-gray-300">
                  {specialistCopy(language, String(label) as SpecialistCopyKey)}{required ? " *" : ""}
                  <input required={Boolean(required)} type={["registrationYear","mileageKm","engineDisplacementCc","powerKw","consumptionL100Km","co2GKm","batteryKwh","electricRangeKm","chargingPowerKw"].includes(String(key)) ? "number" : "text"} step={String(key)==="consumptionL100Km" || String(key)==="batteryKwh" || String(key)==="chargingPowerKw" ? "0.01" : "1"} min="0"
                    value={String(domainDetails[String(key)] ?? "")}
                    onChange={(e) => setDomainDetails((v) => ({...v,[String(key)]:e.target.value}))}
                    className="mt-2 box-border block min-h-11 w-full min-w-0 max-w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-slate-900 shadow-sm outline-none transition focus:border-duskvorn-red focus:ring-2 focus:ring-duskvorn-red/15 dark:border-slate-700 dark:bg-slate-800/90 dark:text-slate-100"/>
                </label>
              ))}
              {([
                ["fuelType","fuel",["PETROL","DIESEL","HYBRID","PLUGIN_HYBRID","ELECTRIC","LPG","CNG"]],
                ["transmission","transmission",["MANUAL","AUTOMATIC","SEMI_AUTOMATIC"]],
              ] as const).map(([key,label,options]) => (
                <label key={key} className="block min-w-0 text-sm text-gray-700 dark:text-gray-300">
                  {specialistCopy(language, label)}
                  <select value={String(domainDetails[key] ?? "")} onChange={(e) => setDomainDetails((v) => ({...v,[key]:e.target.value}))} className="mt-2 box-border block min-h-11 w-full min-w-0 max-w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-slate-900 dark:border-slate-700 dark:bg-slate-800/90 dark:text-slate-100">
                    <option value="">{specialistCopy(language, "choose")}</option>
                    {options.map((option) => <option key={option} value={option}>{specialistOptionLabel(language, option)}</option>)}
                  </select>
                </label>
              ))}
              {(["leasingAvailable","financingAvailable"] as const).map((key) => (
                <label key={key} className="flex items-center gap-2 text-sm text-gray-700 dark:text-gray-300">
                  <input type="checkbox" checked={domainDetails[key] === true} onChange={(e) => setDomainDetails((v) => ({...v,[key]:e.target.checked}))}/>
                  {specialistCopy(language, key === "leasingAvailable" ? "leasing" : "financing")}
                </label>
              ))}
            </div>
          )}
          {category === "LUXURY_REAL_ESTATE" && (
            <div className="grid min-w-0 grid-cols-1 gap-x-6 gap-y-6 sm:grid-cols-2">
              <label className="block min-w-0 text-sm">{specialistCopy(language, "transaction")} *
                <select required value={String(domainDetails.transactionType ?? "")} onChange={e=>setDomainDetails(v=>({...v,transactionType:e.target.value}))} className="mt-2 box-border block min-h-11 w-full min-w-0 max-w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-slate-900 shadow-sm outline-none transition focus:border-duskvorn-red focus:ring-2 focus:ring-duskvorn-red/15 dark:border-slate-700 dark:bg-slate-800/90 dark:text-slate-100"><option value="">{specialistCopy(language, "choose")}</option><option value="SALE">{specialistOptionLabel(language, "SALE")}</option><option value="RENT">{specialistOptionLabel(language, "RENT")}</option></select>
              </label>
              <label className="block min-w-0 text-sm">{specialistCopy(language, "propertyType")} *
                <select required value={String(domainDetails.propertyType ?? "")} onChange={e=>setDomainDetails(v=>({...v,propertyType:e.target.value}))} className="mt-2 box-border block min-h-11 w-full min-w-0 max-w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-slate-900 shadow-sm outline-none transition focus:border-duskvorn-red focus:ring-2 focus:ring-duskvorn-red/15 dark:border-slate-700 dark:bg-slate-800/90 dark:text-slate-100"><option value="">{specialistCopy(language, "choose")}</option>{["APARTMENT","HOUSE","VILLA","PENTHOUSE","LAND","COMMERCIAL","PARKING","OTHER"].map(x=><option key={x} value={x}>{specialistOptionLabel(language, x)}</option>)}</select>
              </label>
              {[
                ["livingAreaSqm","livingArea"],["plotAreaSqm","plotArea"],["roomCount","rooms"],["bedroomCount","bedrooms"],
                ["bathroomCount","bathrooms"],["constructionYear","constructionYear"],["condition","condition"],["floor","floor"],
                ["totalFloors","totalFloors"],["parkingSpaces","parking"],["heatingType","heating"],["energyRating","energyRating"],
                ["monthlyCharges","monthlyCharges"],["depositAmount","deposit"],["availableFrom","availableFrom"],["latitude","latitude"],["longitude","longitude"],
                ["virtualTourUrl","virtualTour"],
              ].map(([key,label])=><label key={key} className="block min-w-0 text-sm">{specialistCopy(language, label as SpecialistCopyKey)}<input type={["livingAreaSqm","plotAreaSqm","roomCount","monthlyCharges","depositAmount","latitude","longitude"].includes(key)?"number":key==="availableFrom"?"date":"text"} step="0.01" value={String(domainDetails[key]??"")} onChange={e=>setDomainDetails(v=>({...v,[key]:e.target.value}))} className="mt-2 box-border block min-h-11 w-full min-w-0 max-w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-slate-900 shadow-sm outline-none transition focus:border-duskvorn-red focus:ring-2 focus:ring-duskvorn-red/15 dark:border-slate-700 dark:bg-slate-800/90 dark:text-slate-100"/></label>)}
            </div>
          )}
          {category === "DIAMONDS" && (
            <div className="grid min-w-0 grid-cols-1 gap-x-6 gap-y-6 sm:grid-cols-2">
              <label className="block min-w-0 text-sm">{specialistCopy(language, "origin")} *
                <select required value={String(domainDetails.originType??"")} onChange={e=>setDomainDetails(v=>({...v,originType:e.target.value}))} className="mt-2 box-border block min-h-11 w-full min-w-0 max-w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-slate-900 shadow-sm outline-none transition focus:border-duskvorn-red focus:ring-2 focus:ring-duskvorn-red/15 dark:border-slate-700 dark:bg-slate-800/90 dark:text-slate-100"><option value="">{specialistCopy(language, "choose")}</option><option value="NATURAL">{specialistOptionLabel(language, "NATURAL")}</option><option value="LAB_GROWN">{specialistOptionLabel(language, "LAB_GROWN")}</option></select>
              </label>
              <label className="block min-w-0 text-sm">{specialistCopy(language, "shape")} *
                <select required value={String(domainDetails.shape??"")} onChange={e=>setDomainDetails(v=>({...v,shape:e.target.value}))} className="mt-2 box-border block min-h-11 w-full min-w-0 max-w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-slate-900 shadow-sm outline-none transition focus:border-duskvorn-red focus:ring-2 focus:ring-duskvorn-red/15 dark:border-slate-700 dark:bg-slate-800/90 dark:text-slate-100"><option value="">{specialistCopy(language, "choose")}</option>{["ROUND","OVAL","PRINCESS","CUSHION","EMERALD","PEAR","RADIANT","ASSCHER","MARQUISE","HEART"].map(x=><option key={x} value={x}>{specialistOptionLabel(language, x)}</option>)}</select>
              </label>
              {[
                ["carat","carat",true],["colorGrade","colorGrade",false],["clarityGrade","clarityGrade",false],["cutGrade","cutGrade",false],
                ["polishGrade","polish",false],["symmetryGrade","symmetry",false],["fluorescence","fluorescence",false],
                ["lengthMm","length",false],["widthMm","width",false],["depthMm","depth",false],
                ["certificateIssuer","certificateIssuer",false],["certificateNumber","certificateNumber",false],["certificateReportDate","reportDate",false],
                ["treatmentDisclosure","treatment",false],
              ].map(([key,label,required])=><label key={String(key)} className="block min-w-0 text-sm">{specialistCopy(language, String(label) as SpecialistCopyKey)}{required?" *":""}<input required={Boolean(required)} type={String(key)==="certificateReportDate"?"date":["carat","lengthMm","widthMm","depthMm"].includes(String(key))?"number":"text"} step="0.001" min="0" value={String(domainDetails[String(key)]??"")} onChange={e=>setDomainDetails(v=>({...v,[String(key)]:e.target.value}))} className="mt-2 box-border block min-h-11 w-full min-w-0 max-w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-slate-900 shadow-sm outline-none transition focus:border-duskvorn-red focus:ring-2 focus:ring-duskvorn-red/15 dark:border-slate-700 dark:bg-slate-800/90 dark:text-slate-100"/></label>)}
              <p className="sm:col-span-2 text-xs text-amber-700 dark:text-amber-300">{specialistCopy(language, "certificateNotice")}</p>
            </div>
          )}
          {category === "PRIVATE_AIRCRAFT" && (
            <div className="grid min-w-0 grid-cols-1 gap-x-6 gap-y-6 sm:grid-cols-2">
              <label className="block min-w-0 text-sm">{specialistCopy(language, "offerType")} *
                <select required value={String(domainDetails.offerType??"")} onChange={e=>setDomainDetails(v=>({...v,offerType:e.target.value}))} className="mt-2 box-border block min-h-11 w-full min-w-0 max-w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-slate-900 shadow-sm outline-none transition focus:border-duskvorn-red focus:ring-2 focus:ring-duskvorn-red/15 dark:border-slate-700 dark:bg-slate-800/90 dark:text-slate-100"><option value="">{specialistCopy(language, "choose")}</option><option value="SALE">{specialistOptionLabel(language, "SALE")}</option><option value="CHARTER">{specialistOptionLabel(language, "CHARTER")}</option><option value="EMPTY_LEG">{specialistOptionLabel(language, "EMPTY_LEG")}</option></select>
              </label>
              {[
                ["manufacturer","manufacturer",true],["model","aircraftModel",true],["modelYear","modelYear",false],["passengerCapacity","passengerCapacity",false],
                ["rangeNm","range",false],["cruiseSpeedKnots","cruiseSpeed",false],["baggageCapacityCuFt","baggage",false],
                ["cabinConfiguration","cabin",false],["baseAirportIata","baseAirport",false],["operatingRegion","operatingRegion",false],
                ["operatorName","operator",false],["availabilityNotes","availability",false],
              ].map(([key,label,required])=><label key={String(key)} className="block min-w-0 text-sm">{specialistCopy(language, String(label) as SpecialistCopyKey)}{required?" *":""}<input required={Boolean(required)} type={["modelYear","passengerCapacity","rangeNm","cruiseSpeedKnots","baggageCapacityCuFt"].includes(String(key))?"number":"text"} min="0" value={String(domainDetails[String(key)]??"")} onChange={e=>setDomainDetails(v=>({...v,[String(key)]:e.target.value}))} className="mt-2 box-border block min-h-11 w-full min-w-0 max-w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-slate-900 shadow-sm outline-none transition focus:border-duskvorn-red focus:ring-2 focus:ring-duskvorn-red/15 dark:border-slate-700 dark:bg-slate-800/90 dark:text-slate-100"/></label>)}
              <p className="sm:col-span-2 text-xs text-gray-500">{specialistCopy(language, "charterNotice")}</p>
            </div>
          )}
        </section>
      )}
      <div>
        <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
          {t("marketplace.listingTitle")}
        </label>
        <input
          value={title}
          onChange={(e) => setTitle(e.target.value)}
          maxLength={150}
          className="w-full px-4 py-2 border border-gray-300 dark:border-gray-600 rounded-lg bg-white dark:bg-gray-800 text-gray-900 dark:text-white"
          required
        />
      </div>

      <div>
        <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
          {t("marketplace.description")}
        </label>
        <textarea
          value={description}
          onChange={(e) => setDescription(e.target.value)}
          maxLength={5000}
          rows={6}
          className="box-border block min-h-32 w-full min-w-0 max-w-full resize-y rounded-xl border border-gray-300 bg-white px-4 py-3 text-gray-900 shadow-sm outline-none transition focus:border-duskvorn-red focus:ring-2 focus:ring-duskvorn-red/15 dark:border-gray-600 dark:bg-gray-800 dark:text-white"
          required
        />
      </div>

      <div className="grid min-w-0 grid-cols-1 gap-4 sm:grid-cols-2">
        <div>
          <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
            {t("marketplace.price")}
          </label>
          <input
            type="number"
            min={0}
            value={price}
            onChange={(e) => setPrice(e.target.value)}
            disabled={priceOnRequest}
            className="box-border block min-h-11 w-full min-w-0 max-w-full rounded-xl border border-gray-300 bg-white px-4 py-2.5 text-gray-900 shadow-sm outline-none transition focus:border-duskvorn-red focus:ring-2 focus:ring-duskvorn-red/15 dark:border-gray-600 dark:bg-gray-800 dark:text-white disabled:opacity-50"
            required={!priceOnRequest}
          />
        </div>
        <div>
          <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
            {t("marketplace.currency")}
          </label>
          <select
            value={currency}
            onChange={(e) => setCurrency(e.target.value)}
            disabled={priceOnRequest}
            className="w-full px-4 py-2 border border-gray-300 dark:border-gray-600 rounded-lg bg-white dark:bg-gray-800 text-gray-900 dark:text-white disabled:opacity-50"
          >
            {["USD", "EUR", "CHF", "GBP", "AED"].map((c) => (
              <option key={c} value={c}>
                {c}
              </option>
            ))}
          </select>
        </div>
      </div>
      <label className="flex items-center gap-2 text-sm text-gray-700 dark:text-gray-300">
        <input
          type="checkbox"
          checked={priceOnRequest}
          onChange={(e) => setPriceOnRequest(e.target.checked)}
          className="rounded"
        />
        {t("marketplace.priceOnRequestLabel")}
      </label>

      <div>
        <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
          {t("marketplace.location")}
        </label>
        <input
          value={location}
          onChange={(e) => setLocation(e.target.value)}
          placeholder={t("marketplace.locationPlaceholder")}
          className="w-full px-4 py-2 border border-gray-300 dark:border-gray-600 rounded-lg bg-white dark:bg-gray-800 text-gray-900 dark:text-white"
        />
      </div>

      <div>
        <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-2">
          {t("marketplace.photos")}
        </label>
        <div className="flex flex-wrap gap-2 mb-2">
          {imageUrls.map((url, i) => (
            <div key={i} className="relative w-20 h-20 rounded-lg overflow-hidden">
              <img src={url} alt="" className="w-full h-full object-cover" />
              <button
                type="button"
                onClick={() => setImageUrls((prev) => prev.filter((_, idx) => idx !== i))}
                aria-label={t("comment.removeAttachment")}
                className="absolute top-0.5 end-0.5 bg-black/60 text-white rounded-full p-2"
              >
                <X className="w-3 h-3" />
              </button>
            </div>
          ))}
          <button
            type="button"
            onClick={() => imageInputRef.current?.click()}
            disabled={uploadingImages}
            aria-label={t("comment.addImage")}
            className="w-20 h-20 flex items-center justify-center border-2 border-dashed border-gray-300 dark:border-gray-600 rounded-lg text-gray-400 hover:border-duskvorn-red hover:text-duskvorn-red transition"
          >
            {uploadingImages ? <Loader2 className="w-5 h-5 animate-spin" /> : <ImagePlus className="w-5 h-5" />}
          </button>
        </div>
        <input
          ref={imageInputRef}
          type="file"
          accept="image/*"
          multiple
          onChange={handleImageSelect}
          className="hidden"
        />
      </div>

      <div>
        <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-2">
          {t("marketplace.videoOptional")}
        </label>
        {videoUrl ? (
          <div className="relative">
            <video src={videoUrl} controls className="w-full max-h-64 rounded-lg" />
            <button
              type="button"
              onClick={() => setVideoUrl(null)}
              aria-label={t("comment.removeAttachment")}
              className="absolute top-2 end-2 bg-black/60 text-white rounded-full p-1"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        ) : (
          <button
            type="button"
            onClick={() => videoInputRef.current?.click()}
            disabled={uploadingVideo}
            className="flex items-center gap-2 px-4 py-2 border border-gray-300 dark:border-gray-600 rounded-lg hover:bg-gray-50 dark:hover:bg-gray-800 transition text-sm"
          >
            {uploadingVideo ? <Loader2 className="w-4 h-4 animate-spin" /> : <Video className="w-4 h-4" />}
            {t("marketplace.addVideo")}
          </button>
        )}
        <input
          ref={videoInputRef}
          type="file"
          accept="video/*"
          onChange={handleVideoSelect}
          className="hidden"
        />
      </div>

      {error && <p className="text-sm text-red-600 dark:text-red-400">{error}</p>}

      <p className="text-xs text-gray-400 dark:text-gray-500">{t("marketplace.moderationNote")}</p>

      <button
        type="submit"
        disabled={submitting || uploadingImages || uploadingVideo}
        className="w-full bg-duskvorn-red text-white py-3 rounded-lg font-semibold hover:bg-red-600 disabled:opacity-50 transition"
      >
        {submitting ? submittingLabel : submitLabel}
      </button>
    </form>
  );
}
