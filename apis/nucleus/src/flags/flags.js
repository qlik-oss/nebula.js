export function mergeFlags(base = {}, flags = {}) {
  if (typeof flags === 'function') {
    return flags;
  }

  const overrides = { ...flags };
  if (typeof base === 'function') {
    return (flag) => (Object.prototype.hasOwnProperty.call(overrides, flag) ? overrides[flag] : base(flag));
  }

  return { ...base, ...overrides };
}

export default function (flags = {}) {
  /**
   * @interface Flags
   */

  return /** @lends Flags */ {
    /**
     * Checks whether the specified flag is enabled.
     * @param {string} flag - The value flag to check.
     * @returns {boolean} True if the specified flag is enabled, false otherwise.
     */
    isEnabled: (f) => (typeof flags === 'function' ? flags(f) : flags[f]) === true,
  };
}
