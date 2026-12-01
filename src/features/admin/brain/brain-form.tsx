"use client";

import type { ChangeEvent } from "react";
import { Building2, CheckCircle2, CircleHelp, Languages, ListChecks, MessageSquare, Phone, Plus, ShieldCheck, Tag, Trash2 } from "lucide-react";
import { Badge, Button, Card, CardHeader, EmptyState, FormField, x } from "@/features/admin/x/components/ui";
import { cn } from "@/lib/utils/cn";
import { BRAIN_LIMITS, type BrainProfile } from "./brain-api";

interface EditorProps { profile: BrainProfile; onChange: (profile: BrainProfile) => void }
function TextField({ id, label, value, onChange, max, hint, placeholder, rows, type = "text", showCount = true }: {
  id: string; label: string; value: string; onChange: (value: string) => void; max?: number; hint?: string; placeholder?: string; rows?: number; type?: "text" | "tel" | "email" | "url"; showCount?: boolean;
}) {
  const shared = { id, value, maxLength: max, placeholder, onChange: (event: ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => onChange(event.target.value) };
  return <FormField htmlFor={id} label={label} hint={hint} counter={max && showCount ? { value: value.length, max } : undefined}>
    {rows ? <textarea {...shared} rows={rows} className={cn(x.textarea, "resize-y disabled:bg-[#F6F8FB] disabled:text-[#98A2B3]")} /> : <input {...shared} type={type} className={x.input} />}
  </FormField>;
}

export function BusinessFields({ profile, onChange }: EditorProps) {
  const set = (key: keyof BrainProfile, value: string | string[]) => onChange({ ...profile, [key]: value });
  const contact = (key: keyof BrainProfile["contact"], value: string) => onChange({ ...profile, contact: { ...profile.contact, [key]: value } });
  return <div className="grid items-start gap-3 lg:grid-cols-12">
    <Card className="lg:col-span-7">
      <CardHeader icon={Building2} title="Business overview" description="Give AI the facts it needs to describe your business accurately." />
      <div className="space-y-4 border-t border-[#EEF1F5] p-4">
        <TextField id="brain-about" label="About the business" value={profile.about} onChange={v => set("about", v)} max={BRAIN_LIMITS.about} rows={5} placeholder="What you do, who you help, and what makes your business different." />
        <TextField id="brain-audience" label="Who your customers are" value={profile.audience} onChange={v => set("audience", v)} max={BRAIN_LIMITS.audience} placeholder="e.g. Families in Delhi NCR and customers abroad" />
        <div className="grid gap-4 sm:grid-cols-2">
          <TextField id="brain-hours" label="Opening hours" value={profile.hours} onChange={v => set("hours", v)} max={BRAIN_LIMITS.hours} placeholder="e.g. Mon–Sat, 10am–7pm" />
          <TextField id="brain-areas" label="Areas served" value={profile.serviceAreas} onChange={v => set("serviceAreas", v)} max={BRAIN_LIMITS.serviceAreas} placeholder="e.g. Delhi, Noida, Ghaziabad" />
        </div>
        <TextField id="brain-offers" label="Current offers" value={profile.offers} onChange={v => set("offers", v)} max={BRAIN_LIMITS.offers} rows={3} placeholder="Add offers that are currently available." hint="Leave this empty when no offer is running." />
      </div>
    </Card>
    <div className="min-w-0 space-y-3 lg:col-span-5">
      <Card>
        <CardHeader icon={Phone} title="Contact details" description="AI shares these only when a customer asks how to reach you." />
        <div className="space-y-4 border-t border-[#EEF1F5] p-4">
          <div className="grid gap-4 sm:grid-cols-2">
            <TextField id="brain-phone" label="Phone" type="tel" value={profile.contact.phone} onChange={v => contact("phone", v)} max={30} showCount={false} placeholder="Include country code" />
            <TextField id="brain-whatsapp" label="WhatsApp" type="tel" value={profile.contact.whatsapp} onChange={v => contact("whatsapp", v)} max={30} showCount={false} placeholder="WhatsApp number" />
            <TextField id="brain-email" label="Email" type="email" value={profile.contact.email} onChange={v => contact("email", v)} max={120} showCount={false} placeholder="hello@business.com" />
            <TextField id="brain-website" label="Website" type="url" value={profile.contact.website} onChange={v => contact("website", v)} max={300} showCount={false} placeholder="https://yourwebsite.com" />
          </div>
          <TextField id="brain-address" label="Address" value={profile.contact.address} onChange={v => contact("address", v)} max={300} showCount={false} rows={2} placeholder="Business address or office location" />
        </div>
      </Card>
      <Card>
        <CardHeader icon={Languages} title="Voice & language" description="Keep replies consistent with how your business speaks." />
        <div className="space-y-4 border-t border-[#EEF1F5] p-4">
          <TextField id="brain-tone" label="Tone of voice" value={profile.tone} onChange={v => set("tone", v)} max={BRAIN_LIMITS.tone} placeholder="e.g. Warm, respectful and clear" />
          <fieldset><legend className="mb-2 text-[12.5px] font-semibold text-[#24324F]">Languages customers use</legend>
            <div className="flex flex-wrap gap-2">{["English", "Hindi", "Hinglish"].map(language => <label key={language} className={cn("flex cursor-pointer items-center gap-2 rounded-sm border px-2.5 py-2 text-[12px] transition-colors", profile.languages.includes(language) ? "border-[#D5E1FD] bg-[#EFF4FF] text-[#1D4ED8]" : "border-[#E4E9F0] bg-white text-[#3C4A66]")}>
              <input type="checkbox" className="size-3.5 accent-[#2563EB]" checked={profile.languages.includes(language)} onChange={event => set("languages", event.target.checked ? [...profile.languages, language] : profile.languages.filter(value => value !== language))} />{language}
            </label>)}</div>
          </fieldset>
        </div>
      </Card>
    </div>
  </div>;
}

export function ServicesFields({ profile, onChange }: EditorProps) {
  const add = <Button size="sm" icon={Plus} disabled={profile.services.length >= BRAIN_LIMITS.services} disabledReason={`You can add up to ${BRAIN_LIMITS.services} services.`} onClick={() => onChange({ ...profile, services: [...profile.services, { name: "", description: "", price: "" }] })}>Add service</Button>;
  return <Card>
    <CardHeader icon={Tag} title="Services & prices" description="List what you offer. AI only quotes prices you have written here." badge={<Badge>{profile.services.length}/{BRAIN_LIMITS.services}</Badge>} actions={profile.services.length ? add : undefined} />
    <div className="border-t border-[#EEF1F5]">
      {!profile.services.length ? <EmptyState icon={Tag} title="Add your first service" description="Give customers accurate answers about your services and pricing. Leave the price empty when it varies." action={add} /> : <div className="space-y-3 p-4">{profile.services.map((service, index) => {
        const update = (patch: Partial<typeof service>) => onChange({ ...profile, services: profile.services.map((item, i) => i === index ? { ...item, ...patch } : item) });
        return <div key={index} className="rounded-[8px] border border-[#E4E9F0] bg-[#FAFBFD] p-3">
          <div className="mb-2 flex items-center justify-between"><p className="text-[12px] font-semibold text-[#6B7890]">Service {index + 1}</p><Button size="iconSm" variant="ghost" aria-label={`Remove service ${index + 1}`} icon={Trash2} onClick={() => onChange({ ...profile, services: profile.services.filter((_, i) => i !== index) })} /></div>
          <div className="grid gap-3 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.6fr)_minmax(0,0.8fr)]">
            <TextField id={`brain-service-name-${index}`} label="Service name" value={service.name} onChange={v => update({ name: v })} max={BRAIN_LIMITS.serviceName} placeholder="Name of the service" />
            <TextField id={`brain-service-description-${index}`} label="Description" value={service.description} onChange={v => update({ description: v })} max={BRAIN_LIMITS.serviceDescription} placeholder="What is included?" />
            <TextField id={`brain-service-price-${index}`} label="Price" value={service.price} onChange={v => update({ price: v })} max={BRAIN_LIMITS.servicePrice} placeholder="e.g. ₹2,500 onwards" />
          </div>
        </div>;
      })}</div>}
    </div>
  </Card>;
}

export function GuidelinesFields({ profile, onChange }: EditorProps) {
  return <div className="grid items-start gap-3 lg:grid-cols-2">{(["doSay", "dontSay"] as const).map(key => {
    const preferred = key === "doSay";
    const rules = profile[key];
    const add = <Button size="sm" icon={Plus} disabled={rules.length >= BRAIN_LIMITS.rules} disabledReason={`You can add up to ${BRAIN_LIMITS.rules} rules.`} onClick={() => onChange({ ...profile, [key]: [...rules, ""] })}>Add rule</Button>;
    return <Card key={key}>
      <CardHeader icon={preferred ? CheckCircle2 : ShieldCheck} title={preferred ? "Always say / do" : "Never say / do"} description={preferred ? "Instructions AI should follow when replying to customers." : "Claims, phrases and behaviours AI should avoid."} badge={<Badge tone={preferred ? "green" : "amber"}>{rules.length}/{BRAIN_LIMITS.rules}</Badge>} actions={rules.length ? add : undefined} />
      <div className="border-t border-[#EEF1F5]">
        {!rules.length ? <EmptyState compact icon={preferred ? ListChecks : ShieldCheck} title={preferred ? "Set your reply guidelines" : "Define what to avoid"} description={preferred ? "For example: use simple language and offer booking help." : "For example: never invent a discount or promise an unconfirmed delivery date."} action={add} /> : <div className="space-y-3 p-4">{rules.map((rule, index) => <div key={index} className="flex items-start gap-2">
          <div className="min-w-0 flex-1"><TextField id={`brain-${key}-${index}`} label={`Rule ${index + 1}`} value={rule} onChange={value => onChange({ ...profile, [key]: rules.map((item, i) => i === index ? value : item) })} max={BRAIN_LIMITS.rule} placeholder={preferred ? "What should AI always do?" : "What should AI never do?"} /></div>
          <Button className="mt-6" size="icon" variant="ghost" icon={Trash2} aria-label={`Remove ${preferred ? "preferred" : "restricted"} rule ${index + 1}`} onClick={() => onChange({ ...profile, [key]: rules.filter((_, i) => i !== index) })} />
        </div>)}</div>}
      </div>
    </Card>;
  })}</div>;
}

export function FaqFields({ profile, onChange }: EditorProps) {
  const add = <Button size="sm" icon={Plus} disabled={profile.faqs.length >= BRAIN_LIMITS.faqs} disabledReason={`You can add up to ${BRAIN_LIMITS.faqs} questions.`} onClick={() => onChange({ ...profile, faqs: [...profile.faqs, { q: "", a: "" }] })}>Add question</Button>;
  return <Card>
    <CardHeader icon={CircleHelp} title="Frequently asked questions" description="Save approved answers so customers receive consistent information." badge={<Badge>{profile.faqs.length}/{BRAIN_LIMITS.faqs}</Badge>} actions={profile.faqs.length ? add : undefined} />
    <div className="border-t border-[#EEF1F5]">
      {!profile.faqs.length ? <EmptyState icon={MessageSquare} title="Add a question customers often ask" description="Include the answer you want AI to use, such as how to book, what a service includes, or your cancellation policy." action={add} /> : <div className="space-y-3 p-4">{profile.faqs.map((faq, index) => {
        const update = (patch: Partial<typeof faq>) => onChange({ ...profile, faqs: profile.faqs.map((item, i) => i === index ? { ...item, ...patch } : item) });
        return <div key={index} className="rounded-[8px] border border-[#E4E9F0] bg-[#FAFBFD] p-3">
          <div className="mb-2 flex items-center justify-between"><p className="text-[12px] font-semibold text-[#6B7890]">Question {index + 1}</p><Button size="iconSm" variant="ghost" icon={Trash2} aria-label={`Remove question ${index + 1}`} onClick={() => onChange({ ...profile, faqs: profile.faqs.filter((_, i) => i !== index) })} /></div>
          <div className="grid gap-3 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.5fr)]">
            <TextField id={`brain-question-${index}`} label="Question" value={faq.q} onChange={v => update({ q: v })} max={BRAIN_LIMITS.faqQ} placeholder="What does the customer want to know?" />
            <TextField id={`brain-answer-${index}`} label="Approved answer" value={faq.a} onChange={v => update({ a: v })} max={BRAIN_LIMITS.faqA} rows={3} placeholder="Write an accurate answer AI can use." />
          </div>
        </div>;
      })}</div>}
    </div>
  </Card>;
}
