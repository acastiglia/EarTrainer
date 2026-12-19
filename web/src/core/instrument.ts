export type Instrument = "piano" | "synth";

export const instruments: readonly Instrument[] = ["piano", "synth"];

const titles: Record<Instrument, string> = { piano: "Piano", synth: "Synthesizer" };

export function isInstrument(value: unknown): value is Instrument {
  return instruments.includes(value as Instrument);
}

export function instrumentTitle(instrument: Instrument): string {
  return titles[instrument];
}
