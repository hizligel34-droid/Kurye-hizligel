import { trpc } from "@/lib/trpc";
import type { inferRouterOutputs } from "@trpc/server";
import type { AppRouter } from "../../../server/routers";
import { FormEvent, useState } from "react";
import { toast } from "sonner";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";

const SESSION_KEY = "internal-desk-session";

type HomeData = inferRouterOutputs<AppRouter>["internalDesk"]["home"];
type Draft = {
  branchId: string;
  district: string;
  neighborhood: string;
  street: string;
  buildingNo: string;
  addressDetail: string;
  product: string;
  quantity: string;
  weightKg: string;
  customerPhone: string;
  note: string;
};

const emptyDraft: Draft = {
  branchId: "",
  district: "",
  neighborhood: "",
  street: "",
  buildingNo: "",
  addressDetail: "",
  product: "",
  quantity: "1",
  weightKg: "1",
  customerPhone: "",
  note: "",
};

function money(value: number | null | undefined) {
  if (value == null) return null;
  return new Intl.NumberFormat("tr-TR", { style: "currency", currency: "TRY" }).format(value);
}

function fieldClass() {
  return "mt-1 h-11 w-full rounded-xl border border-slate-200 bg-white px-3 text-sm font-medium text-slate-900 outline-none focus:ring-2 focus:ring-orange-300";
}

function saveSession(token: string | null) {
  if (token) sessionStorage.setItem(SESSION_KEY, token);
  else sessionStorage.removeItem(SESSION_KEY);
}

export default function Reis() {
  const [hasSession, setHasSession] = useState(() => sessionStorage.getItem(SESSION_KEY) != null);
  const home = trpc.internalDesk.home.useQuery(undefined, { enabled: hasSession });
  if (!hasSession) return <ReisLogin onSuccess={token => { saveSession(token); setHasSession(true); }} />;
  if (home.isLoading || !home.data) return <main className="grid min-h-screen place-items-center bg-slate-50 text-sm font-semibold text-slate-500">Reis açılıyor</main>;
  return <ReisDesk home={home.data} onLeave={() => { saveSession(null); setHasSession(false); }} />;
}

function ReisLogin({ onSuccess }: { onSuccess: (token: string) => void }) {
  const directory = trpc.internalDesk.directory.useQuery();
  const login = trpc.internalDesk.login.useMutation();
  const [staffId, setStaffId] = useState("kadikoy-calisan");
  const [pin, setPin] = useState("");
  const staff = directory.data?.staff ?? [];

  function submit(event: FormEvent) {
    event.preventDefault();
    login.mutate({ staffId, pin }, { onSuccess: result => onSuccess(result.token), onError: error => toast.error(error.message) });
  }

  return (
    <main className="min-h-screen bg-slate-50 px-4 py-8">
      <Card className="mx-auto max-w-md rounded-3xl border-0 shadow-sm">
        <CardHeader>
          <Badge className="w-fit bg-[#128C7E] text-white hover:bg-[#128C7E]">WhatsApp · Reis grubu</Badge>
          <CardTitle className="text-3xl">Reis</CardTitle>
          <p className="text-sm leading-6 text-slate-500">Gruptan gelen sipariş formu hazırlanır, tarife otomatik uygulanır ve iç masaya aktarılır.</p>
        </CardHeader>
        <CardContent>
          <form className="space-y-3" onSubmit={submit}>
            <label className="block text-sm font-semibold">Personel
              <select className={fieldClass()} value={staffId} onChange={event => setStaffId(event.target.value)}>
                {staff.map(person => <option key={person.id} value={person.id}>{person.name}</option>)}
              </select>
            </label>
            <label className="block text-sm font-semibold">Giriş kodu
              <input className={fieldClass()} inputMode="numeric" value={pin} onChange={event => setPin(event.target.value)} />
            </label>
            <Button type="submit" className="h-11 w-full rounded-xl bg-[#128C7E] hover:bg-[#0f766a]" disabled={login.isPending}>Giriş</Button>
          </form>
        </CardContent>
      </Card>
    </main>
  );
}

function ReisDesk({ home, onLeave }: { home: HomeData; onLeave: () => void }) {
  const utils = trpc.useUtils();
  const logout = trpc.internalDesk.logout.useMutation();
  return (
    <main className="min-h-screen bg-slate-50">
      <header className="border-b border-slate-200 bg-white">
        <div className="mx-auto flex max-w-3xl items-center justify-between px-4 py-4">
          <div>
            <p className="text-xs font-bold uppercase tracking-wider text-[#128C7E]">Reis grubu</p>
            <h1 className="text-2xl font-black text-slate-950">{home.actor.name}</h1>
          </div>
          <div className="flex gap-2">
            <Button variant="outline" className="rounded-xl" onClick={() => window.location.assign("/ic-operasyon")}>İç masa</Button>
            <Button variant="ghost" className="rounded-xl" onClick={() => logout.mutate(undefined, { onSettled: () => { onLeave(); utils.internalDesk.home.reset(); } })}>Çıkış</Button>
          </div>
        </div>
      </header>
      <div className="mx-auto max-w-3xl space-y-4 px-4 py-5">
        {home.capabilities.canImportReis ? <ReisForm home={home} onImported={() => utils.internalDesk.home.invalidate()} /> : <p className="rounded-3xl bg-white p-4 text-sm leading-6 text-slate-600">Bu rol sipariş aktarmaz. Atanan işler ve şube WhatsApp hattı aşağıdadır.</p>}
        <ReisJobs home={home} />
      </div>
    </main>
  );
}

function ReisForm({ home, onImported }: { home: HomeData; onImported: () => Promise<void> }) {
  const prepare = trpc.internalDesk.prepareReisOrder.useMutation();
  const transfer = trpc.internalDesk.importReisOrder.useMutation();
  const [text, setText] = useState("Şube: Kadıköy\nİlçe: Üsküdar\nMahalle: Mimar Sinan\nSokak: Uncular Caddesi\nBina: 9\nDetay: Zemin kat\nÜrün: Poşet\nAdet: 1\nKg: 1\nWhatsApp: 0532 000 11 22\nNot: Kapıda teslim");
  const [draft, setDraft] = useState<Draft>({ ...emptyDraft, branchId: home.actor.branchId ?? home.branches[0]?.id ?? "" });
  const [quote, setQuote] = useState<{ distanceKm: number; branchChargeTl: number | null; courierPayoutTl: number | null } | null>(null);
  const [quoteError, setQuoteError] = useState<string | null>(null);
  const branch = home.branches.find(item => item.id === draft.branchId);
  const districts = branch?.districts ?? [];

  function prepareForm(event: FormEvent) {
    event.preventDefault();
    prepare.mutate({ text, branchId: draft.branchId || undefined }, {
      onSuccess: result => {
        setDraft({
          branchId: result.draft.branchId ?? draft.branchId,
          district: result.draft.district,
          neighborhood: result.draft.neighborhood,
          street: result.draft.street,
          buildingNo: result.draft.buildingNo,
          addressDetail: result.draft.addressDetail,
          product: result.draft.product,
          quantity: result.draft.quantity || "1",
          weightKg: result.draft.weightKg || "1",
          customerPhone: result.draft.customerPhone,
          note: result.draft.note,
        });
        setQuote(result.quote);
        setQuoteError(result.quoteError);
        toast.success("Form hazır");
      },
      onError: error => toast.error(error.message),
    });
  }

  function transferOrder(event: FormEvent) {
    event.preventDefault();
    transfer.mutate({
      branchId: home.actor.branchId ? undefined : draft.branchId,
      district: draft.district,
      neighborhood: draft.neighborhood,
      street: draft.street,
      buildingNo: draft.buildingNo,
      addressDetail: draft.addressDetail,
      product: draft.product,
      quantity: Number(draft.quantity),
      weightKg: Number(draft.weightKg),
      customerPhone: draft.customerPhone || undefined,
      note: draft.note,
    }, {
      onSuccess: async job => {
        toast.success(`${job.code} iç masaya aktarıldı`);
        await onImported();
      },
      onError: error => toast.error(error.message),
    });
  }

  return (
    <section className="space-y-4">
      <form className="rounded-3xl bg-white p-4 shadow-sm" onSubmit={prepareForm}>
        <h2 className="text-lg font-black">Reis grubundan gelen mesaj</h2>
        <p className="mt-1 text-sm leading-6 text-slate-500">Mesajı yapıştırın. Form alanları ve tarife buradan hazırlanır.</p>
        <label className="mt-3 block text-sm font-semibold">Mesaj
          <textarea className="mt-1 min-h-40 w-full rounded-xl border border-slate-200 p-3 text-sm outline-none focus:ring-2 focus:ring-emerald-300" value={text} onChange={event => setText(event.target.value)} />
        </label>
        <Button type="submit" className="mt-3 h-11 rounded-xl bg-[#128C7E] hover:bg-[#0f766a]" disabled={prepare.isPending}>Formu hazırla</Button>
      </form>
      <form className="space-y-3 rounded-3xl bg-white p-4 shadow-sm" onSubmit={transferOrder}>
        <h2 className="text-lg font-black">Aktarım formu</h2>
        {!home.priceListOpen && <p className="rounded-2xl bg-orange-50 p-3 text-sm font-semibold text-orange-800">Fiyat listesi kapalı. Yeni gönderi aktarılmaz.</p>}
        {!home.actor.branchId && (
          <label className="block text-sm font-semibold">Şube
            <select className={fieldClass()} value={draft.branchId} onChange={event => setDraft(current => ({ ...current, branchId: event.target.value, district: "" }))}>
              {home.branches.map(item => <option key={item.id} value={item.id}>{item.name}</option>)}
            </select>
          </label>
        )}
        <label className="block text-sm font-semibold">İlçe
          <select className={fieldClass()} value={draft.district} onChange={event => setDraft(current => ({ ...current, district: event.target.value }))}>
            <option value="">İlçe seçin</option>
            {districts.map(name => <option key={name} value={name}>{name}</option>)}
          </select>
        </label>
        <label className="block text-sm font-semibold">Mahalle
          <input className={fieldClass()} value={draft.neighborhood} onChange={event => setDraft(current => ({ ...current, neighborhood: event.target.value }))} />
        </label>
        <label className="block text-sm font-semibold">Sokak
          <input className={fieldClass()} value={draft.street} onChange={event => setDraft(current => ({ ...current, street: event.target.value }))} />
        </label>
        <div className="grid gap-3 sm:grid-cols-2">
          <label className="block text-sm font-semibold">Bina no
            <input className={fieldClass()} value={draft.buildingNo} onChange={event => setDraft(current => ({ ...current, buildingNo: event.target.value }))} />
          </label>
          <label className="block text-sm font-semibold">Adres detayı
            <input className={fieldClass()} value={draft.addressDetail} onChange={event => setDraft(current => ({ ...current, addressDetail: event.target.value }))} />
          </label>
        </div>
        <label className="block text-sm font-semibold">Ürün
          <input className={fieldClass()} value={draft.product} onChange={event => setDraft(current => ({ ...current, product: event.target.value }))} />
        </label>
        <div className="grid gap-3 sm:grid-cols-2">
          <label className="block text-sm font-semibold">Adet
            <input className={fieldClass()} inputMode="numeric" value={draft.quantity} onChange={event => setDraft(current => ({ ...current, quantity: event.target.value }))} />
          </label>
          <label className="block text-sm font-semibold">Kg
            <input className={fieldClass()} inputMode="decimal" value={draft.weightKg} onChange={event => setDraft(current => ({ ...current, weightKg: event.target.value }))} />
          </label>
        </div>
        <label className="block text-sm font-semibold">Müşteri WhatsApp
          <input className={fieldClass()} inputMode="tel" value={draft.customerPhone} onChange={event => setDraft(current => ({ ...current, customerPhone: event.target.value }))} />
        </label>
        <label className="block text-sm font-semibold">Not
          <input className={fieldClass()} value={draft.note} onChange={event => setDraft(current => ({ ...current, note: event.target.value }))} />
        </label>
        {quoteError && <p className="text-sm font-semibold text-orange-700">{quoteError}</p>}
        {quote && (
          <p className="text-sm text-slate-600">{quote.distanceKm} km{quote.branchChargeTl != null ? ` · Şube bedeli ${money(quote.branchChargeTl)}` : ""}{quote.courierPayoutTl != null ? ` · Kurye ${money(quote.courierPayoutTl)}` : ""}</p>
        )}
        <Button type="submit" className="h-11 rounded-xl bg-[#e54725] hover:bg-[#cf3d1e]" disabled={transfer.isPending || !home.priceListOpen}>Uygulamaya aktar</Button>
      </form>
    </section>
  );
}

function ReisJobs({ home }: { home: HomeData }) {
  const jobs = home.capabilities.canImportReis ? home.jobs.filter(job => job.source === "reis") : home.jobs;
  return (
    <section className="space-y-3">
      <h2 className="text-lg font-black">Aktarılan işler</h2>
      {jobs.length === 0 && <p className="rounded-3xl bg-white p-4 text-sm text-slate-500">Henüz Reis kaydı yok.</p>}
      {jobs.map(job => (
        <article key={job.id} className="rounded-3xl bg-white p-4 shadow-sm">
          <p className="text-xs font-bold uppercase tracking-wider text-slate-400">{job.code}{job.source === "reis" ? " · Reis grubu" : ""}</p>
          <h3 className="mt-1 font-black text-slate-950">{job.product}</h3>
          <p className="mt-1 text-sm text-slate-600">{job.addressLine || `${job.fromBranchName} → ${job.toBranchName}`}</p>
          {job.branchChargeTl != null && <p className="mt-2 text-sm font-semibold text-slate-800">Kilitli şube bedeli {money(job.branchChargeTl)}</p>}
          <div className="mt-3 flex flex-col gap-2">
            {job.whatsapp.customerUrl && <a className="inline-flex h-11 items-center justify-center rounded-xl bg-[#128C7E] text-sm font-bold text-white" href={job.whatsapp.customerUrl} target="_blank" rel="noreferrer">Müşteriye WhatsApp</a>}
            {job.whatsapp.courierUrl && <a className="inline-flex h-11 items-center justify-center rounded-xl bg-[#128C7E] text-sm font-bold text-white" href={job.whatsapp.courierUrl} target="_blank" rel="noreferrer">Kuryeye WhatsApp</a>}
            {job.whatsapp.branchUrl && <a className="inline-flex h-11 items-center justify-center rounded-xl bg-[#128C7E] text-sm font-bold text-white" href={job.whatsapp.branchUrl} target="_blank" rel="noreferrer">Şubeye WhatsApp</a>}
          </div>
        </article>
      ))}
    </section>
  );
}
