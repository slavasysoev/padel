// How a player's body shows the ability being used.
import { Stance, SwingPose } from '../../gfx/character/types.js';
import { Ability } from '../../game/types.js';

/** The arms go from `swing` to `swingTo` while the ability is shown. */
export type CastPose = { swing: SwingPose; swingTo: SwingPose; stance: Stance; lean: number };

function cast(swing: SwingPose, look: Partial<CastPose> = {}): CastPose {
  return { swing, swingTo: swing, stance: Stance.Stand, lean: 0, ...look };
}

/** A shot ability armed: the racket held up. */
const armed = cast(SwingPose.Raise);
const handsUp = cast(SwingPose.Lift);

/**
 * The freeze is thrown from the chest, the mana pulled back to it; the dash goes low; the stomp
 * lands with the knees bent (the knee is drawn up before it, see `stompWindUp`).
 */
export const castPoses: Record<Ability, CastPose> = {
  [Ability.PowerShot]: armed,
  [Ability.CurveShot]: armed,
  [Ability.HeavyShot]: armed,
  [Ability.FireBall]: armed,
  [Ability.Decoy]: armed,
  [Ability.Stomp]: cast(SwingPose.Shrug, { stance: Stance.DeepCrouch, lean: 1 }),
  [Ability.Freeze]: cast(SwingPose.Chest, { swingTo: SwingPose.Point, stance: Stance.Lunge }),
  [Ability.ManaDrain]: cast(SwingPose.Point, { swingTo: SwingPose.Chest }),
  [Ability.TimeSlow]: handsUp,
  [Ability.Shield]: handsUp,
  [Ability.Anthem]: handsUp,
  [Ability.Dash]: cast(SwingPose.Carry, { stance: Stance.DeepLunge, lean: 1 }),
  [Ability.LongArms]: cast(SwingPose.Shrug),
  [Ability.Bubble]: cast(SwingPose.Chest, { swingTo: SwingPose.Point }),
  [Ability.SecondWind]: cast(SwingPose.Carry, { stance: Stance.Lunge, lean: 1 }),
  [Ability.Silence]: cast(SwingPose.Point),
  [Ability.Gust]: cast(SwingPose.Recoil, { swingTo: SwingPose.Point, stance: Stance.Lunge }),
  [Ability.Berserk]: cast(SwingPose.Shrug, { stance: Stance.DeepCrouch, lean: -1 }),
};

export const stompWindUp = cast(SwingPose.Recoil, { stance: Stance.KneeUp, lean: -1 });
