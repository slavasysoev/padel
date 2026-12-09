// Menu, the second theme. La Notte as melodic house: its circling figure (a bb c bb) steps down the
// circle of fifths, and its descant (f# a g, e g f, ...) is sung by a choir, then doubled by a lead.
import { chord, note, rand, saw, song, sound, stack } from 'walzerjs';

const hall = (part) => part.roomsize(2.8).roomlp(5600).roomdim(1200).roompredelay(0.02);
const changes = '<D7 Gm9 C9 Fmaj9 Bbmaj9 Ebmaj7 A7b9 Dm9>';
const breathe = saw.slow(8).exp(1500, 3800);

// The figure of La Notte, one step lower every two bars, mirrored in the second bar.
const figure = note(`<[a4 bb4 c5 bb4]*4 [d5 bb4 a4 bb4]*4 [g4 a4 bb4 a4]*4 [c5 a4 g4 a4]*4
  [f4 g4 a4 g4]*4 [bb4 g4 f4 g4]*4 [e4 f4 g4 f4]*4 [a4 f4 e4 f4]*4>`);
const pluck = hall(
  figure
    .sound('sawtooth')
    .unison(2)
    .detune(0.06)
    .spread(0.6)
    .ftype('ladder')
    .hpf(250)
    .lpf(breathe)
    .lpq(3)
    .adsr(0.003, 0.16, 0.1, 0.1)
    .accent('[1 .55 .8 .55]*4')
    .gain(0.34)
    .pan(0.4)
    .delay(0.25, 0.38, 0.35)
    .room(0.3),
).duck(0.3, 0.1);

// The descant: a long note with a lift, then the step down it resolves to.
const descant = note('<[f#5@3 a5] g5 [e5@3 g5] f5 [d5@3 f5] eb5 [c#5@3 e5] d5>');
const choir = hall(
  descant.sound('voxAh').adsr(0.25, 0.4, 0.85, 0.8).gain(0.32).room(0.55).pan(0.55),
).during('8-32');
const lead = hall(
  descant
    .add(12)
    .sound('sawtooth')
    .unison(2)
    .detune(0.08)
    .spread(0.5)
    .hpf(350)
    .adsr(0.05, 0.3, 0.75, 0.5)
    .vib(4.8, 0.12)
    .ftype('ladder')
    .drive(0.8)
    .lpf(4200)
    .chorus(0.3)
    .gain(0.26)
    .pan(0.5)
    .delay(0.22, 0.38, 0.4)
    .room(0.4),
)
  .duck(0.2, 0.1)
  .during('24-32');

const pad = hall(
  chord(changes)
    .voicing()
    .sound('supersaw')
    .unison(5)
    .detune(0.2)
    .spread(0.9)
    .adsr(0.3, 0.5, 0.8, 0.8)
    .hpf(220)
    .lpf(2400)
    .chorus(0.4)
    .gain(0.18)
    .room(0.45),
).duck(0.5, 0.18);
const piano = hall(
  chord(changes).voicing('rootless').struct('x@3 x@3 x@2').sound('grand').gain(0.3).room(0.5),
).during('16-24');

const bass = chord(changes)
  .rootNotes(2)
  .struct('[~ x]*3 [~ x]')
  .add('[0 0 0 12]')
  .sound('sawtooth')
  .ftype('ladder')
  .drive(1.2)
  .lpf(500)
  .lpq(2)
  .adsr(0.005, 0.18, 0.55, 0.06)
  .gain(0.42)
  .duck(0.55, 0.12)
  .during('8-16 24-32');

const kick = sound('kick*4').lpf(3800).shape(0.15).gain(0.6).during('0-16 24-32');
const clap = hall(sound('~ cp ~ cp').gain(0.3).room(0.35)).during('8-16 24-32');
const hats = stack(
  sound('[~ oh]*4').hpf(4000).gain(0.3).cut(1),
  sound('shaker*16')
    .accent('[.9 .4 .65 .4]*4')
    .hpf(3000)
    .gain(0.4)
    .pan(rand.range(0.4, 0.65))
    .nudge(rand.range(0, 0.006)),
).during('8-16 24-32');
const roll = sound('cp*16')
  .hpf(600)
  .lpf(saw.exp(1000, 8000))
  .accent(saw.range(0.2, 1))
  .gain(0.25)
  .during('23-24');
const rise = sound('white*16').hpf(saw.exp(400, 7000)).gain(0.06).during('22-24');
const crash = sound('crash').struct('x').gain(0.28).during('8-9 24-25');

export default song(
  {
    title: 'Menu (La Notte)',
    bpm: 118,
    bars: 32,
    seed: 11,
    master: {
      gain: 0.82,
      ceiling: -1,
      compressor: { threshold: -12, ratio: 2.2, attack: 0.015, release: 0.13 },
    },
  },
  { pad, pluck, choir, lead, piano, bass, kick, clap, hats, roll, rise, crash },
);
