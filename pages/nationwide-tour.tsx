import { FormEvent, useEffect, useRef, useState } from 'react';
import axios from 'axios';
import { ArrowLeft, ArrowRight, CheckCircle2, CreditCard, LoaderCircle, ShieldCheck, UploadCloud, Waves } from 'lucide-react';
import { toast } from 'sonner';
import LandingLayout from '@/components/landing-page/landing-layout';
import { BASE_URL } from '@/utils/url';
import { getErrorMessage } from '@/utils/error';

type TourEvent = { _id: string; title: string; date: string; location: string; imageUrl?: string; ticketTiers?: { type: 'standard' | 'premium'; enabled: boolean; label: string; price: number }[] };
type PaymentMethod = 'online' | 'wave';

// Totals the buyer actually pays, fees included.
const PAYMENT_TOTALS: Record<PaymentMethod, number> = { wave: 4040, online: 4091 };
const formatTotal = (amount: number) => `D${amount.toLocaleString('en-US')}`;

const MAX_LOAD_ATTEMPTS = 6;

// Mirrors the loaded layout (banner, title/price, payment options) so nothing jumps when data arrives.
const TourSkeleton = () => (
  <div role="status" aria-live="polite" aria-label="Loading tour details" className="animate-pulse">
    <span className="sr-only">Loading tour details…</span>
    <div className="h-48 w-full bg-[#E7F1F7] sm:h-[400px]" />
    <div className="mt-5 grid gap-3 sm:grid-cols-[minmax(0,1fr)_auto] sm:items-end sm:gap-8">
      <div>
        <div className="h-7 w-3/4 rounded bg-[#E7F1F7] sm:h-10" />
        <div className="mt-3 h-4 w-1/2 rounded bg-[#E7F1F7]" />
      </div>
      <div className="h-8 w-28 rounded bg-[#E7F1F7]" />
    </div>
    <div className="mt-6 sm:mt-8">
      <div className="h-4 w-20 rounded bg-[#E7F1F7]" />
      <div className="mt-2 h-6 w-64 max-w-full rounded bg-[#E7F1F7] sm:h-7" />
      <div className="mt-2 h-4 w-56 max-w-full rounded bg-[#E7F1F7]" />
      <div className="mt-5 divide-y divide-[#005080]/10">
        {[0, 1].map((row) => (
          <div key={row} className="flex min-h-24 items-center gap-4 py-5">
            <div className="h-6 w-6 shrink-0 rounded bg-[#E7F1F7]" />
            <div className="flex-1">
              <div className="h-4 w-32 rounded bg-[#E7F1F7]" />
              <div className="mt-2 h-3 w-48 max-w-full rounded bg-[#E7F1F7]" />
            </div>
          </div>
        ))}
      </div>
    </div>
  </div>
);

const NationwideTourPage = () => {
  const [event, setEvent] = useState<TourEvent | null>(null);
  const [loading, setLoading] = useState(true);
  const [loadFailed, setLoadFailed] = useState(false);
  const [loadAttempt, setLoadAttempt] = useState(0);
  const [submitting, setSubmitting] = useState(false);
  const [waveSubmitted, setWaveSubmitted] = useState(false);
  const [paymentMethod, setPaymentMethod] = useState<PaymentMethod | null>(null);
  const [buyerName, setBuyerName] = useState('');
  const [buyerEmail, setBuyerEmail] = useState('');
  const [matric, setMatric] = useState('');
  const [phone, setPhone] = useState('');
  const [file, setFile] = useState<File | null>(null);
  const paymentChoiceHeadingRef = useRef<HTMLHeadingElement>(null);
  const buyerDetailsHeadingRef = useRef<HTMLHeadingElement>(null);
  const previousPaymentMethod = useRef<PaymentMethod | null>(null);

  // The API host sleeps when idle, so the first requests can fail while it wakes up.
  // Keep retrying behind the loader; only an actual response decides whether sales are open.
  useEffect(() => {
    let cancelled = false;
    let timer: ReturnType<typeof setTimeout>;
    setLoading(true);
    setLoadFailed(false);

    const load = async (attempt: number) => {
      try {
        const { data } = await axios.get(`${BASE_URL}/events/nationwide-tour/public`, { timeout: 20000 });
        if (cancelled) return;
        setEvent(data.data || null);
        setLoading(false);
      } catch {
        if (cancelled) return;
        if (attempt < MAX_LOAD_ATTEMPTS) {
          timer = setTimeout(() => void load(attempt + 1), Math.min(2000 * attempt, 8000));
        } else {
          setLoadFailed(true);
          setLoading(false);
        }
      }
    };

    void load(1);
    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [loadAttempt]);

  useEffect(() => {
    window.scrollTo({ top: 0, behavior: window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' });
    if (paymentMethod) buyerDetailsHeadingRef.current?.focus({ preventScroll: true });
    else if (previousPaymentMethod.current !== null) paymentChoiceHeadingRef.current?.focus({ preventScroll: true });
    previousPaymentMethod.current = paymentMethod;
  }, [paymentMethod]);

  const tier = event?.ticketTiers?.find((item) => item.enabled);

  const payOnline = async () => {
    if (!event || !tier) return;
    setSubmitting(true);
    try {
      const { data } = await axios.post(`${BASE_URL}/tickets/checkout`, { eventId: event._id, tierType: tier.type, buyerName: buyerName.trim(), buyerEmail: buyerEmail.trim(), matricNumber: matric.trim(), phone: phone.trim() });
      window.location.assign(data.data.paymentLink);
    } catch (error) { toast.error('Could not start payment', { description: getErrorMessage(error as Error).message }); setSubmitting(false); }
  };

  const submitWave = async (e: FormEvent) => {
    e.preventDefault();
    if (!event || !tier || !file) { toast.error('Choose your receipt screenshot'); return; }
    setSubmitting(true);
    const form = new FormData();
    form.append('eventId', event._id); form.append('tierType', tier.type);
    form.append('buyerName', buyerName.trim()); form.append('matricNumber', matric.trim());
    form.append('phone', phone.trim()); form.append('buyerEmail', buyerEmail.trim()); form.append('receipt', file);
    try {
      await axios.post(`${BASE_URL}/tickets/wave-receipts`, form);
      toast.success('Receipt submitted', { description: 'Your ticket will be sent to your email as soon as your payment is confirmed.' });
      setBuyerName(''); setBuyerEmail(''); setMatric(''); setPhone(''); setFile(null);
      setWaveSubmitted(true);
      const picker = document.getElementById('wave-receipt') as HTMLInputElement | null;
      if (picker) picker.value = '';
    } catch (error) { toast.error('Could not submit receipt', { description: getErrorMessage(error as Error).message }); }
    finally { setSubmitting(false); }
  };

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    if (paymentMethod === 'wave') void submitWave(e);
    else if (paymentMethod === 'online') void payOnline();
  };

  const returnToPaymentOptions = () => {
    setPaymentMethod(null);
    setWaveSubmitted(false);
    setFile(null);
    const picker = document.getElementById('wave-receipt') as HTMLInputElement | null;
    if (picker) picker.value = '';
  };

  return <LandingLayout path="/nationwide-tour" title="ITCA Nationwide Tour | ITCA Hub" description="Book your ITCA Nationwide Tour ticket online or submit your Wave payment receipt for confirmation." showNewsletter={false} showFloatingCta={paymentMethod === null}>
    <div className="bg-white px-5 pb-16 pt-28 text-[#12364B] sm:px-10 sm:pt-32 lg:px-16">
      <div className="mx-auto max-w-5xl">
        {loading ? <TourSkeleton /> : loadFailed ? <section className="py-20 text-center"><h1 className="text-xl font-semibold text-[#005080]">We couldn&apos;t load the tour details</h1><p className="mt-2 text-sm text-[#12364B]/70">Please check your connection and try again.</p><button type="button" onClick={() => setLoadAttempt((n) => n + 1)} className="mt-6 inline-flex min-h-11 items-center justify-center rounded-full bg-[#005080] px-6 text-sm font-semibold text-white">Try again</button></section> : !event || !tier ? <section className="py-20 text-center"><h1 className="text-xl font-semibold text-[#005080]">Ticket sales are not open yet</h1><p className="mt-2 text-sm text-[#12364B]/70">Please check back when Nationwide Tour tickets are available.</p></section> : <>
          {paymentMethod === null ? <>
            <section>
              {event.imageUrl && <img src={event.imageUrl} alt={event.title} className="h-48 w-full object-cover sm:h-[400px]" />}
              <div className="mt-5 grid gap-3 sm:grid-cols-[minmax(0,1fr)_auto] sm:items-end sm:gap-8"><div><h1 className="text-2xl font-semibold leading-tight text-[#005080] sm:text-4xl">{event.title}</h1><p className="mt-2 text-sm text-[#12364B]/75">{new Date(event.date).toLocaleDateString('en-GB', { dateStyle: 'long' })} · {event.location}</p></div><p className="text-2xl font-semibold text-[#005080] sm:text-3xl">{formatTotal(tier.price)}</p></div>
            </section>
            <section className="mt-6 sm:mt-8" aria-labelledby="payment-choice-heading">
              <p className="text-sm font-medium text-[#12364B]/70">Step 1 of 2</p><h2 ref={paymentChoiceHeadingRef} tabIndex={-1} id="payment-choice-heading" className="mt-1 text-xl font-semibold text-[#12364B] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#005080] sm:text-2xl">How would you like to pay?</h2>
              <p className="mt-1 text-sm text-[#12364B]/70">Choose a payment method to continue.</p>
              <div className="mt-5 divide-y divide-[#005080]/15">
                <button type="button" onClick={() => setPaymentMethod('online')} className="group flex min-h-24 w-full items-center gap-4 py-5 text-left transition-colors hover:text-[#005080] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#005080]">
                  <CreditCard className="h-6 w-6 shrink-0 text-[#005080]" /><span className="min-w-0 flex-1"><span className="block font-semibold text-[#12364B]">Pay online</span><span className="mt-1 block text-sm text-[#12364B]/70">Total {formatTotal(PAYMENT_TOTALS.online)} incl. fees · secure payment via Modem Pay · ticket by email</span></span><ArrowRight className="h-5 w-5 shrink-0 text-[#005080] transition-transform group-hover:translate-x-1" />
                </button>
                <button type="button" onClick={() => setPaymentMethod('wave')} className="group flex min-h-24 w-full items-center gap-4 py-5 text-left transition-colors hover:text-[#005080] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#005080]">
                  <Waves className="h-6 w-6 shrink-0 text-[#005080]" /><span className="min-w-0 flex-1"><span className="block font-semibold text-[#12364B]">I paid with Wave</span><span className="mt-1 block text-sm text-[#12364B]/70">Total {formatTotal(PAYMENT_TOTALS.wave)} incl. Wave fees · upload your receipt, ticket emailed once confirmed</span></span><ArrowRight className="h-5 w-5 shrink-0 text-[#005080] transition-transform group-hover:translate-x-1" />
                </button>
              </div>
            </section>
          </> : waveSubmitted ? <section className="mx-auto flex min-h-[calc(100svh-12rem)] max-w-2xl flex-col items-center justify-center py-8 text-center sm:min-h-0 sm:py-16" role="status"><CheckCircle2 className="h-9 w-9 text-[#005080]" /><h1 className="mt-5 text-2xl font-semibold text-[#005080]">Receipt submitted</h1><p className="mt-3 max-w-md text-sm leading-6 text-[#12364B]/75">Your Wave payment is with the ITCA team for review. We’ll send your Nationwide Tour ticket to the email you provided as soon as your payment is confirmed.</p><button type="button" onClick={returnToPaymentOptions} className="mt-7 inline-flex min-h-12 items-center gap-2 rounded-full px-2 font-semibold text-[#005080] underline decoration-[#005080]/40 underline-offset-4 hover:decoration-[#005080] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#005080]"><ArrowLeft className="h-4 w-4" />Back to tour details</button></section> : <section className="mx-auto min-h-[calc(100svh-12rem)] max-w-2xl py-2 sm:min-h-0 sm:py-6" aria-labelledby="buyer-details-heading">
            <button type="button" onClick={returnToPaymentOptions} className="inline-flex min-h-11 items-center gap-2 rounded-full px-2 text-sm font-semibold text-[#005080] hover:bg-[#E7F1F7] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#005080]"><ArrowLeft className="h-4 w-4" />Change payment method</button>
            <div className="mt-5 border-b border-[#005080]/15 pb-5"><p className="text-sm font-medium text-[#12364B]/70">Step 2 of 2 · {paymentMethod === 'online' ? 'Pay online' : 'Wave receipt'}</p><h1 ref={buyerDetailsHeadingRef} tabIndex={-1} id="buyer-details-heading" className="mt-1 text-2xl font-semibold text-[#005080] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#005080]">{paymentMethod === 'online' ? 'Your details' : 'Confirm your Wave payment'}</h1><p className="mt-2 text-sm leading-6 text-[#12364B]/75">{event.title} · {formatTotal(PAYMENT_TOTALS[paymentMethod ?? 'online'])} total incl. {paymentMethod === 'wave' ? 'Wave fees' : 'fees'} · {event.location}</p></div>
            <form onSubmit={handleSubmit} className="mt-5 space-y-4">
              <label className="block text-sm font-semibold text-[#12364B]" htmlFor="buyer-name">Full name<input id="buyer-name" required autoComplete="name" value={buyerName} onChange={(e) => setBuyerName(e.target.value)} className="mt-2 min-h-12 w-full rounded-lg border border-[#005080]/30 bg-white px-4 text-base text-[#12364B] outline-none focus:border-[#005080] focus:ring-2 focus:ring-[#005080]/20" /></label>
              <label className="block text-sm font-semibold text-[#12364B]" htmlFor="buyer-email">Email for your ticket<input id="buyer-email" required type="email" autoComplete="email" value={buyerEmail} onChange={(e) => setBuyerEmail(e.target.value)} className="mt-2 min-h-12 w-full rounded-lg border border-[#005080]/30 bg-white px-4 text-base text-[#12364B] outline-none focus:border-[#005080] focus:ring-2 focus:ring-[#005080]/20" /></label>
              <label className="block text-sm font-semibold text-[#12364B]" htmlFor="buyer-matric">Matric number<input id="buyer-matric" required autoComplete="off" value={matric} onChange={(e) => setMatric(e.target.value)} className="mt-2 min-h-12 w-full rounded-lg border border-[#005080]/30 bg-white px-4 text-base text-[#12364B] outline-none focus:border-[#005080] focus:ring-2 focus:ring-[#005080]/20" /></label>
              <label className="block text-sm font-semibold text-[#12364B]" htmlFor="buyer-phone">Phone number<input id="buyer-phone" required type="tel" autoComplete="tel" value={phone} onChange={(e) => setPhone(e.target.value)} className="mt-2 min-h-12 w-full rounded-lg border border-[#005080]/30 bg-white px-4 text-base text-[#12364B] outline-none focus:border-[#005080] focus:ring-2 focus:ring-[#005080]/20" /></label>
              {paymentMethod === 'wave' && <div><label className="block text-sm font-semibold text-[#12364B]" htmlFor="wave-receipt">Receipt screenshot<input id="wave-receipt" required type="file" accept="image/jpeg,image/png,image/webp" onChange={(e) => setFile(e.target.files?.[0] || null)} className="mt-2 block min-h-12 w-full rounded-lg border border-[#005080]/30 bg-white text-sm text-[#12364B] file:mr-4 file:min-h-12 file:border-0 file:bg-[#E7F1F7] file:px-4 file:font-semibold file:text-[#005080]" /></label><p className="mt-2 text-xs text-[#12364B]/65">JPG, PNG or WebP · up to 8 MB</p></div>}
              <button disabled={submitting} type="submit" className="inline-flex min-h-12 w-full items-center justify-center gap-2 rounded-full bg-[#005080] px-5 font-semibold text-white hover:bg-[#003B5E] disabled:opacity-60">{submitting ? <LoaderCircle className="h-5 w-5 animate-spin" /> : paymentMethod === 'online' ? <>Continue to secure payment <ArrowRight className="h-4 w-4" /></> : <><UploadCloud className="h-4 w-4" />Submit Wave receipt</>}</button>
              <p className="flex items-start gap-2 text-xs leading-5 text-[#12364B]/70">{paymentMethod === 'online' ? <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-[#005080]" /> : <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-[#005080]" />}{paymentMethod === 'online' ? 'Your ticket will be emailed after successful payment.' : 'We’ll send your Nationwide Tour ticket to the email you provided as soon as your Wave payment is confirmed.'}</p>
            </form>
          </section>}
        </>}
      </div>
    </div>
  </LandingLayout>;
};

export default NationwideTourPage;
