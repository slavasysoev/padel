// Match point. The "final question" tension: a pulsing low pedal, the minor second above it, string
// tremolo, a heartbeat and a ticking clock. The first half climbs on D; in the second the pedal slips
// to Eb and walks down to A while the top keeps rising, and a drum roll leads back to the start.
import { chord, curve, note, saw, song, sound, stack } from 'walzerjs';

const hall = (part) => part.roomsize(2.8).roomlp(5000).roomdim(1000).roompredelay(0.025);
const changes = '<Dm Dm Eb Dm Dm Bb Eb A Eb Eb Ebm Ebm Dm Bb Gm A>';
const rising = curve([
  350, 420, 500, 600, 720, 860, 1000, 1200, 900, 1050, 1200, 1400, 1600, 1900, 2300, 2900,
]);

const pedal = note('<d2 d2 d2 d2 d2 d2 d2 a1 eb2 eb2 eb2 eb2 d2 bb1 g1 a1>')
  .struct('x*8')
  .sound('sawtooth')
  .ftype('ladder')
  .drive(1.3)
  .lpf(rising)
  .lpq(3)
  .adsr(0.004, 0.12, 0.5, 0.05)
  .accent('1 .55 .8 .55 .9 .55 .8 .55')
  .gain(0.4);

const strings = hall(
  chord(changes)
    .voicing('close')
    .anchor('d5')
    .sound('supersaw')
    .unison(4)
    .detune(0.15)
    .spread(0.8)
    .tremolo(9, 0.7)
    .hpf(250)
    .lpf(rising.map((hz) => hz * 2.5))
    .adsr(0.2, 0.3, 0.8, 0.5)
    .gain(0.16)
    .room(0.4),
).during('0-8 12-16');
const high = hall(
  chord(changes)
    .voicing('close')
    .anchor('d6')
    .sound('warmPad')
    .tremolo(11, 0.8)
    .gain(0.12)
    .lpf(4000)
    .room(0.4),
).during('4-8 12-16');

// Second half: a pizzicato-like ostinato on the semitone instead of the tremolo.
const ostinato = hall(
  note('<eb4 eb4 eb4 eb4>')
    .struct('x*16')
    .add('[0 1 0 7]*4')
    .sound('pluck')
    .hpf(300)
    .lpf(saw.exp(1200, 4000))
    .gain(0.22)
    .room(0.3),
).during('8-12');

const plink = hall(
  note(`<
  [d5 ~ ~ eb5 ~ ~ d5 ~] [d5 ~ ~ eb5 ~ ~ d5 ~] [eb5 ~ ~ f5 ~ ~ eb5 ~] [d5 ~ ~ eb5 ~ ~ a5 ~]
  [f5 ~ ~ gb5 ~ ~ f5 ~] [f5 ~ ~ gb5 ~ ~ a5 ~] [gb5 ~ a5 bb5 ~ ~ a5 ~] [a5 bb5 a5 bb5 a5 bb5 a5 bb5]
  [~ ~ ~ ~ eb6 ~ ~ ~] [~ ~ ~ ~ e6 ~ ~ ~] [~ ~ ~ ~ f6 ~ ~ ~] [~ ~ ~ ~ gb6 ~ ~ ~]
  [d6 ~ ~ eb6 ~ ~ d6 ~] [f6 ~ ~ gb6 ~ ~ f6 ~] [g6 ~ ~ ab6 ~ ~ g6 ~] [a6 bb6 a6 bb6 a6 bb6 a6 bb6]>`)
    .sound('glass')
    .gain(0.28)
    .gate(0.8)
    .delay(0.35, 0.45, 0.45)
    .room(0.35)
    .pan(0.55),
);

const clock = sound('rimclick*4').gain(0.3).hpf(1500).pan(0.35);
// The heartbeat doubles over the last four bars.
const heart = stack(
  sound('bassDrum ~ [~ bassDrum] ~').during('0-12'),
  sound('[bassDrum ~ [~ bassDrum] ~]*2').during('12-16'),
).gain(0.65);
const roll = sound('snareSoft*16')
  .accent(saw.range(0.3, 1))
  .gain(0.26)
  .hpf(400)
  .during('6-8 14-16');
const swell = sound('cymbalSwell').gain(0.3).during('7-8 15-16');
const hit = sound('timpani').note('d2').gain(0.6).during('0-1 8-9').struct('x');

export default song(
  {
    title: 'Match point',
    bpm: 100,
    bars: 16,
    seed: 9,
    master: {
      gain: 1.1,
      ceiling: -1,
      compressor: { threshold: -13, ratio: 2, attack: 0.02, release: 0.15 },
    },
  },
  { pedal, heart, clock, strings, high, ostinato, plink, roll, swell, hit },
);
