/** Who is speaking, as the cast knows them: the name over the text box without its title. */
export function portraitId(speaker: string): string {
  const name = speaker.trim().replace(/^the\s+/i, '').toLowerCase();
  if (name === 'foreman ash') return 'ash';
  return name === '???' ? 'dot' : name;
}
