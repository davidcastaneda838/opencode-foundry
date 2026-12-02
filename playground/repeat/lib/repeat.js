// lib/repeat.js — pure join logic (SPEC "Module API").
// joinRepeats returns the repeated text with separators between copies,
// without a trailing newline and without any I/O. Argument validation
// belongs to the CLI, not to this function.

/**
 * @param {string} text token repeated `count` times
 * @param {number} count number of copies (>= 1 per the CLI grammar)
 * @param {string} [separator=""] gluing placed only between copies
 * @returns {string}
 */
export function joinRepeats(text, count, separator = "") {
  return new Array(count).fill(text).join(separator);
}
