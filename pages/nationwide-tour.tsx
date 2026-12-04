import { FormEvent, useEffect, useRef, useState } from 'react';
import axios from 'axios';
import { ArrowLeft, ArrowRight, CheckCircle2, CreditCard, LoaderCircle, ShieldCheck, UploadCloud, Waves } from 'lucide-react';
import { toast } from 'sonner';
import LandingLayout from '@/components/landing-page/landing-layout';
import { BASE_URL } from '@/utils/url';
import { getErrorMessage } from '@/utils/error';

type TourEvent = { _id: string; title: string; date: string; location: string; imageUrl?: string; ticketTiers?: { type: 'standard' | 'premium'; enabled: boolean; label: string; price: number }[] };
type PaymentMethod = 'online' | 'wave';

const NationwideTourPage = () => {
  const [event, setEvent] = useState<TourEvent | null>(null);
  const [loading, setLoading] = useState(true);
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

  useEffect(() => {
    axios.get(`${BASE_URL}/events/nationwide-tour/public`).then(({ data }) => {
      setEvent(data.data || null);
    }).catch(() => toast.error('Could not load tour details')).finally(() => setLoading(false));
  }, []);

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
      toast.success('Receipt submitted', { description: 'ITCA will review your payment and email your ticket after approval.' });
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
    <div className="bg-[#F2F7FA] px-5 pb-16 pt-28 text-[#12364B] sm:px-10 sm:pt-32 lg:px-16">
      <div className="mx-auto max-w-5xl">
        {loading ? <div className="flex min-h-64 flex-col items-center justify-center gap-4"><h1 className="text-2xl font-semibold text-[#005080]">ITCA Nationwide Tour</h1><LoaderCircle aria-label="Loading tour details" className="h-8 w-8 animate-spin text-[#005080]" /></div> : !event || !tier ? <section className="rounded-2xl border border-[#005080]/15 bg-white p-8 text-center"><h1 className="text-xl font-semibold text-[#005080]">Ticket sales are not open yet</h1><p className="mt-2 text-sm text-[#12364B]/70">Please check back when Nationwide Tour tickets are available.</p></section> : <>
          {paymentMethod === null ? <>
            <section className="overflow-hidden rounded-2xl border border-[#005080]/15 bg-white">
              {event.imageUrl && <img src={event.imageUrl} alt={event.title} className="h-48 w-full object-cover sm:h-72" />}
              <div className="flex flex-wrap items-end justify-between gap-4 p-5 sm:p-8"><div><h1 className="text-2xl font-semibold leading-tight text-[#005080] sm:text-4xl">{event.title}</h1><p className="mt-2 text-sm text-[#12364B]/75">{new Date(event.date).toLocaleDateString('en-GB', { dateStyle: 'long' })} · {event.location}</p></div><p className="text-2xl font-semibold text-[#005080] sm:text-3xl">D{tier.price}</p></div>
            </section>
            <section className="mt-6 sm:mt-8" aria-labelledby="payment-choice-heading">
              <p className="text-sm font-medium text-[#12364B]/70">Step 1 of 2</p><h2 ref={paymentChoiceHeadingRef} tabIndex={-1} id="payment-choice-heading" className="mt-1 text-xl font-semibold text-[#12364B] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#005080] sm:text-2xl">How would you like to pay?</h2>
              <p className="mt-1 text-sm text-[#12364B]/70">Choose a payment method to continue.</p>
              <div className="mt-4 grid gap-3 sm:grid-cols-2 sm:gap-4">
                <button type="button" onClick={() => setPaymentMethod('online')} className="group flex min-h-24 items-center gap-4 rounded-2xl border border-[#005080]/20 bg-white p-5 text-left transition-colors hover:border-[#005080] hover:bg-[#F7FBFD] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#005080]">
                  <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl bg-[#E7F1F7] text-[#005080]"><CreditCard className="h-6 w-6" /></span><span className="min-w-0 flex-1"><span className="block font-semibold text-[#12364B]">Pay online</span><span className="mt-1 block text-sm text-[#12364B]/70">Secure payment · ticket by email</span></span><ArrowRight className="h-5 w-5 shrink-0 text-[#005080] transition-transform group-hover:translate-x-1" />
                </button>
                <button type="button" onClick={() => setPaymentMethod('wave')} className="group flex min-h-24 items-center gap-4 rounded-2xl border border-[#005080]/20 bg-white p-5 text-left transition-colors hover:border-[#005080] hover:bg-[#F7FBFD] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#005080]">
                  <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl bg-[#E7F1F7] text-[#005080]"><Waves className="h-6 w-6" /></span><span className="min-w-0 flex-1"><span className="block font-semibold text-[#12364B]">I paid with Wave</span><span className="mt-1 block text-sm text-[#12364B]/70">Send your receipt for confirmation</span></span><ArrowRight className="h-5 w-5 shrink-0 text-[#005080] transition-transform group-hover:translate-x-1" />
                </button>
              </div>
            </section>
          </> : waveSubmitted ? <section className="mx-auto flex min-h-[calc(100svh-12rem)] max-w-2xl flex-col items-center justify-center rounded-2xl border border-[#005080]/15 bg-white p-6 text-center sm:min-h-0 sm:p-10" role="status"><span className="flex h-14 w-14 items-center justify-center rounded-full bg-[#E7F1F7] text-[#005080]"><CheckCircle2 className="h-8 w-8" /></span><h1 className="mt-5 text-2xl font-semibold text-[#005080]">Receipt submitted</h1><p className="mt-3 max-w-md text-sm leading-6 text-[#12364B]/75">Your Wave payment is with the ITCA team for review. We’ll email your Nationwide Tour ticket after it’s approved.</p><button type="button" onClick={returnToPaymentOptions} className="mt-7 inline-flex min-h-12 items-center gap-2 rounded-full border border-[#005080]/25 px-5 font-semibold text-[#005080] hover:bg-[#F2F7FA] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#005080]"><ArrowLeft className="h-4 w-4" />Back to tour details</button></section> : <section className="mx-auto min-h-[calc(100svh-12rem)] max-w-2xl rounded-2xl border border-[#005080]/15 bg-white p-5 sm:min-h-0 sm:p-8" aria-labelledby="buyer-details-heading">
            <button type="button" onClick={returnToPaymentOptions} className="inline-flex min-h-11 items-center gap-2 rounded-full px-2 text-sm font-semibold text-[#005080] hover:bg-[#E7F1F7] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#005080]"><ArrowLeft className="h-4 w-4" />Change payment method</button>
            <div className="mt-5 border-b border-[#005080]/15 pb-5"><p className="text-sm font-medium text-[#12364B]/70">Step 2 of 2 · {paymentMethod === 'online' ? 'Pay online' : 'Wave receipt'}</p><h1 ref={buyerDetailsHeadingRef} tabIndex={-1} id="buyer-details-heading" className="mt-1 text-2xl font-semibold text-[#005080] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#005080]">{paymentMethod === 'online' ? 'Your details' : 'Confirm your Wave payment'}</h1><p className="mt-2 text-sm leading-6 text-[#12364B]/75">{event.title} · D{tier.price} · {event.location}</p></div>
            <form onSubmit={handleSubmit} className="mt-5 space-y-4">
              <label className="block text-sm font-semibold text-[#12364B]" htmlFor="buyer-name">Full name<input id="buyer-name" required autoComplete="name" value={buyerName} onChange={(e) => setBuyerName(e.target.value)} className="mt-2 min-h-12 w-full rounded-lg border border-[#005080]/30 bg-white px-4 text-base text-[#12364B] outline-none focus:border-[#005080] focus:ring-2 focus:ring-[#005080]/20" /></label>
              <label className="block text-sm font-semibold text-[#12364B]" htmlFor="buyer-email">Email for your ticket<input id="buyer-email" required type="email" autoComplete="email" value={buyerEmail} onChange={(e) => setBuyerEmail(e.target.value)} className="mt-2 min-h-12 w-full rounded-lg border border-[#005080]/30 bg-white px-4 text-base text-[#12364B] outline-none focus:border-[#005080] focus:ring-2 focus:ring-[#005080]/20" /></label>
              <label className="block text-sm font-semibold text-[#12364B]" htmlFor="buyer-matric">Matric number<input id="buyer-matric" required autoComplete="off" value={matric} onChange={(e) => setMatric(e.target.value)} className="mt-2 min-h-12 w-full rounded-lg border border-[#005080]/30 bg-white px-4 text-base text-[#12364B] outline-none focus:border-[#005080] focus:ring-2 focus:ring-[#005080]/20" /></label>
              <label className="block text-sm font-semibold text-[#12364B]" htmlFor="buyer-phone">Phone number<input id="buyer-phone" required type="tel" autoComplete="tel" value={phone} onChange={(e) => setPhone(e.target.value)} className="mt-2 min-h-12 w-full rounded-lg border border-[#005080]/30 bg-white px-4 text-base text-[#12364B] outline-none focus:border-[#005080] focus:ring-2 focus:ring-[#005080]/20" /></label>
              {paymentMethod === 'wave' && <div><label className="block text-sm font-semibold text-[#12364B]" htmlFor="wave-receipt">Receipt screenshot<input id="wave-receipt" required type="file" accept="image/jpeg,image/png,image/webp" onChange={(e) => setFile(e.target.files?.[0] || null)} className="mt-2 block min-h-12 w-full rounded-lg border border-[#005080]/30 bg-white text-sm text-[#12364B] file:mr-4 file:min-h-12 file:border-0 file:bg-[#E7F1F7] file:px-4 file:font-semibold file:text-[#005080]" /></label><p className="mt-2 text-xs text-[#12364B]/65">JPG, PNG or WebP · up to 8 MB</p></div>}
              <button disabled={submitting} type="submit" className="inline-flex min-h-12 w-full items-center justify-center gap-2 rounded-full bg-[#005080] px-5 font-semibold text-white hover:bg-[#003B5E] disabled:opacity-60">{submitting ? <LoaderCircle className="h-5 w-5 animate-spin" /> : paymentMethod === 'online' ? <>Continue to secure payment <ArrowRight className="h-4 w-4" /></> : <><UploadCloud className="h-4 w-4" />Submit Wave receipt</>}</button>
              <p className="flex items-start gap-2 text-xs leading-5 text-[#12364B]/70">{paymentMethod === 'online' ? <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-[#005080]" /> : <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-[#005080]" />}{paymentMethod === 'online' ? 'Your ticket will be emailed after successful payment.' : 'ITCA will review your payment and email your ticket after approval.'}</p>
            </form>
          </section>}
        </>}
      </div>
    </div>
  </LandingLayout>;
};

export default NationwideTourPage;
