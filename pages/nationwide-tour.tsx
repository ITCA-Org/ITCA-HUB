import { FormEvent, useEffect, useState } from 'react';
import axios from 'axios';
import { ArrowRight, CheckCircle2, CreditCard, LoaderCircle, UploadCloud, Waves } from 'lucide-react';
import { toast } from 'sonner';
import LandingLayout from '@/components/landing-page/landing-layout';
import PageHeading from '@/components/landing-page/page-heading';
import { BASE_URL } from '@/utils/url';
import { getErrorMessage } from '@/utils/error';

type TourEvent = { _id: string; title: string; date: string; location: string; imageUrl?: string; ticketTiers?: { type: 'standard' | 'premium'; enabled: boolean; label: string; price: number }[] };

const NationwideTourPage = () => {
  const [event, setEvent] = useState<TourEvent | null>(null);
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [onlineName, setOnlineName] = useState('');
  const [onlineEmail, setOnlineEmail] = useState('');
  const [onlineMatric, setOnlineMatric] = useState('');
  const [onlinePhone, setOnlinePhone] = useState('');
  const [waveName, setWaveName] = useState('');
  const [matric, setMatric] = useState('');
  const [phone, setPhone] = useState('');
  const [waveEmail, setWaveEmail] = useState('');
  const [file, setFile] = useState<File | null>(null);

  useEffect(() => {
    axios.get(`${BASE_URL}/events/upcoming?page=1&limit=100`).then(({ data }) => {
      const found = (data.data as TourEvent[]).find((item) => /nationwide\s+tour/i.test(item.title));
      setEvent(found || null);
    }).catch(() => toast.error('Could not load tour details')).finally(() => setLoading(false));
  }, []);

  const tier = event?.ticketTiers?.find((item) => item.enabled);

  const payOnline = async () => {
    if (!event || !tier || !onlineName.trim() || !onlineEmail.trim() || !onlineMatric.trim() || !onlinePhone.trim()) { toast.error('Enter your name, matric number, phone and email to continue'); return; }
    setSubmitting(true);
    try {
      const { data } = await axios.post(`${BASE_URL}/tickets/checkout`, { eventId: event._id, tierType: tier.type, buyerName: onlineName.trim(), buyerEmail: onlineEmail.trim(), matricNumber: onlineMatric.trim(), phone: onlinePhone.trim() });
      window.location.assign(data.data.paymentLink);
    } catch (error) { toast.error('Could not start payment', { description: getErrorMessage(error as Error).message }); setSubmitting(false); }
  };

  const submitWave = async (e: FormEvent) => {
    e.preventDefault();
    if (!event || !tier || !file) { toast.error('Choose your receipt screenshot'); return; }
    setSubmitting(true);
    const form = new FormData();
    form.append('eventId', event._id); form.append('tierType', tier.type);
    form.append('buyerName', waveName.trim()); form.append('matricNumber', matric.trim());
    form.append('phone', phone.trim()); form.append('buyerEmail', waveEmail.trim()); form.append('receipt', file);
    try {
      await axios.post(`${BASE_URL}/tickets/wave-receipts`, form);
      toast.success('Receipt submitted', { description: 'ITCA will review your payment and email your ticket after approval.' });
      setWaveName(''); setMatric(''); setPhone(''); setWaveEmail(''); setFile(null);
      const picker = document.getElementById('wave-receipt') as HTMLInputElement | null;
      if (picker) picker.value = '';
    } catch (error) { toast.error('Could not submit receipt', { description: getErrorMessage(error as Error).message }); }
    finally { setSubmitting(false); }
  };

  return <LandingLayout path="/nationwide-tour" title="ITCA Nationwide Tour | ITCA Hub" description="Book your ITCA Nationwide Tour ticket online or submit your Wave payment receipt for confirmation." showNewsletter={false}>
    <PageHeading title="ITCA Nationwide Tour" description="Choose online payment through ModemPay or submit your Wave receipt for review." />
    <main className="bg-[#F2F7FA] px-5 pb-16 pt-8 text-[#12364B] sm:px-10 sm:pt-12 lg:px-16">
      <div className="mx-auto max-w-5xl">
        {loading ? <div className="flex min-h-64 items-center justify-center"><LoaderCircle className="h-8 w-8 animate-spin text-[#005080]" /></div> : !event || !tier ? <section className="rounded-2xl border border-[#005080]/15 bg-white p-8 text-center"><h2 className="text-xl font-semibold text-[#005080]">Ticket sales are not open yet</h2><p className="mt-2 text-sm text-[#12364B]/70">Please check back when Nationwide Tour tickets are available.</p></section> : <>
          <section className="overflow-hidden rounded-2xl border border-[#005080]/15 bg-white shadow-[0_24px_70px_rgba(10,48,69,0.08)]">
            {event.imageUrl && <img src={event.imageUrl} alt={event.title} className="h-52 w-full object-cover sm:h-72" />}
            <div className="flex flex-wrap items-end justify-between gap-4 p-5 sm:p-8"><div><p className="text-sm font-semibold text-[#005080]">ITCA · UTG</p><h1 className="mt-2 text-3xl font-semibold leading-tight text-[#005080] sm:text-4xl">{event.title}</h1><p className="mt-2 text-sm text-[#12364B]/70">{new Date(event.date).toLocaleDateString('en-GB', { dateStyle: 'long' })} · {event.location}</p></div><p className="text-3xl font-semibold text-[#005080]">D{tier.price}</p></div>
          </section>
          <form onSubmit={submitWave} className="mt-6 grid gap-5 lg:grid-cols-2">
            <section className="rounded-2xl border border-[#005080]/15 bg-white p-5 sm:p-7"><div className="flex items-center gap-3"><span className="rounded-full bg-[#E7F1F7] p-3 text-[#005080]"><CreditCard className="h-5 w-5" /></span><div><h2 className="text-xl font-semibold text-[#005080]">Pay online</h2><p className="text-sm text-[#12364B]/65">Secure checkout through ModemPay</p></div></div>
              <label className="mb-2 mt-6 block text-sm font-semibold" htmlFor="online-name">Full name</label><input id="online-name" required value={onlineName} onChange={(e) => setOnlineName(e.target.value)} autoComplete="name" className="min-h-12 w-full rounded-lg border border-[#005080]/25 bg-white px-4 text-base outline-none focus:ring-2 focus:ring-[#005080]/20" />
              <label className="mb-2 mt-4 block text-sm font-semibold" htmlFor="online-email">Email for your ticket</label><input id="online-email" required type="email" value={onlineEmail} onChange={(e) => setOnlineEmail(e.target.value)} autoComplete="email" className="min-h-12 w-full rounded-lg border border-[#005080]/25 bg-white px-4 text-base outline-none focus:ring-2 focus:ring-[#005080]/20" />
              <label className="mb-2 mt-4 block text-sm font-semibold" htmlFor="online-matric">Matric number</label><input id="online-matric" required value={onlineMatric} onChange={(e) => setOnlineMatric(e.target.value)} className="min-h-12 w-full rounded-lg border border-[#005080]/25 bg-white px-4 text-base outline-none focus:ring-2 focus:ring-[#005080]/20" />
              <label className="mb-2 mt-4 block text-sm font-semibold" htmlFor="online-phone">Phone number</label><input id="online-phone" required type="tel" value={onlinePhone} onChange={(e) => setOnlinePhone(e.target.value)} autoComplete="tel" className="min-h-12 w-full rounded-lg border border-[#005080]/25 bg-white px-4 text-base outline-none focus:ring-2 focus:ring-[#005080]/20" />
              <button type="button" disabled={submitting} onClick={() => void payOnline()} className="mt-6 inline-flex min-h-12 w-full items-center justify-center gap-2 rounded-full bg-[#005080] px-5 font-semibold text-white hover:bg-[#003B5E] disabled:opacity-50">{submitting ? <LoaderCircle className="h-5 w-5 animate-spin" /> : <>Continue to payment <ArrowRight className="h-4 w-4" /></>}</button><p className="mt-3 text-xs leading-5 text-[#12364B]/60">Your ticket PDF will be emailed to you after successful payment.</p>
            </section>
            <section className="rounded-2xl border border-[#005080]/15 bg-white p-5 sm:p-7"><div className="flex items-center gap-3"><span className="rounded-full bg-[#E7F1F7] p-3 text-[#005080]"><Waves className="h-5 w-5" /></span><div><h2 className="text-xl font-semibold text-[#005080]">I paid with Wave</h2><p className="text-sm text-[#12364B]/65">Upload your receipt for admin confirmation</p></div></div>
              <label className="mb-2 mt-6 block text-sm font-semibold" htmlFor="wave-name">Full name</label><input id="wave-name" required value={waveName} onChange={(e) => setWaveName(e.target.value)} autoComplete="name" className="min-h-12 w-full rounded-lg border border-[#005080]/25 bg-white px-4 text-base outline-none focus:ring-2 focus:ring-[#005080]/20" />
              <label className="mb-2 mt-4 block text-sm font-semibold" htmlFor="wave-matric">Matric number</label><input id="wave-matric" required value={matric} onChange={(e) => setMatric(e.target.value)} className="min-h-12 w-full rounded-lg border border-[#005080]/25 bg-white px-4 text-base outline-none focus:ring-2 focus:ring-[#005080]/20" />
              <div className="mt-4 grid gap-4 sm:grid-cols-2"><div><label className="mb-2 block text-sm font-semibold" htmlFor="wave-phone">Phone number</label><input id="wave-phone" required type="tel" value={phone} onChange={(e) => setPhone(e.target.value)} autoComplete="tel" className="min-h-12 w-full rounded-lg border border-[#005080]/25 bg-white px-4 text-base outline-none focus:ring-2 focus:ring-[#005080]/20" /></div><div><label className="mb-2 block text-sm font-semibold" htmlFor="wave-email">Email</label><input id="wave-email" required type="email" value={waveEmail} onChange={(e) => setWaveEmail(e.target.value)} autoComplete="email" className="min-h-12 w-full rounded-lg border border-[#005080]/25 bg-white px-4 text-base outline-none focus:ring-2 focus:ring-[#005080]/20" /></div></div>
              <label className="mb-2 mt-4 block text-sm font-semibold" htmlFor="wave-receipt">Receipt screenshot</label><input id="wave-receipt" required type="file" accept="image/jpeg,image/png,image/webp" onChange={(e) => setFile(e.target.files?.[0] || null)} className="block min-h-12 w-full rounded-lg border border-[#005080]/25 bg-white text-sm file:mr-4 file:h-12 file:border-0 file:bg-[#E7F1F7] file:px-4 file:font-semibold file:text-[#005080]" /><p className="mt-2 text-xs text-[#12364B]/60">JPG, PNG or WebP · up to 8 MB</p>
              <button disabled={submitting} type="submit" className="mt-5 inline-flex min-h-12 w-full items-center justify-center gap-2 rounded-full border border-[#005080] px-5 font-semibold text-[#005080] hover:bg-[#F2F7FA] disabled:opacity-50">{submitting ? <LoaderCircle className="h-5 w-5 animate-spin" /> : <><UploadCloud className="h-4 w-4" />Submit Wave receipt</>}</button><p className="mt-3 flex items-start gap-2 text-xs leading-5 text-[#12364B]/60"><CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-[#005080]" />Your ticket is emailed after an admin confirms your payment.</p>
            </section>
          </form>
        </>}
      </div>
    </main>
  </LandingLayout>;
};

export default NationwideTourPage;
