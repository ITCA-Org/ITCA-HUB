import { Download, CheckCircle2 } from 'lucide-react';
import { EventProps } from '@/types/interfaces/event';
import { TicketProps } from '@/types/interfaces/ticket';
import { ticketFlowButtonClassName, TICKET_BUTTON_BLUE } from '@/components/tickets/ticket-flow-shell';

export { TICKET_BLUE } from '@/components/tickets/ticket-flow-shell';

interface EventTicketCardProps {
  ticket: TicketProps;
  event: Pick<EventProps, 'title'>;
  ticketImageUrl: string;
  downloadUrl?: string;
  printableId?: string;
}

export function EventTicketCard({
  ticket,
  event,
  ticketImageUrl,
  downloadUrl,
  printableId = 'printable-ticket',
}: EventTicketCardProps) {
  const imageUrl = ticket.imageUrl || ticketImageUrl;

  return (
    <div className="mx-auto flex h-full w-full max-w-[380px] flex-col">
      <figure
        id={printableId}
        className="flex flex-col items-center print:h-auto print:max-w-[380px] print:bg-white"
      >
        <img
          src={imageUrl}
          alt={`ITCA ticket for ${event.title}, ticket ${ticket.ticketNumber}`}
          className="block h-auto w-full rounded-xl object-contain shadow-lg print:w-full print:rounded-none print:shadow-none"
        />
        {ticket.isCheckedIn && (
          <figcaption className="mt-3 inline-flex items-center gap-1.5 rounded-full bg-emerald-50 px-3 py-1.5 text-xs font-semibold text-emerald-700 ring-1 ring-emerald-200 print:hidden">
            <CheckCircle2 aria-hidden="true" className="h-3.5 w-3.5" />
            Checked in
            {ticket.usedAt && (
              <span className="font-normal text-emerald-600">
                · {new Date(ticket.usedAt).toLocaleString()}
              </span>
            )}
          </figcaption>
        )}
      </figure>

      {downloadUrl && (
        <a
          href={downloadUrl}
          download={`${ticket.ticketNumber}.jpg`}
          className={`mt-3 shrink-0 print:hidden ${ticketFlowButtonClassName}`}
          style={{ backgroundColor: TICKET_BUTTON_BLUE }}
        >
          <span className="flex h-8 w-8 items-center justify-center rounded-full bg-black/25">
            <Download aria-hidden="true" className="h-4 w-4" />
          </span>
          Download JPEG Ticket
        </a>
      )}
    </div>
  );
}
