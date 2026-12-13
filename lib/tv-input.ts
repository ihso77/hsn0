const LEGACY_KEY_CODES: Record<number, string> = {
  13: "Enter",
  32: " ",
  37: "ArrowLeft",
  38: "ArrowUp",
  39: "ArrowRight",
  40: "ArrowDown",
};

const LEGACY_KEY_NAMES: Record<string, string> = {
  Left: "ArrowLeft",
  Up: "ArrowUp",
  Right: "ArrowRight",
  Down: "ArrowDown",
  Spacebar: " ",
};

export function isTvUserAgent(userAgent: string): boolean {
  return /SmartTV|HbbTV|Web0S|WebOS|Tizen|NetCast|Philips|Saphi|NetTV|ZEASN|Android|Google TV|BRAVIA|MIBOX|SHIELD/i.test(
    userAgent,
  );
}

export function getTvKey(key: string, keyCode: number): string {
  if (key && key !== "Unidentified") return LEGACY_KEY_NAMES[key] ?? key;
  return LEGACY_KEY_CODES[keyCode] ?? key;
}
