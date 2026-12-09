// Victory. The menu's theme comes home in D major: Bbmaj7 and C6/9 lift to Dmaj9, its opening figure
// (a f e d) returns as a f# e d, and the drums drop away under the last chord.
import { chord, note, saw, song, sound } from 'walzerjs';

const hall = (part) => part.roomsize(2.6).roomlp(5200).roomdim(1100).roompredelay(0.02);
const changes = '<Bbmaj7 C69 Dmaj9 Bm9 Gmaj9 Dmaj9>';

const pad = hall(
  chord(changes)
    .voicing()
    .sound('supersaw')
    .unison(5)
    .detune(0.2)
    .spread(0.9)
    .adsr(0.3, 0.5, 0.8, 1.2)
    .hpf(200)
    .lpf(saw.slow(6).exp(1200, 4200))
    .chorus(0.4)
    .gain(0.24)
    .room(0.45),
).duck(0.45, 0.2);

const bass = chord(changes)
  .rootNotes(2)
  .struct('x ~ ~ x ~ ~ x [~ x]')
  .sound('sawtooth')
  .ftype('ladder')
  .drive(1.2)
  .lpf(450)
  .lpq(2)
  .adsr(0.005, 0.2, 0.6, 0.08)
  .gain(0.42)
  .duck(0.5, 0.14)
  .during('0-5');

const arp = hall(
  chord(changes)
    .voicing()
    .anchor('d5')
    .arp('0 2 3 1 0 3 2 1 0 2 3 2 1 3 2 1')
    .sound('sawtooth')
    .unison(2)
    .detune(0.07)
    .spread(0.5)
    .ftype('ladder')
    .hpf(300)
    .lpf(saw.slow(6).exp(1400, 4000))
    .lpq(3)
    .adsr(0.003, 0.14, 0.12, 0.08)
    .accent('[1 .6 .85 .6]*4')
    .gain(0.3)
    .pan(0.35)
    .delay(0.25, 0.43, 0.35)
    .room(0.3),
)
  .duck(0.25, 0.1)
  .during('0-5');

const lead = hall(
  note(`<[d5@3 f5 a5@4] [e5@3 g5 a5@4] [a5@3 f#5 e5@2 d5@2]
  [c#6@3 b5 a5@2 f#5@2] [b5@3 a5 f#5@2 e5@2] [f#5@8]>`)
    .sound('sawtooth')
    .unison(2)
    .detune(0.09)
    .spread(0.5)
    .hpf(320)
    .adsr(0.04, 0.25, 0.72, 0.6)
    .vib(4.8, 0.12)
    .ftype('ladder')
    .drive(0.9)
    .lpf(4200)
    .lpq(2)
    .chorus(0.3)
    .gain(0.38)
    .pan(0.54)
    .delay(0.25, 0.43, 0.4)
    .room(0.4),
).duck(0.2, 0.1);

const kick = sound('kick ~ ~ ~ ~ ~ kick ~ ~ ~ kick ~ ~ ~ ~ ~')
  .lpf(3600)
  .shape(0.15)
  .gain(0.55)
  .during('2-5');
const snare = hall(sound('~ snareElectronic ~ snareElectronic').gain(0.3).room(0.45)).during('2-5');
const hats = sound('hh*16').accent('[.9 .35 .6 .4]*4').hpf(2400).gain(0.5).during('2-5');
const rise = sound('white*16').hpf(saw.exp(400, 7000)).gain(0.06).during('1-2');
const crash = sound('crash').struct('x').gain(0.25).during('2-3');

const bell = hall(
  note('<~ ~ [~@5 a6 ~@2] ~ [~@2 f#6 d6 ~@4] [a5, e6]>')
    .sound('sine')
    .fm(2.6)
    .fmh(3.5)
    .adsr(0.003, 0.8, 0, 1.2)
    .hpf(500)
    .gain(0.3)
    .pan(0.68)
    .delay(0.3, 0.43, 0.4)
    .room(0.5),
);

export default song(
  {
    title: 'Victory',
    bpm: 104,
    bars: 6,
    loop: false,
    tail: 4,
    seed: 3,
    master: {
      gain: 1.1,
      ceiling: -1,
      compressor: { threshold: -12, ratio: 2.2, attack: 0.015, release: 0.13 },
    },
  },
  { pad, bass, arp, lead, kick, snare, hats, rise, crash, bell },
);
