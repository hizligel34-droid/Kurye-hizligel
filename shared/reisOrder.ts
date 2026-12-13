import { BRANCHES, BRANCH_WHATSAPP, type Branch } from "./internalDesk";

export const COURIER_WHATSAPP: Record<string, string> = {
  "kurye-1": "905550200101",
  "kurye-2": "905550200102",
  "kurye-3": "905550200103",
  "kurye-4": "905550200104",
};

export type ReisDraft = {
  branchId: string | null;
  branchName: string;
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

const EMPTY_DRAFT: ReisDraft = {
  branchId: null,
  branchName: "",
  district: "",
  neighborhood: "",
  street: "",
  buildingNo: "",
  addressDetail: "",
  product: "",
  quantity: "",
  weightKg: "",
  customerPhone: "",
  note: "",
};

export function whatsappLink(phone: string, text: string) {
  const normalized = normalizePhone(phone);
  if (!normalized) return null;
  return `https://wa.me/${normalized}?text=${encodeURIComponent(text)}`;
}

export function normalizePhone(phone: string) {
  const digits = phone.replace(/\D/g, "");
  const local = digits.startsWith("90") ? digits.slice(2) : digits.startsWith("0") ? digits.slice(1) : digits;
  if (!/^5\d{9}$/.test(local)) return null;
  return `90${local}`;
}

export function reisJobText(input: { code: string; product: string; quantity: number; addressLine: string; addressDetail: string }) {
  return [`Reis kaydı ${input.code}`, input.product, `${input.quantity} adet`, input.addressLine, input.addressDetail].filter(line => line.trim().length > 0).join("\n");
}

export function parseReisMessage(text: string): ReisDraft {
  const draft: ReisDraft = { ...EMPTY_DRAFT };
  const branch = findBranch(text);
  if (branch) {
    draft.branchId = branch.id;
    draft.branchName = branch.name;
  }
  for (const rawLine of text.split(/\r?\n/)) {
    const line = rawLine.trim();
    const split = line.match(/^([^:]+):\s*(.+)$/);
    if (!split) continue;
    const label = split[1].trim().toLocaleLowerCase("tr-TR");
    const value = split[2].trim();
    if (label === "ilçe" || label === "ilce") draft.district = value;
    if (label === "mahalle") draft.neighborhood = value;
    if (label === "sokak" || label === "cadde") draft.street = value;
    if (label === "bina" || label.startsWith("bina") || label === "no") draft.buildingNo = value.replace(/^no\s*/i, "");
    if (label === "detay" || label === "adres") draft.addressDetail = value;
    if (label === "ürün" || label === "urun") draft.product = value;
    if (label === "adet") draft.quantity = value.replace(/[^\d]/g, "");
    if (label === "kg" || label === "ağırlık" || label === "agirlik") draft.weightKg = value.replace(",", ".").replace(/[^\d.]/g, "");
    if (label === "whatsapp" || label === "telefon" || label === "tel") draft.customerPhone = normalizePhone(value) ?? "";
    if (label === "not") draft.note = value;
  }
  if (!draft.customerPhone) {
    const found = text.match(/(?:\+?90|0)?\s*5\d{2}[\s.-]?\d{3}[\s.-]?\d{2}[\s.-]?\d{2}/);
    if (found) draft.customerPhone = normalizePhone(found[0]) ?? "";
  }
  return draft;
}

export function branchWhatsapp(branchId: string) {
  return BRANCH_WHATSAPP[branchId] ?? null;
}

function findBranch(text: string): Branch | null {
  const lines = text.split(/\r?\n/).map(line => line.trim()).filter(Boolean);
  for (const line of lines) {
    const split = line.match(/^([^:]+):\s*(.+)$/);
    const label = split?.[1].trim().toLocaleLowerCase("tr-TR") ?? "";
    const labeled = label === "şube" || label === "sube";
    const haystack = (labeled ? split?.[2] ?? line : line).toLocaleLowerCase("tr-TR");
    const found = BRANCHES.find(branch => haystack.includes(branch.name.toLocaleLowerCase("tr-TR")));
    if (found && (labeled || haystack.includes("şube") || haystack.includes("sube"))) return found;
  }
  return null;
}
