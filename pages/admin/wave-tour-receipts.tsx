import { useCallback, useEffect, useState } from 'react';
import axios from 'axios';
import { Check, ExternalLink, LoaderCircle, RefreshCw, X } from 'lucide-react';
import DashboardLayout from '@/components/dashboard/layout/dashboard-layout';
import DashboardPageHeader from '@/components/dashboard/layout/dashboard-page-header';
import { BASE_URL } from '@/utils/url';
import { UserAuth } from '@/types';
import { NextApiRequest } from 'next';
import { requireAdminAuth } from '@/utils/auth';

type Receipt = {
  _id: string; buyerName: string; buyerEmail: string; matricNumber: string; phone: string;
  amount: number; currency: string; previewUrl?: string;
  waveReceiptStatus: 'pending' | 'approved' | 'rejected'; createdAt: string;
  eventId: { title: string; date: string; location: string };
};

const WaveTourReceiptsPage = ({ userData }: { userData: UserAuth }) => {
  const [receipts, setReceipts] = useState<Receipt[]>([]);
  const [loading, setLoading] = useState(true);
  const [busyId, setBusyId] = useState('');
  const load = useCallback(async () => {
    setLoading(true);
    try {
      const { data } = await axios.get(`${BASE_URL}/tickets/wave-receipts/admin`, { headers: { Authorization: `Bearer ${userData.token}` } });
      setReceipts(data.data);
    } finally { setLoading(false); }
  }, [userData.token]);
  useEffect(() => { void load(); }, [load]);

  useEffect(() => {
    if (!receipts.length) return;
    let cancelled = false;
    Promise.all(receipts.map(async (receipt) => {
      try {
        const { data } = await axios.get(`${BASE_URL}/tickets/wave-receipts/${receipt._id}/image`, { headers: { Authorization: `Bearer ${userData.token}` } });
        return [receipt._id, data.data.receiptUrl] as const;
      } catch { return [receipt._id, ''] as const; }
    })).then((items) => {
      if (cancelled) return;
      const urls = new Map(items);
      setReceipts((current) => current.map((item) => ({ ...item, previewUrl: urls.get(item._id) || '' })));
    });
    return () => { cancelled = true; };
  }, [receipts, userData.token]);

  const review = async (id: string, approved: boolean) => {
    setBusyId(id);
    try {
      await axios.patch(`${BASE_URL}/tickets/wave-receipts/${id}/review`, { approved }, { headers: { Authorization: `Bearer ${userData.token}` } });
      await load();
    } finally { setBusyId(''); }
  };

  return <DashboardLayout token={userData.token}>
    <DashboardPageHeader title="Wave tour receipts" description="Review Wave payment screenshots. Approving a receipt issues the ticket and emails it to the student." actions={<button onClick={() => void load()} className="inline-flex min-h-11 items-center gap-2 rounded-full border border-[#005080]/20 px-4 text-sm font-semibold text-[#005080]"><RefreshCw className="h-4 w-4" />Refresh</button>} />
    <div className="space-y-4">
      {loading ? <div className="flex justify-center py-16"><LoaderCircle className="h-8 w-8 animate-spin text-[#005080]" /></div> : receipts.length === 0 ? <p className="rounded-2xl border border-[#005080]/15 bg-white p-8 text-center text-[#12364B]/70">No Wave receipt submissions yet.</p> : receipts.map((receipt) => <article key={receipt._id} className="grid gap-5 rounded-2xl border border-[#005080]/15 bg-white p-5 sm:grid-cols-[minmax(0,1fr)_minmax(240px,360px)] sm:p-6">
        <div>
          <div className="flex flex-wrap items-start justify-between gap-3"><div><p className="text-xs font-semibold uppercase tracking-wide text-[#005080]/60">{receipt.eventId?.title || 'Nationwide Tour'}</p><h2 className="mt-1 text-xl font-semibold text-[#005080]">{receipt.buyerName}</h2></div><span className={`rounded-full px-3 py-1 text-xs font-semibold ${receipt.waveReceiptStatus === 'pending' ? 'bg-amber-100 text-amber-900' : receipt.waveReceiptStatus === 'approved' ? 'bg-green-100 text-green-900' : 'bg-red-100 text-red-900'}`}>{receipt.waveReceiptStatus}</span></div>
          <dl className="mt-5 grid gap-3 text-sm sm:grid-cols-2"><div><dt className="text-[#12364B]/55">Matric number</dt><dd className="font-medium text-[#12364B]">{receipt.matricNumber}</dd></div><div><dt className="text-[#12364B]/55">Phone</dt><dd className="font-medium text-[#12364B]">{receipt.phone}</dd></div><div><dt className="text-[#12364B]/55">Email</dt><dd className="break-all font-medium text-[#12364B]">{receipt.buyerEmail}</dd></div><div><dt className="text-[#12364B]/55">Amount</dt><dd className="font-medium text-[#12364B]">D{receipt.amount}</dd></div><div><dt className="text-[#12364B]/55">Submitted</dt><dd className="font-medium text-[#12364B]">{new Date(receipt.createdAt).toLocaleString()}</dd></div></dl>
          {receipt.waveReceiptStatus === 'pending' && <div className="mt-6 flex flex-wrap gap-3"><button disabled={!!busyId} onClick={() => void review(receipt._id, true)} className="inline-flex min-h-11 items-center gap-2 rounded-full bg-[#005080] px-5 text-sm font-semibold text-white disabled:opacity-50">{busyId === receipt._id ? <LoaderCircle className="h-4 w-4 animate-spin" /> : <Check className="h-4 w-4" />}Approve and email ticket</button><button disabled={!!busyId} onClick={() => void review(receipt._id, false)} className="inline-flex min-h-11 items-center gap-2 rounded-full border border-red-200 px-5 text-sm font-semibold text-red-800 disabled:opacity-50"><X className="h-4 w-4" />Reject</button></div>}
        </div>
        <a href={receipt.previewUrl || '#'} onClick={(e) => { if (!receipt.previewUrl) e.preventDefault(); }} target="_blank" rel="noreferrer" className="group relative block min-h-56 overflow-hidden rounded-xl bg-[#F2F7FA] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#005080]">{receipt.previewUrl ? <img src={receipt.previewUrl} alt={`Wave payment receipt submitted by ${receipt.buyerName}`} className="h-full max-h-[420px] min-h-56 w-full object-contain" /> : <span className="flex min-h-56 items-center justify-center text-sm text-[#12364B]/60">Loading receipt image…</span>}<span className="absolute bottom-3 right-3 inline-flex items-center gap-1 rounded-full bg-white px-3 py-2 text-xs font-semibold text-[#005080] shadow">Open image <ExternalLink className="h-3.5 w-3.5" /></span></a>
      </article>)}
    </div>
  </DashboardLayout>;
};

export default WaveTourReceiptsPage;

export const getServerSideProps = async ({ req }: { req: NextApiRequest }) => requireAdminAuth(req);
