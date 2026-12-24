// Cyberpunk RED 0.93.0 moved the "natural 1" penalty into the `red` die modifier, but Fumble Recovery
// still only switches off the old check. This removes the penalty die from the Solo's attack rolls.
const ATTACK_TYPES = ["attack", "aimed", "autofire", "suppressive"];

function hasFumbleRecovery(actor) {
  return Boolean(actor?.itemTypes?.role?.some((role) =>
    role.system.abilities?.some((a) =>
      (a.name === "Fumble Recovery" || a.universalBonuses?.includes("fumbleRecovery")) && a.rank >= 4)));
}

Hooks.once("ready", () => {
  if (globalThis.cprFumbleFix) return; // The hotbar macro version is already active

  const proto = CONFIG.Item.documentClass.prototype;
  const createRoll = proto.createRoll;
  if (typeof createRoll !== "function") {
    console.error("cpr-fumble-recovery-fix | Could not find the system's roll code; the fix is not active.");
    return;
  }

  proto.createRoll = function (type, actor, ...rest) {
    const roll = createRoll.call(this, type, actor, ...rest);
    if (!roll || !ATTACK_TYPES.includes(type) || !hasFumbleRecovery(actor)) return roll;

    const evaluate = roll.evaluate;
    roll.evaluate = async function (options) {
      await evaluate.call(this, options);
      // Drop the die that a natural 1 subtracts, then add up the roll again
      for (const die of this.dice) die.results = die.results.filter((r) => !r.cprFailure);
      this._total = this._evaluateTotal();
      return this;
    };
    return roll;
  };

  globalThis.cprFumbleFix = true;
  console.log("cpr-fumble-recovery-fix | Active");
});
