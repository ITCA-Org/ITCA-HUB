import { FormEvent, useCallback, useEffect, useState } from 'react';
import axios from 'axios';
import { Check, ExternalLink, LoaderCircle, RefreshCw, Save, Settings2, TicketCheck, X } from 'lucide-react';
import { toast } from 'sonner';
import DashboardLayout from '@/components/dashboard/layout/dashboard-layout';
import DashboardPageHeader from '@/components/dashboard/layout/dashboard-page-header';
import { BASE_URL, JEETIX_BASE_URL } from '@/utils/url';
import { UserAuth } from '@/types';
import { NextApiRequest } from 'next';
import { requireAdminAuth } from '@/utils/auth';

type TourEvent = {
  _id?: string; title: string; description: string; date: string; time: string; location: string;
  capacity: number; imageUrl?: string; status: 'upcoming' | 'ongoing' | 'completed';
  ticketingEnabled: boolean; ticketTiers: { type: 'standard' | 'premium'; enabled: boolean; label: string; price: number; quantityLimit?: number | null }[];
};
type Receipt = {
  _id: string; buyerName: string; buyerEmail: string; matricNumber: string; phone: string;
  amount: number; currency: string; waveReceiptStatus: 'pending' | 'approved' | 'rejected';
  createdAt: string; previewUrl?: string;
};

const inputClass = 'min-h-11 w-full rounded-lg border border-[#005080]/20 bg-white px-3 text-sm text-[#12364B] outline-none focus:border-[#005080] focus:ring-2 focus:ring-[#005080]/15';
const emptyTour: TourEvent = { title: 'ITCA Nationwide Tour', description: '', date: '', time: '', location: '', capacity: 100, status: 'upcoming', ticketingEnabled: true, ticketTiers: [{ type: 'standard', enabled: true, label: 'Nationwide Tour Ticket', price: 0, quantityLimit: null }] };

const NationwideTourAdminPage = ({ userData }: { userData: UserAuth }) => {
  const [tour, setTour] = useState<TourEvent>(emptyTour);
  const [receipts, setReceipts] = useState<Receipt[]>([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [busyId, setBusyId] = useState('');
  const [loadingReceiptId, setLoadingReceiptId] = useState('');
  const [tab, setTab] = useState<'settings' | 'receipts'>('settings');

  const loadTour = useCallback(async () => {
    const { data } = await axios.get(`${BASE_URL}/events/nationwide-tour`, { headers: { Authorization: `Bearer ${userData.token}` } });
    if (data.data) {
      const item = data.data as TourEvent;
      const tier = item.ticketTiers?.find((entry) => entry.enabled) || item.ticketTiers?.[0];
      setTour({ ...item, date: item.date ? new Date(item.date).toISOString().slice(0, 10) : '', time: item.time ? new Date(item.time).toISOString().slice(11, 16) : '', ticketTiers: [{ type: 'standard', enabled: true, label: tier?.label || 'Nationwide Tour Ticket', price: tier?.price || 0, quantityLimit: tier?.quantityLimit ?? null }] });
    } else setTour(emptyTour);
  }, [userData.token]);

  const loadReceipts = useCallback(async () => {
    const { data } = await axios.get(`${BASE_URL}/tickets/wave-receipts/admin`, { headers: { Authorization: `Bearer ${userData.token}` } });
    setReceipts(data.data as Receipt[]);
  }, [userData.token]);

  const refresh = useCallback(async () => {
    setLoading(true);
    try { await Promise.all([loadTour(), loadReceipts()]); }
    catch { toast.error('Could not load Nationwide Tour admin data'); }
    finally { setLoading(false); }
  }, [loadTour, loadReceipts]);
  useEffect(() => { void refresh(); }, [refresh]);

  const loadReceiptImage = async (receiptId: string) => {
    setLoadingReceiptId(receiptId);
    try {
      const { data } = await axios.get(`${BASE_URL}/tickets/wave-receipts/${receiptId}/image`, { headers: { Authorization: `Bearer ${userData.token}` } });
      setReceipts((current) => current.map((receipt) => receipt._id === receiptId ? { ...receipt, previewUrl: data.data.receiptUrl } : receipt));
    } catch {
      toast.error('Could not load receipt image. Please try again.');
    } finally {
      setLoadingReceiptId('');
    }
  };

  const save = async (e: FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      let imageUrl = tour.imageUrl || '';
      const picker = document.getElementById('tour-banner') as HTMLInputElement | null;
      const file = picker?.files?.[0];
      if (file) {
        if (!['image/jpeg', 'image/png', 'image/webp'].includes(file.type) || file.size > 5 * 1024 * 1024) throw new Error('Choose a JPG, PNG or WebP image under 5 MB.');
        const upload = new FormData(); upload.append('file', file); upload.append('folder', 'events');
        const uploaded = await axios.post(`${JEETIX_BASE_URL}/api/storage/upload`, upload);
        imageUrl = uploaded.data.data.fileUrl;
      }
      const date = new Date(`${tour.date}T00:00:00`).toISOString();
      const time = new Date(`${tour.date}T${tour.time || '00:00'}:00`).toISOString();
      await axios.put(`${BASE_URL}/events/nationwide-tour`, { ...tour, date, time, imageUrl, ticketingEnabled: true, ticketTiers: [{ ...tour.ticketTiers[0], type: 'standard', enabled: true }] }, { headers: { Authorization: `Bearer ${userData.token}` } });
      setTour((current) => ({ ...current, imageUrl }));
      if (picker) picker.value = '';
      toast.success('Nationwide Tour settings saved');
    } catch (error) {
      toast.error('Could not save settings', { description: axios.isAxiosError(error) ? error.response?.data?.message || error.message : (error as Error).message });
    } finally { setSaving(false); }
  };

  const review = async (id: string, approved: boolean) => {
    setBusyId(id);
    try {
      await axios.patch(`${BASE_URL}/tickets/wave-receipts/${id}/review`, { approved }, { headers: { Authorization: `Bearer ${userData.token}` } });
      toast.success(approved ? 'Payment approved and ticket emailed' : 'Receipt rejected');
      await loadReceipts();
    } catch (error) { toast.error('Could not review receipt', { description: axios.isAxiosError(error) ? error.response?.data?.message || error.message : 'Please retry.' }); }
    finally { setBusyId(''); }
  };

  const setField = <K extends keyof TourEvent>(field: K, value: TourEvent[K]) => setTour((current) => ({ ...current, [field]: value }));
  const updateTier = (field: 'label' | 'price' | 'quantityLimit', value: string) => setTour((current) => ({ ...current, ticketTiers: [{ ...current.ticketTiers[0], [field]: field === 'price' || field === 'quantityLimit' ? (value === '' ? 0 : Number(value)) : value }] }));

  return <DashboardLayout token={userData.token}>
    <DashboardPageHeader title="Nationwide Tour" description="Manage tour details, ticket sales and Wave payment confirmations from one place." actions={<button onClick={() => void refresh()} className="inline-flex min-h-11 items-center gap-2 rounded-full border border-[#005080]/20 px-4 text-sm font-semibold text-[#005080]"><RefreshCw className="h-4 w-4" />Refresh</button>} />
    <div className="mb-6 flex gap-2 border-b border-[#005080]/15">
      <button onClick={() => setTab('settings')} className={`inline-flex min-h-11 items-center gap-2 border-b-2 px-4 text-sm font-semibold ${tab === 'settings' ? 'border-[#005080] text-[#005080]' : 'border-transparent text-[#12364B]/60'}`}><Settings2 className="h-4 w-4" />Tour settings</button>
      <button onClick={() => setTab('receipts')} className={`inline-flex min-h-11 items-center gap-2 border-b-2 px-4 text-sm font-semibold ${tab === 'receipts' ? 'border-[#005080] text-[#005080]' : 'border-transparent text-[#12364B]/60'}`}><TicketCheck className="h-4 w-4" />Wave receipts <span className="rounded-full bg-[#E7F1F7] px-2 py-0.5 text-xs">{receipts.filter((item) => item.waveReceiptStatus === 'pending').length}</span></button>
    </div>
    {loading ? <div className="flex min-h-64 justify-center pt-16"><LoaderCircle className="h-8 w-8 animate-spin text-[#005080]" /></div> : tab === 'settings' ? <form onSubmit={save} className="grid gap-6 xl:grid-cols-[minmax(0,1fr)_340px]">
      <section className="space-y-5 rounded-2xl border border-[#005080]/15 bg-white p-5 sm:p-7">
        <div><h2 className="text-xl font-semibold text-[#005080]">Tour details</h2><p className="mt-1 text-sm text-[#12364B]/60">These details appear on the public booking page and ticket.</p></div>
        <div className="grid gap-4 sm:grid-cols-2"><label className="text-sm font-semibold text-[#12364B]">Display title<input className={`${inputClass} mt-2`} required minLength={2} maxLength={200} value={tour.title} onChange={(e) => setField('title', e.target.value)} /></label><label className="text-sm font-semibold text-[#12364B]">Venue / meeting point<input className={`${inputClass} mt-2`} required value={tour.location} onChange={(e) => setField('location', e.target.value)} /></label><label className="text-sm font-semibold text-[#12364B]">Tour date<input className={`${inputClass} mt-2`} required type="date" value={tour.date} onChange={(e) => setField('date', e.target.value)} /></label><label className="text-sm font-semibold text-[#12364B]">Start time<input className={`${inputClass} mt-2`} required type="time" value={tour.time} onChange={(e) => setField('time', e.target.value)} /></label></div>
        <label className="block text-sm font-semibold text-[#12364B]">Description<textarea className={`${inputClass} mt-2 min-h-28 py-3`} required minLength={10} maxLength={1000} value={tour.description} onChange={(e) => setField('description', e.target.value)} /></label>
        <label className="block text-sm font-semibold text-[#12364B]">Tour banner<input id="tour-banner" className={`${inputClass} mt-2 h-auto py-3`} type="file" accept="image/jpeg,image/png,image/webp" /><span className="mt-1 block text-xs font-normal text-[#12364B]/55">Optional replacement image · JPG, PNG or WebP · up to 5 MB</span></label>
        {tour.imageUrl && <img src={tour.imageUrl} alt="Current Nationwide Tour banner" className="max-h-60 w-full rounded-xl bg-[#F2F7FA] object-cover" />}
      </section>
      <section className="h-fit space-y-5 rounded-2xl border border-[#005080]/15 bg-white p-5 sm:p-7"><div><h2 className="text-xl font-semibold text-[#005080]">Ticket sales</h2><p className="mt-1 text-sm text-[#12364B]/60">ModemPay and Wave use the same ticket price.</p></div><label className="block text-sm font-semibold text-[#12364B]">Ticket label<input className={`${inputClass} mt-2`} required value={tour.ticketTiers[0]?.label || ''} onChange={(e) => updateTier('label', e.target.value)} /></label><label className="block text-sm font-semibold text-[#12364B]">Price (GMD)<input className={`${inputClass} mt-2`} required min="1" step="1" type="number" value={tour.ticketTiers[0]?.price || ''} onChange={(e) => updateTier('price', e.target.value)} /></label><label className="block text-sm font-semibold text-[#12364B]">Capacity<input className={`${inputClass} mt-2`} required min="1" max="10000" type="number" value={tour.capacity} onChange={(e) => setField('capacity', Number(e.target.value))} /></label><label className="block text-sm font-semibold text-[#12364B]">Sales status<select className={`${inputClass} mt-2`} value={tour.status} onChange={(e) => setField('status', e.target.value as TourEvent['status'])}><option value="upcoming">Open for booking</option><option value="ongoing">In progress</option><option value="completed">Closed</option></select></label><button disabled={saving} className="inline-flex min-h-12 w-full items-center justify-center gap-2 rounded-full bg-[#005080] px-5 font-semibold text-white disabled:opacity-50">{saving ? <LoaderCircle className="h-4 w-4 animate-spin" /> : <Save className="h-4 w-4" />}Save tour settings</button></section>
    </form> : <div className="space-y-4">{receipts.length === 0 ? <p className="rounded-2xl border border-[#005080]/15 bg-white p-8 text-center text-[#12364B]/70">No Wave receipt submissions yet.</p> : receipts.map((receipt) => <article key={receipt._id} className="grid gap-5 rounded-2xl border border-[#005080]/15 bg-white p-5 sm:grid-cols-[minmax(0,1fr)_minmax(240px,360px)] sm:p-6"><div><div className="flex flex-wrap items-start justify-between gap-3"><div><p className="text-xs font-semibold uppercase tracking-wide text-[#005080]/60">Nationwide Tour</p><h2 className="mt-1 text-xl font-semibold text-[#005080]">{receipt.buyerName}</h2></div><span className={`rounded-full px-3 py-1 text-xs font-semibold ${receipt.waveReceiptStatus === 'pending' ? 'bg-amber-100 text-amber-900' : receipt.waveReceiptStatus === 'approved' ? 'bg-green-100 text-green-900' : 'bg-red-100 text-red-900'}`}>{receipt.waveReceiptStatus}</span></div><dl className="mt-5 grid gap-3 text-sm sm:grid-cols-2"><div><dt className="text-[#12364B]/55">Matric number</dt><dd className="font-medium text-[#12364B]">{receipt.matricNumber}</dd></div><div><dt className="text-[#12364B]/55">Phone</dt><dd className="font-medium text-[#12364B]">{receipt.phone}</dd></div><div><dt className="text-[#12364B]/55">Email</dt><dd className="break-all font-medium text-[#12364B]">{receipt.buyerEmail}</dd></div><div><dt className="text-[#12364B]/55">Amount</dt><dd className="font-medium text-[#12364B]">D{receipt.amount}</dd></div><div><dt className="text-[#12364B]/55">Submitted</dt><dd className="font-medium text-[#12364B]">{new Date(receipt.createdAt).toLocaleString()}</dd></div></dl>{receipt.waveReceiptStatus === 'pending' && <div className="mt-6 flex flex-wrap gap-3"><button disabled={!!busyId} onClick={() => void review(receipt._id, true)} className="inline-flex min-h-11 items-center gap-2 rounded-full bg-[#005080] px-5 text-sm font-semibold text-white disabled:opacity-50">{busyId === receipt._id ? <LoaderCircle className="h-4 w-4 animate-spin" /> : <Check className="h-4 w-4" />}Approve and email ticket</button><button disabled={!!busyId} onClick={() => void review(receipt._id, false)} className="inline-flex min-h-11 items-center gap-2 rounded-full border border-red-200 px-5 text-sm font-semibold text-red-800 disabled:opacity-50"><X className="h-4 w-4" />Reject</button></div>}</div><div className="relative flex min-h-56 items-center justify-center overflow-hidden rounded-xl bg-[#F2F7FA]">{receipt.previewUrl ? <a href={receipt.previewUrl} target="_blank" rel="noreferrer" className="group relative block h-full min-h-56 w-full focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#005080]"><img src={receipt.previewUrl} alt={`Wave payment receipt submitted by ${receipt.buyerName}`} className="h-full max-h-[420px] min-h-56 w-full object-contain" /><span className="absolute bottom-3 right-3 inline-flex items-center gap-1 rounded-full bg-white px-3 py-2 text-xs font-semibold text-[#005080] shadow">Open image <ExternalLink className="h-3.5 w-3.5" /></span></a> : <button type="button" disabled={loadingReceiptId === receipt._id} onClick={() => void loadReceiptImage(receipt._id)} className="inline-flex min-h-11 items-center gap-2 rounded-full bg-white px-4 text-sm font-semibold text-[#005080] shadow-sm disabled:opacity-60">{loadingReceiptId === receipt._id ? <LoaderCircle className="h-4 w-4 animate-spin" /> : <ExternalLink className="h-4 w-4" />}{loadingReceiptId === receipt._id ? 'Loading receipt…' : 'View receipt'}</button>}</div></article>)}</div>}
  </DashboardLayout>;
};

export default NationwideTourAdminPage;
export const getServerSideProps = async ({ req }: { req: NextApiRequest }) => requireAdminAuth(req);
