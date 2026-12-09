// Menu. Noir synthwave in D minor: an intro that opens up, drums, the lead, a breakdown and a build.
import { chord, curve, note, rand, saw, song, sound, stack } from 'walzerjs';

const hall = (part) => part.roomsize(2.6).roomlp(5200).roomdim(1100).roompredelay(0.02);
const changes = '<Dm9 Bbmaj7 Gm9 A7sus4 Dm9 Fmaj7 Bbmaj7 A7b9>';
// The intro's filter opens over eight bars; afterwards it breathes every eight bars.
const open = curve([500, 700, 950, 1300, 1700, 2200, 2700, 3200]);
const breathe = saw.slow(8).exp(1600, 3600);

const pad = hall(
  chord(changes)
    .voicing()
    .sound('supersaw')
    .unison(5)
    .detune(0.2)
    .spread(0.9)
    .adsr(0.4, 0.5, 0.8, 0.8)
    .hpf(200)
    .lpf(open)
    .chorus(0.4)
    .gain(0.22)
    .room(0.4),
).duck(0.45, 0.2);

const bass = chord(changes)
  .rootNotes(2)
  .struct('x ~ ~ x ~ ~ x [~ x]')
  .sound('sawtooth')
  .ftype('ladder')
  .drive(1.2)
  .lpf(420)
  .lpq(2)
  .adsr(0.005, 0.2, 0.6, 0.08)
  .gain(0.42)
  .duck(0.5, 0.14)
  .during('0-24 28-32');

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
    .lpf(breathe)
    .lpq(3)
    .adsr(0.003, 0.14, 0.12, 0.08)
    .accent('[1 .6 .85 .6]*4')
    .gain(0.32)
    .pan(0.35)
    .delay(0.25, 0.47, 0.35)
    .room(0.3),
)
  .duck(0.25, 0.1)
  .during('4-24 28-32');

const kick = sound('kick ~ ~ ~ ~ ~ kick ~ ~ ~ kick ~ ~ ~ ~ ~')
  .lpf(3600)
  .shape(0.15)
  .gain(0.55)
  .during('8-24 28-32');
const snare = hall(sound('~ snareElectronic ~ snareElectronic').gain(0.32).room(0.45)).during(
  '8-24 28-31.5',
);
const hats = sound('hh*16')
  .accent('[.9 .35 .6 .4]*4')
  .hpf(2400)
  .gain(0.55)
  .pan(rand.range(0.5, 0.7))
  .nudge(rand.range(0, 0.006))
  .during('8-24 28-32');
const roll = sound('sd*16')
  .hpf(300)
  .lpf(saw.exp(800, 8000))
  .accent(saw.range(0.3, 1))
  .gain(0.3)
  .during('31-32');
const rise = sound('white*16').hpf(saw.exp(400, 6000)).gain(0.06).during('30-32');
const crash = sound('crash').gain(0.3).struct('<x ~ ~ ~ ~ ~ ~ ~>');

const bell = hall(
  note('<~ [~@5 d6 ~@2] ~ [~@2 e6 a5 ~@4] ~ [~@5 c6 ~@2] ~ [~@2 a5 e5 ~@4]>')
    .sound('sine')
    .fm(2.6)
    .fmh(3.5)
    .adsr(0.003, 0.8, 0, 0.9)
    .hpf(500)
    .gain(0.3)
    .pan(0.68)
    .delay(0.3, 0.47, 0.4)
    .room(0.5),
).during('8-32');

const piano = hall(
  chord(changes).voicing('rootless').struct('x@3 x@3 x@2').sound('grand').gain(0.32).room(0.5),
).during('24-28');

// A long-breathed melody, an octave up the second time.
const tune = `<[a5@3 f5 e5@2 d5@2] [d5@3 f5 a5@4] [bb5@3 a5 g5@2 f5@2] [e5@6 ~@2]
  [a5@3 f5 e5@2 d5@2] [c6@3 a5 g5@2 a5@2] [f5@3 d5 e5@2 f5@2] [e5@4 c#5@2 bb4@2]>`;
const lead = hall(
  stack(
    note(tune).during('16-24'),
    note(tune).add(12).gain(0.75).during('28-32'),
    note(tune).add(-12).gain(0.8).during('24-28'),
  )
    .sound('sawtooth')
    .unison(2)
    .detune(0.09)
    .spread(0.5)
    .hpf(320)
    .adsr(0.04, 0.25, 0.72, 0.3)
    .vib(4.8, 0.12)
    .ftype('ladder')
    .drive(0.9)
    .lpf(3600)
    .lpq(2)
    .chorus(0.3)
    .gain(0.36)
    .pan(0.54)
    .delay(0.22, 0.47, 0.4)
    .room(0.4),
).duck(0.2, 0.1);

export default song(
  {
    title: 'Menu',
    bpm: 96,
    bars: 32,
    seed: 7,
    master: {
      gain: 1.1,
      ceiling: -1,
      compressor: { threshold: -12, ratio: 2.2, attack: 0.015, release: 0.13 },
    },
  },
  { pad, bass, arp, kick, snare, hats, roll, rise, crash, bell, piano, lead },
);
