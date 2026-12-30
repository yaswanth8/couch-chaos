/** A riddle in Telugu script. It breaks between phrases, and long ones get smaller type so they fit. */
export const size = (te: string) => (te.length > 90 ? 'long longest' : te.length > 60 ? 'long' : te.length > 44 ? 'mid' : 'short');

export const Telugu = ({ te }: { te: string }) => (
  <p class={`pk-te ${size(te)}`} lang="te">
    {te.split(/(?<=[,.]) /).map((phrase, i) => <>{i > 0 && ' '}<span>{phrase}</span></>)}
  </p>
);
