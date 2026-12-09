// Set point. Match point a fourth lower and slower, with less on top: the same pedal, semitone figure
// and clock, no upper strings and only one drum roll. The stakes are not yet at their highest.
import { chord, curve, note, saw, song, sound } from 'walzerjs';

const down = -5;
const hall = (part) => part.roomsize(2.8).roomlp(4600).roomdim(1000).roompredelay(0.025);
const changes = '<Dm Dm Eb Dm Dm Bb Eb A Eb Eb Ebm Ebm Dm Bb Gm A>';
const rising = curve([
  300, 340, 400, 470, 550, 640, 740, 860, 700, 800, 900, 1000, 1150, 1300, 1500, 1800,
]);

const pedal = note('<d2 d2 d2 d2 d2 d2 d2 a1 eb2 eb2 eb2 eb2 d2 bb1 g1 a1>')
  .struct('x*8')
  .transpose(down)
  .sound('sawtooth')
  .ftype('ladder')
  .drive(1.2)
  .lpf(rising)
  .lpq(3)
  .adsr(0.004, 0.12, 0.5, 0.05)
  .accent('1 .55 .8 .55 .9 .55 .8 .55')
  .gain(0.38);

const strings = hall(
  chord(changes)
    .voicing('close')
    .anchor('d5')
    .transpose(down)
    .sound('supersaw')
    .unison(4)
    .detune(0.15)
    .spread(0.8)
    .tremolo(7, 0.6)
    .hpf(200)
    .lpf(rising.map((hz) => hz * 2.2))
    .adsr(0.3, 0.3, 0.8, 0.6)
    .gain(0.15)
    .room(0.4),
).during('0-8 12-16');

const ostinato = hall(
  note('eb4')
    .struct('x*8')
    .add('[0 1 0 7]*2')
    .transpose(down)
    .sound('pluck')
    .hpf(250)
    .lpf(saw.exp(900, 2800))
    .gain(0.2)
    .room(0.3),
).during('8-12');

const plink = hall(
  note(`<
  [d5 ~ ~ eb5 ~ ~ d5 ~] [d5 ~ ~ eb5 ~ ~ d5 ~] [eb5 ~ ~ f5 ~ ~ eb5 ~] [d5 ~ ~ eb5 ~ ~ a5 ~]
  [f5 ~ ~ gb5 ~ ~ f5 ~] [f5 ~ ~ gb5 ~ ~ a5 ~] [gb5 ~ a5 bb5 ~ ~ a5 ~] [a5 ~ bb5 ~ a5 ~ bb5 ~]
  [~ ~ ~ ~ eb6 ~ ~ ~] [~ ~ ~ ~ e6 ~ ~ ~] [~ ~ ~ ~ f6 ~ ~ ~] [~ ~ ~ ~ gb6 ~ ~ ~]
  [d6 ~ ~ eb6 ~ ~ d6 ~] [f6 ~ ~ gb6 ~ ~ f6 ~] [g6 ~ ~ ab6 ~ ~ g6 ~] [a6 ~ bb6 ~ a6 ~ bb6 ~]>`)
    .transpose(down)
    .sound('glass')
    .gain(0.26)
    .gate(0.8)
    .delay(0.35, 0.45, 0.45)
    .room(0.35)
    .pan(0.55),
);

const clock = sound('rimclick*4').gain(0.25).hpf(1500).pan(0.35);
const heart = sound('bassDrum ~ [~ bassDrum] ~').gain(0.55);
const roll = sound('snareSoft*8').accent(saw.range(0.3, 1)).gain(0.22).hpf(400).during('15-16');

export default song(
  {
    title: 'Set point',
    bpm: 90,
    bars: 16,
    seed: 9,
    master: {
      gain: 1.1,
      ceiling: -1,
      compressor: { threshold: -13, ratio: 2, attack: 0.02, release: 0.15 },
    },
  },
  { pedal, heart, clock, strings, ostinato, plink, roll },
);
