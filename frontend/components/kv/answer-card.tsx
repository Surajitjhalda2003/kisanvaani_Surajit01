'use client';

import type { Answer, Domain, Outcome } from '@backend/services/answer';
import { Button } from '@/components/ui/button';
import { SPEECH_LOCALE, speak } from '@/hooks/use-speech';

const OUTCOME_LABEL: Record<Outcome, string> = {
  answered: 'Answer',
  caveat: 'Answer with caution',
  refused: 'Not answered',
  blocked: 'Blocked for safety',
  escalated: 'Sent to expert',
  declined: 'Outside scope',
  retake: 'Retake photo',
};

const DOMAIN_LABEL: Record<Domain, string> = {
  market: 'Market',
  supply_chain: 'Orders and supply',
  finance: 'Loans and ledger',
  schemes: 'Schemes',
  crop_health: 'Crop care',
  weather: 'Weather',
  none: 'General',
};

export function AnswerCard({ question, answer }: { question: string; answer: Answer }) {
  const locale = SPEECH_LOCALE[answer.language];

  return (
    <article className="flex flex-col gap-3 border border-border bg-[#0b0820]/75 p-5 text-card-foreground">
      <p className="text-sm text-muted-foreground">You asked: {question}</p>
      <div className="flex flex-wrap items-center gap-2 text-xs">
        <span className="border border-[#a27bff]/30 px-2 py-1 font-mono text-[10px] uppercase tracking-[0.12em] text-[#d9ccff]">{OUTCOME_LABEL[answer.outcome]}</span>
        <span className="text-muted-foreground">{DOMAIN_LABEL[answer.domain]}</span>
      </div>
      <h3 className="text-pretty text-base font-semibold">{answer.headline}</h3>
      {answer.details.length > 0 ? (
        <ul className="list-disc space-y-1 pl-5 text-sm leading-relaxed">
          {answer.details.map((detail) => (
            <li key={detail}>{detail}</li>
          ))}
        </ul>
      ) : null}
      {answer.sources.length > 0 ? (
        <p className="text-xs text-muted-foreground">Sources: {answer.sources.join(', ')}</p>
      ) : null}
      {answer.escalation ? (
        <p className="text-sm">
          Ticket {answer.escalation.id} was sent to {answer.escalation.expertName}.
        </p>
      ) : null}
      <Button
        type="button"
        variant="ghost"
        size="sm"
        className="self-start"
        onClick={() => {
          const firstDetails = answer.details.slice(0, 2).join(' ');
          const sources = answer.sources.length ? `Sources: ${answer.sources.join(', ')}.` : '';
          const voiceText = [answer.headline, firstDetails, sources].filter(Boolean).join(' ').slice(0, 700);
          speak(voiceText, locale);
        }}
      >
        Listen
      </Button>
    </article>
  );
}
