import { Linking, Share } from 'react-native';
import type { Lang, Tone } from './types';

export interface ReminderContext {
  name: string;
  amount: string; // formatted
  what?: string | null; // note, e.g. "dinner at Sqala"
  date?: string | null; // formatted loan date
  due?: string | null; // formatted due date
  me?: string; // signature
}

type Template = (c: ReminderContext) => string;

const ctxEn = (c: ReminderContext) => (c.what ? ` for ${c.what}` : c.date ? ` from ${c.date}` : '');
const ctxFr = (c: ReminderContext) => (c.what ? ` pour ${c.what}` : c.date ? ` du ${c.date}` : '');
const ctxAr = (c: ReminderContext) => (c.what ? ` ديال ${c.what}` : c.date ? ` من ${c.date}` : '');
const first = (n: string) => n.trim().split(/\s+/)[0] || n;

const TEMPLATES: Record<Lang, Record<Tone, Template[]>> = {
  en: {
    casual: [
      (c) => `Hey ${first(c.name)}! 👋 Quick nudge on the ${c.amount}${ctxEn(c)} — whenever you're free, no rush 🙂`,
      (c) => `Yo ${first(c.name)}, just a heads-up about the ${c.amount}${ctxEn(c)}. Send it over when you can!`,
    ],
    friendly: [
      (c) =>
        `Hi ${first(c.name)}, hope you're doing well! Just a gentle reminder about the ${c.amount}${ctxEn(c)}${
          c.due ? ` (we said around ${c.due})` : ''
        }. Whenever it suits you — thanks a lot! 😊`,
      (c) => `Hey ${first(c.name)}, hope all's good! Small reminder on the ${c.amount}${ctxEn(c)} whenever you get a chance. Thank you!`,
    ],
    formal: [
      (c) =>
        `Hello ${c.name}, I hope you are well. This is a kind reminder regarding the outstanding amount of ${c.amount}${ctxEn(c)}${
          c.due ? `, which was due on ${c.due}` : ''
        }. Please let me know when it would be convenient to settle it. Thank you.${c.me ? `\n— ${c.me}` : ''}`,
    ],
  },
  fr: {
    casual: [(c) => `Salut ${first(c.name)} ! 👋 Petit rappel pour les ${c.amount}${ctxFr(c)}, quand tu peux, rien ne presse 🙂`],
    friendly: [
      (c) =>
        `Coucou ${first(c.name)}, j'espère que tu vas bien ! Juste un petit rappel concernant les ${c.amount}${ctxFr(c)}${
          c.due ? ` (on avait dit vers le ${c.due})` : ''
        }. Quand ça t'arrange — merci beaucoup ! 😊`,
    ],
    formal: [
      (c) =>
        `Bonjour ${c.name}, j'espère que vous allez bien. Je me permets de vous rappeler le montant de ${c.amount}${ctxFr(c)}${
          c.due ? `, prévu pour le ${c.due}` : ''
        }. Merci de me dire quand il vous conviendrait de le régler. Cordialement.${c.me ? `\n— ${c.me}` : ''}`,
    ],
  },
  ar: {
    casual: [(c) => `السلام ${first(c.name)} 👋 غير تذكير صغير بـ ${c.amount}${ctxAr(c)}، فاش تقدر، ماشي مشكل 🙂`],
    friendly: [
      (c) =>
        `السلام عليكم ${first(c.name)}، إن شاء الله لاباس عليك! غير تذكير لطيف بـ ${c.amount}${ctxAr(c)}${
          c.due ? ` (كنا قلنا تقريباً ${c.due})` : ''
        }. فاش يتيسر ليك — شكراً بزاف! 😊`,
    ],
    formal: [
      (c) =>
        `السلام عليكم ${c.name}، أرجو أن تكون بخير. أود تذكيركم بالمبلغ المتبقي وقدره ${c.amount}${ctxAr(c)}${
          c.due ? `، والذي كان مستحقاً بتاريخ ${c.due}` : ''
        }. المرجو إخباري بالوقت المناسب لتسويته. شكراً لكم.${c.me ? `\n— ${c.me}` : ''}`,
    ],
  },
};

export function buildReminder(lang: Lang, tone: Tone, ctx: ReminderContext, variant = 0): string {
  const list = TEMPLATES[lang][tone];
  return list[variant % list.length](ctx);
}

export function variantCount(lang: Lang, tone: Tone) {
  return TEMPLATES[lang][tone].length;
}

/** WhatsApp wants digits only, in international format. Local Moroccan 06/07 numbers get +212. */
export function normalizePhone(phone: string | null | undefined, defaultCountry = '212'): string | null {
  if (!phone) return null;
  let p = phone.replace(/[^\d+]/g, '');
  if (p.startsWith('+')) return p.slice(1);
  if (p.startsWith('00')) return p.slice(2);
  if (p.startsWith('0')) return defaultCountry + p.slice(1);
  return p || null;
}

export async function sendWhatsApp(phone: string | null, text: string) {
  const digits = normalizePhone(phone);
  const enc = encodeURIComponent(text);
  const native = digits ? `whatsapp://send?phone=${digits}&text=${enc}` : `whatsapp://send?text=${enc}`;
  try {
    await Linking.openURL(native);
  } catch {
    await Linking.openURL(digits ? `https://wa.me/${digits}?text=${enc}` : `https://wa.me/?text=${enc}`);
  }
}

export async function sendSms(phone: string | null, text: string) {
  const enc = encodeURIComponent(text);
  await Linking.openURL(phone ? `sms:${phone.replace(/\s+/g, '')}?body=${enc}` : `sms:?body=${enc}`);
}

export async function shareText(text: string) {
  await Share.share({ message: text });
}
