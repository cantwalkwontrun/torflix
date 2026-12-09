// SPDX-License-Identifier: MIT OR Apache-2.0
//
// xml2js can defer parsing through Node's setImmediate. Use a browser task.

export const setImmediate = (callback, ...args) => setTimeout(callback, 0, ...args);
