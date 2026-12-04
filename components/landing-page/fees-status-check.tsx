'use client';

import { FormEvent, useState } from 'react';
import { Loader, Search } from 'lucide-react';
import { toast } from 'sonner';
import { checkDuesStatus, DuesStatusResult } from '@/hooks/dues/use-dues';
import { getErrorMessage } from '@/utils/error';
import { FEE_TOTAL_REQUIRED, formatFeeAmount, getFeeBalanceRemaining } from '@/utils/fees';

const inputClass =
  'min-h-12 w-full rounded-lg border border-[#005080]/30 bg-white px-4 py-3 text-base text-[#12364B] placeholder:text-[#12364B]/55 focus:border-[#005080] focus:outline-none focus:ring-2 focus:ring-[#005080]/20';

const FeesStatusCheck = () => {
  const [matricNumber, setMatricNumber] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const [result, setResult] = useState<DuesStatusResult | null>(null);

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (!matricNumber.trim()) {
      toast.error('Enter your matric number');
      return;
    }

    setIsLoading(true);
    setResult(null);
    try {
      const data = await checkDuesStatus({
        matricNumber: matricNumber.trim(),
      });
      setResult(data);
      setMatricNumber(data.matricNumber);
    } catch (err: unknown) {
      const { message } = getErrorMessage(err as Error);
      toast.error('Could not find dues record', { description: message });
    } finally {
      setIsLoading(false);
    }
  };

  const balance =
    result == null
      ? 0
      : (result.balanceRemaining ??
        getFeeBalanceRemaining(result.totalPaid, result.feeTotalRequired));

  return (
    <section
      id="fee-status"
      style={{ scrollMarginTop: '8rem' }}
      className="bg-[#F2F7FA] px-5 py-10 sm:px-10 sm:py-12 lg:px-16"
    >
      <div className="mx-auto grid max-w-[1400px] gap-7 lg:grid-cols-[minmax(0,0.9fr)_minmax(0,1.1fr)] lg:gap-16">
        <div>
          <h2 className="text-2xl font-semibold text-[#005080] sm:text-3xl">Check your fee status</h2>
          <p className="mt-2 max-w-xl text-base leading-7 text-[#12364B]/80">
            Enter your matric number to see your payments and what remains toward{' '}
            {formatFeeAmount(FEE_TOTAL_REQUIRED)}.
          </p>
        </div>

        <div>
          <form onSubmit={handleSubmit} className="grid gap-3 sm:grid-cols-[minmax(0,1fr)_auto] sm:items-end">
            <label htmlFor="dues-matric-number" className="block text-sm font-semibold text-[#12364B]">
              Matric number
              <input
                id="dues-matric-number"
                name="matricNumber"
                required
                value={matricNumber}
                onChange={(e) => setMatricNumber(e.target.value)}
                placeholder="e.g. UTG/ICT/2023/001"
                className={`${inputClass} mt-2`}
                autoComplete="off"
                autoCapitalize="characters"
              />
            </label>
            <button
              type="submit"
              disabled={isLoading}
              className="inline-flex min-h-12 w-full items-center justify-center gap-2 rounded-full bg-[#005080] itca-blue-surface px-6 text-sm font-semibold text-[var(--itca-accent-ink)] transition hover:brightness-110 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#005080] disabled:opacity-60 sm:w-auto"
            >
              {isLoading ? <Loader className="h-4 w-4 animate-spin" /> : <Search className="h-4 w-4" />}
              {isLoading ? 'Checking…' : 'Check status'}
            </button>
          </form>

          {result && (
            <div role="status" aria-live="polite" className="mt-7 border-t border-[#005080]/20 pt-5 text-[#005080]">
              <dl className="grid gap-x-8 gap-y-5 sm:grid-cols-2">
                <div>
                  <dt className="text-sm text-[#12364B]/70">Matric number</dt>
                  <dd className="mt-1 font-semibold">{result.matricNumber}</dd>
                </div>
                <div>
                  <dt className="text-sm text-[#12364B]/70">Total paid</dt>
                  <dd className="mt-1 font-semibold">{formatFeeAmount(result.totalPaid)} / {formatFeeAmount(result.feeTotalRequired)}</dd>
                </div>
                <div>
                  <dt className="text-sm text-[#12364B]/70">Balance remaining</dt>
                  <dd className={`mt-1 font-semibold ${balance <= 0 ? 'text-green-800' : 'text-amber-800'}`}>
                    {balance <= 0 ? 'Full fee met' : formatFeeAmount(balance)}
                  </dd>
                </div>
                <div>
                  <dt className="text-sm text-[#12364B]/70">Audit eligibility</dt>
                  <dd className={`mt-1 font-semibold ${result.auditEligible ? 'text-green-800' : 'text-amber-800'}`}>
                    {result.auditEligible ? 'Audit eligible' : 'Not yet eligible'}
                  </dd>
                </div>
              </dl>

              {result.payments.length > 0 && (
                <div className="mt-6 border-t border-[#005080]/15 pt-4">
                  <p className="mb-2 text-sm font-semibold">Payment history</p>
                  <ul className="divide-y divide-[#005080]/10 text-sm">
                    {result.payments.map((payment, index) => (
                      <li key={`${payment.receiptNumber || index}-${payment.paidAt}`} className="flex justify-between gap-3 py-2">
                        <span className="truncate text-[#12364B]/75">
                          {payment.receiptNumber || 'Receipt'}
                          {payment.paidAt ? ` · ${new Date(payment.paidAt).toLocaleDateString()}` : ''}
                        </span>
                        <span className="shrink-0 font-medium">{formatFeeAmount(payment.amount)}</span>
                      </li>
                    ))}
                  </ul>
                </div>
              )}
            </div>
          )}
        </div>
      </div>
    </section>
  );
};

export default FeesStatusCheck;
