# Defix | RTS magic system
## 1. Spell execution

**Scope** - From a cast order to the end of the effect. The spell, circle and mana sources already exist. Section 2 defines world rules. Sections 3-6 propose how the RTS implements them.

**The tactical choice** - A caster can draw on an artifact to afford a powerful spell. The caster's throughput still determines how long the enemy has to interrupt it.

## 2. World rules

### 2.1. Three requirements

| Requirement | What must be true |
|---|---|
| Intent | A sentient caster deliberately activates a circle through direct skin contact. |
| Magic circle | Its query points to a live embedding, the executable instructions stored in the Magic Force Power network (MFP). The query can include parameters and additional instructions. A surviving copy of an extinct spell cannot function. |
| Mana | The caster supplies the energy required for the operation. A continuous effect requires ongoing delivery. |

### 2.2. Where mana comes from

1. A caster can use personal reserves or draw from the object bearing the circle.
2. A separate charged object also works. The caster must touch both it and the circle with bare skin at the same time.
3. Drawing from an object requires a learned technique. External mana passes through the caster without occupying personal storage.
4. Direct use of ambient MFP is exceptional. Ordinary casts cannot draw on it automatically.

### 2.3. Cost, speed and risk

1. **Cost** depends primarily on physical energy and operational complexity. Distance, duration, precision and scale also matter. Redirecting available energy costs less than producing it from mana. Frequent use may improve spell efficiency.
2. **Circle accuracy** affects casting performance. The original imprint carries a perfectly accurate query and outperforms copies.
3. **Capacity** limits how much mana the caster stores. **Throughput** limits how much mana the caster can safely channel per second, including external mana. Biology, experience and artifacts affect throughput.
4. Exceeding safe throughput risks exhaustion, biological damage, loss of magical sensitivity and permanent injury, in that order.

### 2.4. When contact can end

A fully funded effect can continue independently. A spell that still needs mana requires uninterrupted contact. If delivery stops early, the spell's instructions determine both the outcome and what happens to mana already delivered.

## 3. RTS casting sequence

### 3.1. Issue the order

1. Select a caster, choose an accessible circle and specify the target required by the spell. The order represents the caster's intent.
2. Preview the mana source, total cost or drain per second, time to release and interruption outcome. Use personal mana by default when sufficient. Allow the player to select an eligible charged object.
3. For group selection, one order chooses one eligible caster. For each candidate, evaluate the selected spell using that unit’s own accessible circle and source. Prefer the earliest safe release, breaking ties by unit ID. A queued order spends no mana.

### 3.2. Validate and channel

| Phase | Simulation rule | Player feedback |
|---|---|---|
| Validate | Recheck the live embedding, target, range, contact, source, technique and throughput when the order starts. Reject invalid orders without spending mana. | Show the specific blocker, such as “No free hand for crystal” or “Circle inactive.” |
| Channel | Deduct mana from the selected source as it passes through the caster. Count only mana actually delivered. | Show release progress and remaining source mana. |
| Release | Once the upfront cost is paid, apply the effect or spawn the projectile exactly once. | Mark the point when a self-powered effect becomes independent. |
| Sustain | For ongoing spells, supply the required mana each simulation tick. Keep checking contact and source availability. | Show drain per second and estimated time remaining. |
| End | Finish on completion or run the spell's interruption rule once if delivery breaks. | Clear the casting indicator and show the outcome. |

Equipment represents contact. A held circle counts only if the unit can touch its inscription directly. A circle on a fixed shrine requires the unit to stay within reach. A held circle can move with its caster.

### 3.3. Mana accounting

Use one source per cast in the first prototype. Treat the spell's cost as already adjusted for the target, environment and circle quality. Model the original imprint's advantage as a lower cost for the same effect.

- **Time to release** = upfront mana cost / safe throughput.
- **Mana delivered per tick** = min(remaining cost, available source mana, safe throughput × tick duration).
- **Sustained drain per tick** = mana per second multiplied by tick duration.

Require enough mana for the upfront cost when casting starts. For sustained spells, also require enough for the first sustain tick and a drain rate within safe throughput. Recheck shared reserves before every deduction. Resolve competing draws in stable unit ID order. Never spend the same mana twice.

The prototype caps delivery at safe throughput. Deliberate overload is outside this version.

## 4. Interruption and counterplay

1. **Before release**, a stop order, lost contact, incapacitation or insufficient remaining mana triggers the spell's interruption rule. Losing a required target also interrupts a cast that depends on tracking it.
2. **After release**, defeating the caster does not erase a fully funded projectile. An opponent can still evade it or counter its physical effect.
3. **During sustain**, losing either required contact ends mana delivery. The spell specifies whether the effect collapses immediately or persists briefly.
4. **At impact**, resolve the underlying physical interaction. Insulation can reduce heat transfer. A counterspell can redirect heat. There is no universal magic resistance score.

Damage alone does not interrupt casting unless it breaks a requirement. A movement order interrupts only if it breaks contact or another spell condition.

## 5. Worked examples

Illustrative prototype values assume a caster with 10 personal mana, 6 mana per second of safe throughput, a separate crystal holding 30 mana and the technique to draw from it. Each example starts with a full crystal.

### 5.1. Fireball | Fund once

1. The caster touches a copied circle and the crystal. The spell costs 24 mana and takes 4 seconds to release.
2. If disarmed after 3 seconds, the caster has delivered 18 mana. This spell discards the charge. No projectile appears, 12 mana remain in the crystal and personal reserves stay at 10.
3. If uninterrupted, the projectile launches after 4 seconds. The crystal retains 6 mana. The caster can immediately let go.
4. An original imprint costing 18 mana for the same effect would shorten the exposed casting window to 3 seconds.

### 5.2. Gravitational shield | Sustain

1. The shield draws 3 mana per second with no upfront cost. The full crystal supports 10 seconds of protection.
2. The caster must maintain both contacts. Losing the crystal after 4 seconds collapses this shield immediately and leaves 18 mana in the crystal.
3. A caster limited to 2 mana per second cannot sustain this shield safely, even with a full crystal.

## 6. Execution checks

| Test | Expected result |
|---|---|
| Valid copy, extinct embedding, full crystal | Reject before spending mana. |
| Caster holds the crystal but wears a glove over the hand touching the circle | Reject for missing skin contact. |
| Crystal has sufficient mana but caster lacks extraction training | Reject that source. |
| Upfront cost exceeds personal capacity but a suitable crystal is available | Allow the cast at the caster's safe throughput. |
| Two casters draw the last available mana from one source | Total expenditure never exceeds the balance. Apply the affected spell's interruption rule if supply fails. |
| Contact ends after a projectile launches | Projectile continues. |
| Contact ends during a sustained shield | Apply the shield's interruption rule once. |
