# Elf & Crab | Animation and game feel

Three.js development guide • First playable pass • Local adult-child co-op

**Start with one encounter.** In the Woodland, the Elf draws while a hostile wolf crouches. The Crab scuttles across the line of attack and snaps a claw. If the snap interrupts the wolf, its paws skid and its ears drop. The Elf releases into the opening. Both players should be able to explain what the Crab did, even with sound off.

This is a proposed test scene. Use an existing enemy and supported actions first. If the game has no interrupt mechanic, demonstrate a normal hit and let the wolf finish its attack. Reserve the skid and broken attack pose for a real interruption.

All timings below are starting points for playtesting. Existing game rules govern damage, movement, cooldowns and cancellation. Changes to those rules belong in a separate gameplay pass.

## 1. Build in this order

| Pass | Work | Ready when |
|---|---|---|
| 1. Movement | Elf and Crab start, cruise, reverse and stop on a plain floor | Both feel responsive and move distinctly in silhouette |
| 2. Combat | Bow release, claw snap, enemy wind-up, miss and hit | Players can tell what happened without particles or sound |
| 3. Feedback | Contact accents, reactions, sound and optional motion | A heavy hit reads more strongly than a light hit without moving the shared camera |
| 4. Co-op | Play the Woodland encounter, swap roles, test separation | Both players can follow their character and identify a helpful action |
| 5. Expansion | Apply the same tests to other familiars and enemy types | Each has a distinct movement pattern and consistent combat cues |

Keep a short recording of each approved pass. Compare the next change at the same camera distance, with the same input sequence and enemy placement.

## 2. Give each character a movement signature

Use broad poses and clean negative space between the acting limb and torso. Check from the gameplay camera at its widest co-op framing. A facial expression can reward a closer look, but the body must carry the action.

| Character | At rest | Moving and stopping | Signature action |
|---|---|---|---|
| Elf archer | Weight on one leg, bow low, eyes scanning | Head leads the turn, hips follow, feet plant, cape settles last | Bow arm extends, elbow draws back, fingers release, drawing hand travels past cheek |
| Crab | Eyes track independently, one claw tucked | Sideways bursts, alternating leg groups, shell banks into a stop | One claw opens wide, snaps across a short arc, rebounds once |
| Friendly wolf | Nose lifts, ears swivel toward partner | Forequarters reach, hind legs drive, tail counterbalances turns | Spring from compressed hind legs, land front paws first |
| Capybara | Slow breath, small ear flick | Short steps beneath a broad body, weight rolls between planted feet | Brace low, push through shoulders, cheeks settle late |
| Fish in a mechanical bowl | Fish drifts, feet make tiny balance corrections | Opposing legs lift in sequence, bowl stays upright, water lags behind a turn | Legs brace, fish darts forward, water rocks back and settles |
| Iguana | Low stance, slow blink, quick head checks | Diagonal foot pairs, spine bends laterally, tail follows the path | Brief stillness, fast dart, controlled stop with a trailing tail sweep |

**Distinguish friendly and hostile wolves.** Give the companion an open stance and lifted tail. Give the attacker a lowered head, stiff tail and a clear directional warning. Check identification in grayscale with both wolves present.

### Pose and rig rules

- **Anticipation.** Start a visible response on the first rendered frame after an accepted input. Put the wind-up inside the time already available before the action.
- **Arcs.** Trace a claw tip or elbow in slow motion. Rotate from a believable joint. Keep a planted foot still while the hips move over it.
- **Squash and stretch.** Start with 5-8% vertical compression on soft forms. For approximate volume preservation, multiply both horizontal scales by 1 / √verticalScale. Keep armor, the shell and glass rigid. Bend legs and lower the body to convey compression.
- **Follow-through.** Let ears, fabric or a tail trail the main turn by 40-90 ms. Use a single diminishing overshoot. Settle within about 180 ms after an ordinary stop.
- **Idle variation.** Offset loops per actor. Occasionally blink, look at the partner or shift weight. Avoid idle poses that resemble attack warnings. Exit idle immediately on input.
- **Ground contact.** Match stride cadence to actual distance traveled. If sliding persists on uneven ground, add bounded foot placement with inverse kinematics. Release the foot lock at lift-off and clear all locks on teleport.

## 3. Movement and controls

Tune visual weight first. The Capybara can feel heavier than the Crab through leg compression and delayed settling while both remain equally easy to steer.

| Control | Starting experiment | What to watch |
|---|---|---|
| Start moving | Blend into the first step over 60-90 ms | The first step begins immediately, even on a tap |
| Reverse | Turn the leading body part within 50 ms, settle the body over 100-150 ms | No full spin, backward skating or delayed changes in aim |
| Stop | Plant the nearest supporting foot, settle for 80-140 ms | Body motion ends over the correct world position |
| Aim while moving | Separate upper-body aim from lower-body gait | Bow stays on target during strafing |
| Optional acceleration | Reach full speed in 80-120 ms, brake in 60-90 ms | Compare stopping distance against current controls |
| Optional input buffer | Remember one eligible press for the last 100 ms of recovery | Execute once when legal, clear on expiry, incapacitation or menu open |

Acceleration and buffering change gameplay. Test them separately. If a character feels sluggish, check input handling, velocity and animation blending independently before changing all three.

**Movement drill.** Tap left, hold right, reverse, circle a rock, push into a wall, then release. Repeat while aiming. When movement is blocked, transition to a brace or idle. Running in place makes collision look like a control failure.

## 4. Choreograph combat around real events

Set time zero at the event named in each example. Negative values describe preparation. Fit the poses to the existing action window. If a bow fires instantly, use the ready pose before input and put the emphasis on release and follow-through.

### Elf | Bow release

| Relative to projectile spawn | Pose and feedback |
|---|---|
| -180 to -60 ms | Raise bow, rotate shoulders, pull string toward cheek |
| -60 to 0 ms | Hold a clean triangular silhouette between arm, bow and string |
| 0 ms | Release string, remove held arrow, spawn one projectile at the correct origin, play the bow sound |
| +1 to +90 ms | Drawing hand travels back, bow tips forward slightly |
| +90 to +200 ms | Recover toward the next legal pose, blend out early if movement resumes |

Trigger the target reaction on projectile collision. An arrow that misses gets a release sound and, if it hits scenery, a surface impact.

### Crab | Claw snap

| Relative to strike check | Pose and feedback |
|---|---|
| -120 to -45 ms | Lower shell on bent legs, open the attacking claw away from the body |
| -45 to 0 ms | Sweep inward rapidly, keep the other claw clear |
| 0 ms | Close claw at the strike point. Play a dry click even on a miss |
| +1 to +60 ms | On confirmed contact, add a short impact sound and recoil at the point of contact |
| +60 to +160 ms | Reopen slightly, settle into sideways gait or ready pose |

A missed snap should feel intentional. Keep the complete claw motion. Reserve the contact burst, victim response and impact accent for a successful hit.

### Enemy | Wolf lunge

For an optional first encounter, try a **750 ms warning**. Crouch for 450 ms while tracking, then hold direction for the final 300 ms. Show the threatened lane with a tapered ground shape and a short growl. Launch along that lane and leave a visible recovery pose after landing. Match the warning to the actual collision area.

If the current enemy tracks through launch, update the preview until tracking ends. A fixed lane is trustworthy only when the enemy is committed. Remove the warning immediately if the attack is cancelled.

## 5. Make impacts readable

| Result | Body response | Sound and effects |
|---|---|---|
| Miss | Attacker follows through | Air swish or claw click |
| Block | Weapon or claw glances away | Short clack, small shield-shaped accent |
| Light hit | Target flinches away from contact | Compact tap, one short burst |
| Heavy hit | Torso recoils, legs brace | Deeper impact, wider burst, optional local pose hold |
| Interrupt | Enemy visibly breaks its wind-up | Warning disappears, distinct break sound |
| Partner assist | Brief glance or celebratory claw lift when safe | Accent starts at the helper and ends at the affected target |

### Hit stop and shared camera

- Start with zero hit stop. Compare a 25 ms local pose hold on a light melee hit and 55 ms on a heavy hit. For a ranged attack, hold only the victim's reaction pose.
- Keep controls, collision, cooldowns, projectiles and the partner running. End a hold immediately if it would hide a new action or enemy warning. Resume at the current action phase.
- Multiple targets struck by one swing share one accent. Never add their hold durations together.
- Default shared-camera shake to off. If enabled, try a single displacement of at most 0.3% of viewport height decaying within 100 ms on a major impact. Keep UI stable.
- Reduced motion disables shake, zoom punches and strong flashes. Preserve directional poses and ground warnings. Check the scene with sound muted as well.

## 6. Make teamwork visible

**Camera.** Frame both players with a safe margin around their bodies. Start with 12% of the viewport on each side. Let small steps happen without panning. Ease outward early when the pair separates and delay zooming back in until they have moved together for 300 ms. Avoid following every aim change. If a tree hides a player, fade the obstruction or show a silhouette.

**Optional assistance.** Give each player independent settings. For the familiar, test a 25-degree half-angle around the intended direction. Prefer a visible, reachable enemy near that direction. Keep the selected target stable during a committed attack. Manual aim takes priority. Test two enemies crossing and one behind a wall.

**Forgiveness.** If near misses feel unfair, visualize the damage and pickup regions before tuning them. Try reducing the familiar's vulnerable radius by 10% or expanding pickup reach by 20%, one change at a time. If repeated hits trap the player, test a short damage grace period with a visible protective outline. Keep all three experiments independent.

**Contribution.** Let the child see cause and effect at the point of action. If the Crab breaks a charge, show the claw closing, the warning collapsing and the wolf stumbling in that order. When the Elf follows up, keep the Crab visible. A score popup alone cannot tell that story.

## 7. Implementation notes for Three.js

1. **Inspect the current rig.** Identify skeletons, rigid pivots, existing clips, controller ownership and combat events. Use the existing animation system where possible. For a rigid Crab, separate shell, claw hinge and leg pivots may be enough.
2. **Keep simulation and presentation separate.** The controller owns world position and collisions. A visual child carries lean, recoil and squash. Apply each displacement once. Avoid applying root motion on top of controller movement.
3. **Use the action clock.** Derive pose progress from elapsed action time. The simulation emits release, hit, block and cancel events once. Animation consumes them. A skipped frame must never drop a hit or spawn a second arrow.
4. **Blend by body region.** Let locomotion own the legs and aiming own the torso where the rig permits. Apply procedural offsets after the base pose, resetting offsets each update. Prevent two systems from writing competing rotations to one joint.
5. **Handle interruptions.** Defeat clears temporary poses and queued accents. A real stun cancels only actions the rules allow it to cancel. A cosmetic flinch must preserve the aim and timing of an uninterrupted attack.
6. **Use elapsed seconds.** For damping toward a target with half-life h, use a blend factor of 1 - 2^(-dt / h), with dt and h in seconds. Reset transient offsets on respawn. Ignore elapsed time spent in a hidden tab when resuming paused play.
7. **Expose diagnostics.** Toggle collision shapes, facing, current action, normalized phase, target, contact point and frame time. Provide slow motion and individual toggles for secondary motion, local holds and camera shake.

## 8. Playtest and sign-off

Record a normal-speed clip first. Use quarter speed to diagnose defects. Repeat the same short encounter at 30, 60 and 120 fps where supported. Mark untested configurations explicitly.

- [ ] **Input.** Ten short movement taps each produce visible intent. No stuck running pose after release.
- [ ] **Grounding.** Watch three full strides from the side and from the gameplay camera. Planted feet stay fixed. The Crab's shell remains rigid.
- [ ] **Combat.** Compare one miss, one hit and one interrupted attack where supported. One accepted attack produces the expected number of gameplay events at each frame rate.
- [ ] **Co-op.** Hold continuous movement on one player while the other lands several hits. No partner freeze, camera jerk or missed input.
- [ ] **Readability.** At maximum zoom-out, mute audio and disable particles. Ask each player which creature is about to attack and where it will land.
- [ ] **Agency.** After the encounter ask the familiar player, “What did you do that helped?” Record the answer before explaining the mechanic.
- [ ] **Performance.** Compare median and 95th-percentile frame times on the same device before and after. For a 60 fps target, a frame has about 16.7 ms. Investigate spikes during simultaneous impacts.
- [ ] **Regression.** Compare damage, cooldowns, movement distance and projectile count against the baseline. Document any intentional gameplay experiment separately.

## 9. First  task

> Inspect the Elf and Crab movement code and rigs. Identify where input becomes velocity and where animation transforms are applied. Record the same start, reverse, wall contact and stop sequence for both characters. Implement only Pass 1 from this guide. Give the Elf a planted stride and the Crab a sideways scuttle with a rigid shell. Preserve gameplay speed, collision, controls, combat and camera behavior. Expose the timing values for tuning. Compare before and after at normal speed and slow motion. Report changed files, measured results, limitations and any checks you could not run. If the rig lacks a required pivot, identify the smallest asset change that would enable it.

**Review question:** Can you tell who is moving, where they intend to go and when they have stopped, even in a silent silhouette recording?
