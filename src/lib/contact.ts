import { phoneFormat } from "./domain";

export const contactAddress = process.env.NEXT_PUBLIC_CAMOON_ADDRESS?.trim() || process.env.NEXT_PUBLIC_SAFAR_ADDRESS?.trim() || "Toshkent, O‘zbekiston";
export const contactPhone = phoneFormat(process.env.NEXT_PUBLIC_CAMOON_PHONE || process.env.NEXT_PUBLIC_SAFAR_PHONE || "90 123 45 67");
export const contactTel = `tel:${contactPhone.replace(/[^\d+]/g, "")}`;
export const contactMap = `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(`Camoon, ${contactAddress}`)}`;
