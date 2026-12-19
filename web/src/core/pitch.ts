export type Pitch = number;

export const middleC: Pitch = 60;
export const a4: Pitch = 69;

const sharpNames = ["C", "C♯", "D", "D♯", "E", "F", "F♯", "G", "G♯", "A", "A♯", "B"];

export function pitchClass(pitch: Pitch): number {
  return ((pitch % 12) + 12) % 12;
}

export function octave(pitch: Pitch): number {
  return Math.floor(pitch / 12) - 1;
}

export function pitchName(pitch: Pitch): string {
  return `${sharpNames[pitchClass(pitch)]}${octave(pitch)}`;
}

export function frequency(pitch: Pitch, concertA = 440): number {
  return concertA * Math.pow(2, (pitch - 69) / 12);
}

export function transposed(pitch: Pitch, semitones: number): Pitch {
  return pitch + semitones;
}
