import { MessageCircle, Phone, BadgeCheck, Factory, ShieldCheck, Recycle, MapPin } from 'lucide-react';
import { Section } from '../components/ui/Container';
import SectionHeader from '../components/ui/SectionHeader';
import Button from '../components/ui/Button';
import { whatsappUrl, PHONE_DISPLAY, EMAIL } from '../config/store';
import { useSeo } from '../utils/seo';

// /about: brand story, what we stand for, the team, and the supplier-visit video
const TEAM = [
  { name: 'Vivek Garg', role: 'Founder · Website & Technology', text: 'Built the website and the order system; checks and packs every mat.' },
  { name: 'Sourav', role: 'Operations & Finance', text: 'Visits Panipat suppliers, checks price and quality, keeps the accounts.' },
  { name: 'Imran', role: 'Social Media', text: 'Runs our Instagram and Facebook pages, posts and replies.' },
  { name: 'Kundan', role: 'Marketing & Growth', text: 'Brings in resellers and new customers on WhatsApp.' }
];

const VALUES = [
  { icon: Factory, title: 'Straight from Panipat', text: 'We buy from Panipat factories and weavers and sell to you directly, without wholesalers and distributors in between.' },
  { icon: ShieldCheck, title: 'Checked by us', text: 'Every piece is checked and packed by our team. Cash on Delivery and 7-day easy returns.' },
  { icon: Recycle, title: 'Less textile waste', text: 'Hand over your old clothes at delivery in Panipat. They go to local recyclers, and you get ₹40 off your next order.' }
];

export default function AboutPage() {
  useSeo({
    title: 'About Dhagaro: Panipat se Seedha, Aapke Ghar Tak',
    description: 'Dhagaro is a student startup from Panipat selling home textiles straight from Panipat factories, with Cash on Delivery and 7-day returns. Meet the team.',
    path: '/about'
  });

  return (
    <>
      <Section tone="cream">
        <div className="mx-auto max-w-2xl space-y-4 text-center">
          <p className="text-sm font-semibold uppercase tracking-wider text-brand-cta">Our story</p>
          <h1 className="text-2xl font-semibold leading-tight tracking-tight text-ink sm:text-3xl">Panipat se Seedha, Aapke Ghar Tak</h1>
          <p className="text-[15px] leading-relaxed text-slate-600 sm:text-base">
            Panipat is India's "City of Weavers". Blankets, bath mats, towels and bedsheets made here reach homes all over
            the country, but they pass through many hands on the way, and the price goes up at every step.
          </p>
          <p className="text-[15px] leading-relaxed text-slate-600 sm:text-base">
            We are four students from Geeta University, Panipat. In 2026 we started Dhagaro to sell Panipat's home textiles
            straight from the factory to your home, at a fair price. <em>Dhaga</em> means thread: every mat starts as thread.
          </p>
          <p className="inline-flex items-center gap-1.5 text-sm text-slate-600">
            <BadgeCheck className="h-4 w-4 text-emerald-700" aria-hidden="true" /> MSME (Udyam) registered: UDYAM-HR-14-0100594
          </p>
          <div className="flex flex-wrap justify-center gap-2 pt-1">
            <Button to="/shop" size="lg">Shop now</Button>
            <Button href={whatsappUrl('Hi Dhagaro, I have a question.')} variant="whatsapp" size="lg">
              <MessageCircle className="h-4 w-4" aria-hidden="true" /> WhatsApp us
            </Button>
          </div>
        </div>
      </Section>

      <Section>
        <SectionHeader eyebrow="What we stand for" title="Why Dhagaro" />
        <div className="grid gap-3 sm:grid-cols-3">
          {VALUES.map(v => (
            <div key={v.title} className="rounded-2xl border border-line bg-white p-5">
              <v.icon className="h-6 w-6 text-brand-cta" aria-hidden="true" />
              <h2 className="mt-2 text-base font-semibold text-ink">{v.title}</h2>
              <p className="mt-1 text-sm leading-relaxed text-slate-600">{v.text}</p>
            </div>
          ))}
        </div>
      </Section>

      <Section tone="peach">
        <div className="grid items-center gap-6 sm:grid-cols-[300px_1fr]">
          <video
            className="mx-auto w-full max-w-[300px] rounded-2xl shadow-lift ring-1 ring-line"
            src="/videos/sourcing-vlog.mp4"
            poster="/videos/sourcing-vlog.jpg"
            controls
            playsInline
            preload="none"
            width="300"
            height="533"
            aria-label="Video: one day, five suppliers in Panipat"
          />
          <div className="space-y-3">
            <p className="text-sm font-semibold uppercase tracking-wider text-brand-cta">How we source</p>
            <h2 className="text-xl font-semibold text-ink sm:text-2xl">One day, five suppliers</h2>
            <p className="text-[15px] leading-relaxed text-slate-700">
              We go to Panipat's markets and factories ourselves, compare quality and price, and choose every product by
              hand. Only what passes our check goes on the website.
            </p>
            <p className="flex items-center gap-1.5 text-sm text-slate-600"><MapPin className="h-4 w-4" aria-hidden="true" /> Panipat, Haryana</p>
          </div>
        </div>
      </Section>

      <Section>
        <SectionHeader eyebrow="The team" title="Who we are" />
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          {TEAM.map(m => (
            <div key={m.name} className="rounded-2xl border border-line bg-white p-5">
              <div className="flex h-12 w-12 items-center justify-center rounded-full bg-brand-navy text-lg font-semibold text-white" aria-hidden="true">
                {m.name[0]}
              </div>
              <h3 className="mt-3 text-base font-semibold text-ink">{m.name}</h3>
              <p className="text-sm font-medium text-brand-cta">{m.role}</p>
              <p className="mt-1 text-sm leading-relaxed text-slate-600">{m.text}</p>
            </div>
          ))}
        </div>
      </Section>

      <Section tone="cream" containerClass="max-w-2xl">
        <div className="space-y-3 text-center">
          <h2 className="text-xl font-semibold text-ink">Talk to us</h2>
          <p className="text-[15px] text-slate-600">Questions, bulk orders or reseller enquiries: we reply on WhatsApp.</p>
          <div className="flex flex-wrap justify-center gap-2">
            <Button href={whatsappUrl('Hi Dhagaro, I have a question.')} variant="whatsapp">
              <MessageCircle className="h-4 w-4" aria-hidden="true" /> WhatsApp
            </Button>
            <Button href={`tel:${PHONE_DISPLAY.replace(/\s/g, '')}`} variant="secondary">
              <Phone className="h-4 w-4" aria-hidden="true" /> {PHONE_DISPLAY}
            </Button>
            <Button href={`mailto:${EMAIL}`} variant="secondary">{EMAIL}</Button>
          </div>
        </div>
      </Section>
    </>
  );
}
