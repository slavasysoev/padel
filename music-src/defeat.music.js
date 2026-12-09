// Defeat. A new piano lament in D minor, answered by a low cello line; the texture grows bar by bar
// and settles on D minor.
import { chord, note, song, sound } from 'walzerjs';

const hall = (part) => part.roomsize(3).roomlp(4500).roomdim(900).roompredelay(0.03);
const changes = '<Dm Bbmaj7 Gm6 A7sus4 A7 Dm>';

const piano = hall(
  note(`<
  [f5@3 e5 d5@2 a4@2]
  [bb4@3 a4 bb4@2 d5@2]
  [e5@3 d5 bb4@2 g4@2]
  [a4@6 d5@2]
  [c#5@4 e5@2 g5@2]
  [f5@2 e5@2 d5@4]>`)
    .sound('grand')
    .gain(0.5)
    .room(0.5)
    .pan(0.52),
);
const chords = hall(
  chord(changes)
    .voicing('rootless')
    .anchor('d4')
    .struct('x ~ x ~')
    .sound('grand')
    .gain(0.22)
    .room(0.5)
    .pan(0.45),
);

const cello = hall(
  note('<~ ~ [bb3@2 g3@2] [a3@4] [g3@2 e3@2] [d3@4]>')
    .sound('sawtooth')
    .adsr(0.15, 0.3, 0.8, 0.6)
    .lpf(900)
    .vib(5, 0.1)
    .gain(0.22)
    .room(0.4)
    .pan(0.4),
);
const strings = hall(
  chord(changes)
    .voicing('close')
    .anchor('a4')
    .sound('warmPad')
    .gain('<0.08 0.1 0.13 0.16 0.2 0.16>')
    .room(0.5),
);
const bass = chord(changes)
  .rootNotes(1)
  .sound('sine')
  .adsr(0.1, 0.3, 0.8, 1)
  .gain(0.35)
  .during('2-6');
const hits = sound('timpani').note('d2').gain(0.5).during('0-1 5-6');
const gong = sound('gong').gain(0.18).room(0.4).during('5-6');

export default song(
  { title: 'Defeat', bpm: 76, bars: 6, loop: false, tail: 5, seed: 5 },
  { piano, chords, cello, strings, bass, hits, gong },
);
